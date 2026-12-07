import { Injectable, Optional } from '@nestjs/common';
import { subject } from '@casl/ability';
import { DataSource } from 'typeorm';
import { EmployeeType } from '../entities/employee-period-assignment.entity';
import { EmployeeUpsertService } from './employee-upsert.service';
import { User } from 'src/auth/entities/auth.entity';
import { CaslAbilityFactory } from 'src/casl/casl-ability.factory';
import * as bcrypt from 'bcrypt';
import * as XLSX from 'xlsx';
import {
  extractRowData,
  formatCedulaLookupCandidates,
  formatCedulaValue,
  formatDateValue,
  normalizeTime,
  parseDateValueOrNull,
  UploadError,
  UploadResult,
} from '../utils/excel-parser.util';

class UploadRollbackException extends Error {
  constructor() {
    super('Upload failed, rolling back atomic transaction');
  }
}

@Injectable()
export class ExcelUploadService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly employeeUpsertService: EmployeeUpsertService,
    @Optional()
    private readonly caslAbilityFactory: CaslAbilityFactory = new CaslAbilityFactory(),
  ) { }

  async uploadFile(
    file: Express.Multer.File,
    mapping: Record<string, number>,
    academicPeriodId?: string,
  ): Promise<UploadResult> {
    const workbook = XLSX.read(file.buffer, {
      type: 'buffer',
      cellDates: true,
      codepage: 65001,
    });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
    }) as unknown[][];

    const rows = jsonData
      .slice(1)
      .filter((r) =>
        r.some((cell) => cell !== undefined && cell !== null && cell !== ''),
      );

    let created = 0;
    let updated = 0;
    const errors: UploadError[] = [];

    try {
      await this.dataSource.transaction(async (manager) => {
        const userRepo = manager.getRepository(User);

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          try {
            const data = extractRowData(row, mapping);

            // El upload identifica empleados por cédula (o email si lo incluyeron)
            if (!data.email && !data.cedula) {
              errors.push({
                row: rowNum,
                field: 'email/cedula',
                message: 'Email o cédula es requerido',
              });
              continue;
            }

            // ── Buscar o crear usuario ────────────────────────────────────────────
            let user: User | null = null;

            if (data.email) {
              user = await userRepo.findOneBy({
                email: String(data.email).toLowerCase().trim(),
              });
            }
            if (!user && data.cedula) {
              const candidates = formatCedulaLookupCandidates(String(data.cedula));
              for (const candidate of candidates) {
                user = await userRepo.findOneBy({ cedula: candidate });
                if (user) break;
              }
            }

            if (user) {
              if (
                !this.caslAbilityFactory
                  .createForUser(user)
                  .can(
                    'linkEmployee',
                    subject('User', { id: user.id, roles: user.roles }),
                  )
              ) {
                throw new Error(
                  'La cuenta del Administrador del Sistema (super-admin) está protegida y no puede vincularse ni modificarse mediante carga masiva.',
                );
              }
              const userUpdates: Partial<User> = {};
              if (data.fullName) userUpdates.fullName = String(data.fullName);
              if (data.email)
                userUpdates.email = String(data.email).toLowerCase().trim();
              if (data.cedula) {
                userUpdates.cedula = formatCedulaValue(String(data.cedula));
              }
              if (data.telefono)
                userUpdates.telefono = String(data.telefono).replace(/\D/g, '');
              user = await userRepo.save({ ...user, ...userUpdates });
            } else {
              const password = data.password
                ? String(data.password)
                : `${String(data.cedula || 'Default')}123!`;
              const hashedPassword = await bcrypt.hash(password, 10);
              const draftUser = userRepo.create({
                email: String(data.email || `${String(data.cedula)}@santisimo.edu`).toLowerCase().trim(),
                password: hashedPassword,
                fullName: String(data.fullName || data.name || 'Sin Nombre'),
                roles: ['user'],
                isActive: true,
              });
              if (data.cedula) {
                draftUser.cedula = formatCedulaValue(String(data.cedula));
              }
              if (data.telefono)
                draftUser.telefono = String(data.telefono).replace(/\D/g, '');
              user = await userRepo.save(draftUser);
            }

            if (!user) {
              throw new Error('No se pudo resolver el usuario de la fila');
            }

            // ── Buscar o crear empleado y asignación de período vía dominio compartido ─
            const parsedStartDate = (() => {
              const dateStr = parseDateValueOrNull(data.start_date);
              const parsed = dateStr
                ? new Date(`${dateStr}T00:00:00.000Z`)
                : new Date();
              return isNaN(parsed.getTime()) ? new Date() : parsed;
            })();

            const rawType = data.employeeType
              ? String(data.employeeType).trim().toUpperCase()
              : undefined;
            const resolvedType =
              rawType === EmployeeType.ADMINISTRATIVO ||
              rawType === EmployeeType.OBRERO ||
              rawType === EmployeeType.DOCENTE
                ? rawType
                : undefined;

            const { createdEmployee } =
              await this.employeeUpsertService.upsertWithPeriodAssignment(
                manager,
                {
                  userId: user.id,
                  academicPeriodId:
                    academicPeriodId ||
                    (data.academicPeriodId
                      ? String(data.academicPeriodId)
                      : undefined),
                  start_date: parsedStartDate,
                  employeeType: resolvedType,
                  position: data.position ? String(data.position) : 'General',
                  weeklyHours:
                    data.weeklyHours !== undefined && data.weeklyHours !== ''
                      ? Number(data.weeklyHours)
                      : undefined,
                  dedicationHours:
                    data.dedicationHours !== undefined &&
                    data.dedicationHours !== ''
                      ? Number(data.dedicationHours)
                      : undefined,
                  work_time: data.work_time
                    ? normalizeTime(String(data.work_time))
                    : undefined,
                  hours_per_day: data.hours_per_day
                    ? Number(data.hours_per_day)
                    : undefined,
                  work_schedule: data.work_schedule
                    ? String(data.work_schedule)
                    : undefined,
                },
              );

            if (createdEmployee) {
              created++;
            } else {
              updated++;
            }
          } catch (error: unknown) {
            const message =
              error instanceof Error ? error.message : 'Error desconocido';
            errors.push({
              row: rowNum,
              field: 'general',
              message,
            });
          }
        }

        // Si se encontraron errores durante el procesamiento de filas,
        // revertir la transacción atómicamente para garantizar que no
        // quede un estado de base de datos parcialmente modificado.
        if (errors.length > 0) {
          throw new UploadRollbackException();
        }
      });
    } catch (error: unknown) {
      if (error instanceof UploadRollbackException) {
        return { success: false, created: 0, updated: 0, errors, fileName: file.originalname };
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Error inesperado en la transacción de base de datos';
      errors.push({
        row: 0,
        field: 'transaction',
        message,
      });
      return { success: false, created: 0, updated: 0, errors, fileName: file.originalname };
    }

    return { success: errors.length === 0, created, updated, errors, fileName: file.originalname };
  }
}
