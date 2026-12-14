import { Injectable, Optional, BadRequestException } from '@nestjs/common';
import { subject } from '@casl/ability';
import { DataSource, EntityManager } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as XLSX from 'xlsx';
import { AcademicPeriod } from 'src/academic-periods/entities/academic-period.entity';
import { User } from 'src/auth/entities/auth.entity';
import {
  AvecCatalog,
  AvecCatalogType,
} from 'src/avec-catalogs/entities/avec-catalog.entity';
import { CaslAbilityFactory } from 'src/casl/casl-ability.factory';
import { PayrollImport } from 'src/payroll/entities/payroll-import.entity';
import { PayrollSnapshot } from 'src/payroll/entities/payroll-snapshot.entity';
import { Employee } from '../entities/employee.entity';
import { EmployeeType } from '../entities/employee-period-assignment.entity';
import {
  extractRowData,
  formatCedulaLookupCandidates,
  formatCedulaValue,
  isVacancyRow,
  normalizeTime,
  parseDateValueOrNull,
  resolveAvecAutoMapping,
  splitAvecFullName,
  UploadError,
  UploadResult,
} from '../utils/excel-parser.util';
import {
  buildContactCedulaCandidates,
  extractContactFullName,
  extractContactPhones,
  findContactColumnIndices,
} from '../utils/contact-excel-parser.util';
import { buildPayrollSnapshotData } from '../utils/payroll-snapshot-builder.util';
import { EmployeeUpsertService } from './employee-upsert.service';

export interface ExcelUploadOptions {
  periodYear?: number;
  periodMonth?: number;
  staffType?: EmployeeType;
  uploadMode?: 'payroll' | 'contact_update';
  uploadedByUserId?: string;
}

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
  ) {}

  private async resolvePeriodForMonth(
    manager: EntityManager,
    periodYear?: number,
    periodMonth?: number,
    strictMonthMatch = false,
  ): Promise<AcademicPeriod> {
    if (!strictMonthMatch || !periodYear || !periodMonth) {
      return this.employeeUpsertService.resolveTargetPeriod(manager);
    }

    const periods = await manager.find(AcademicPeriod);
    const monthStart = Date.UTC(periodYear, periodMonth - 1, 1);
    const monthEnd = Date.UTC(periodYear, periodMonth, 0, 23, 59, 59, 999);

    const match = periods.find((p) => {
      const start = new Date(p.startDate).getTime();
      const end = new Date(p.endDate).getTime();
      return start <= monthEnd && end >= monthStart;
    });

    if (!match) {
      throw new BadRequestException(
        `No existe un período escolar creado que cubra ${String(periodMonth).padStart(2, '0')}/${periodYear}. Créalo primero en Períodos Escolares.`,
      );
    }
    return match;
  }

  private async ensureAvecCatalogCode(
    manager: EntityManager,
    catalogType: AvecCatalogType,
    rawCode: unknown,
    seenKeys: Set<string>,
    newCodesDetected: string[],
  ): Promise<string | null> {
    const code = String(rawCode ?? '').trim().toUpperCase();
    if (!code) return null;

    const cacheKey = `${catalogType}:${code}`;
    if (seenKeys.has(cacheKey)) return code;
    seenKeys.add(cacheKey);

    const repo = manager.getRepository(AvecCatalog);
    if (!repo) return code;

    const existing = await repo.findOne({
      where: { catalogType, code },
    });
    if (!existing) {
      const created = repo.create({
        catalogType,
        code,
        staffTypeScope: null,
        scopeKey: 'GLOBAL',
        labelMale: code,
        labelFemale: code,
        isVerified: false,
      });
      await repo.save(created);
      newCodesDetected.push(cacheKey);
    }
    return code;
  }

  async uploadFile(
    file: Express.Multer.File,
    mapping: Record<string, number>,
    academicPeriodId?: string,
    options?: ExcelUploadOptions,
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

    const headerRow = jsonData[0] ?? [];
    const effectiveMapping = resolveAvecAutoMapping(headerRow, mapping);

    const rows = jsonData
      .slice(1)
      .filter((r) =>
        r.some((cell) => cell !== undefined && cell !== null && cell !== ''),
      );

    if (options?.uploadMode === 'contact_update') {
      return this.updateContactsFromRows(file.originalname, headerRow, rows, mapping);
    }

    const now = new Date();
    const periodYear = options?.periodYear ?? now.getUTCFullYear();
    const periodMonth = options?.periodMonth ?? now.getUTCMonth() + 1;
    const defaultStaffType = options?.staffType ?? EmployeeType.DOCENTE;

    let created = 0;
    let updated = 0;
    let skippedVacancies = 0;
    let importId: string | undefined;
    const newCodesDetected: string[] = [];
    const seenCatalogKeys = new Set<string>();
    const errors: UploadError[] = [];

    try {
      await this.dataSource.transaction(async (manager) => {
        const userRepo = manager.getRepository(User);
        const payrollImportRepo = manager.getRepository(PayrollImport);
        const payrollSnapshotRepo = manager.getRepository(PayrollSnapshot);

        const resolvedPeriod = academicPeriodId
          ? await this.employeeUpsertService.resolveTargetPeriod(
              manager,
              academicPeriodId,
            )
          : await this.resolvePeriodForMonth(
              manager,
              options?.periodYear,
              options?.periodMonth,
              Boolean(options?.uploadedByUserId),
            );

        let importRecord: PayrollImport | null = null;
        if (options?.uploadedByUserId && payrollImportRepo) {
          importRecord = await payrollImportRepo.save(
            payrollImportRepo.create({
              periodYear,
              periodMonth,
              academicPeriodId: resolvedPeriod.id,
              staffType: defaultStaffType,
              filename: file.originalname,
              totalRowsProcessed: 0,
              skippedVacancies: 0,
              newCodesDetected: [],
              uploadedByUserId: options.uploadedByUserId,
            }),
          );
          importId = importRecord.id;
        }

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;

          try {
            const data = extractRowData(row, effectiveMapping);

            if (isVacancyRow(data.cedula, data.fullName ?? data.name)) {
              skippedVacancies++;
              continue;
            }

            if (!data.email && !data.cedula) {
              errors.push({
                row: rowNum,
                field: 'email/cedula',
                message: 'Email o cédula es requerido',
              });
              continue;
            }

            const rawFullName = String(data.fullName || data.name || '').trim();
            const resolvedFullName = rawFullName
              ? splitAvecFullName(rawFullName).fullName
              : '';
            const rawSexo = String(data.sexo ?? '').trim().toUpperCase();
            const resolvedSexo =
              rawSexo === 'M' || rawSexo === 'F' ? rawSexo : undefined;
            const canonicalCedula = data.cedula
              ? formatCedulaValue(String(data.cedula))
              : undefined;

            let user: User | null = null;
            if (data.email) {
              user = await userRepo.findOneBy({
                email: String(data.email).toLowerCase().trim(),
              });
            }
            if (!user && data.cedula) {
              const candidates = formatCedulaLookupCandidates(
                String(data.cedula),
              );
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
              if (resolvedFullName) userUpdates.fullName = resolvedFullName;
              if (data.email) {
                userUpdates.email = String(data.email).toLowerCase().trim();
              }
              if (canonicalCedula) userUpdates.cedula = canonicalCedula;
              if (resolvedSexo) userUpdates.sexo = resolvedSexo;
              if (data.telefono) {
                userUpdates.telefono = String(data.telefono).replace(/\D/g, '');
              }
              user = await userRepo.save({ ...user, ...userUpdates });
            } else {
              const cedulaDigits =
                (canonicalCedula || String(data.cedula || '0')).replace(
                  /\D/g,
                  '',
                ) || '0';
              const password = data.password
                ? String(data.password)
                : `SantisimoSalvador-${cedulaDigits}-123!`;
              const hashedPassword = await bcrypt.hash(password, 10);
              const draftUser = userRepo.create({
                email: String(
                  data.email || `${cedulaDigits}-santisimoemail@gmail.com`,
                )
                  .toLowerCase()
                  .trim(),
                password: hashedPassword,
                fullName: resolvedFullName || 'Sin Nombre',
                roles: ['user'],
                isActive: true,
                ...(resolvedSexo ? { sexo: resolvedSexo } : {}),
              });
              if (canonicalCedula) draftUser.cedula = canonicalCedula;
              if (data.telefono) {
                draftUser.telefono = String(data.telefono).replace(/\D/g, '');
              }
              user = await userRepo.save(draftUser);
            }

            if (!user) {
              throw new Error('No se pudo resolver el usuario de la fila');
            }

            const officialDateStr =
              parseDateValueOrNull(data.hireDateOfficial) ??
              parseDateValueOrNull(data.start_date);
            const parsedStartDate = officialDateStr
              ? new Date(`${officialDateStr}T00:00:00.000Z`)
              : new Date();
            const safeStartDate = isNaN(parsedStartDate.getTime())
              ? new Date()
              : parsedStartDate;

            const hireDateAvecStr = parseDateValueOrNull(data.hireDateAvec);
            const rawType = data.employeeType
              ? String(data.employeeType).trim().toUpperCase()
              : undefined;
            const resolvedType =
              rawType === EmployeeType.ADMINISTRATIVO ||
              rawType === EmployeeType.OBRERO ||
              rawType === EmployeeType.DOCENTE
                ? rawType
                : defaultStaffType;

            const cargoCode = await this.ensureAvecCatalogCode(
              manager,
              AvecCatalogType.CARGO,
              data.position,
              seenCatalogKeys,
              newCodesDetected,
            );
            const academicTitleCode = await this.ensureAvecCatalogCode(
              manager,
              AvecCatalogType.TITULO,
              data.academicTitleCode,
              seenCatalogKeys,
              newCodesDetected,
            );
            const educationLevelCode = await this.ensureAvecCatalogCode(
              manager,
              AvecCatalogType.NIVEL_EDUCATIVO,
              data.educationLevelCode,
              seenCatalogKeys,
              newCodesDetected,
            );

            const { createdEmployee, employee } =
              await this.employeeUpsertService.upsertWithPeriodAssignment(
                manager,
                {
                  userId: user.id,
                  academicPeriodId:
                    academicPeriodId ||
                    (data.academicPeriodId
                      ? String(data.academicPeriodId)
                      : resolvedPeriod.id),
                  start_date: safeStartDate,
                  hireDateOfficial: officialDateStr
                    ? safeStartDate
                    : undefined,
                  hireDateAvec: hireDateAvecStr
                    ? new Date(`${hireDateAvecStr}T00:00:00.000Z`)
                    : undefined,
                  religion: data.religion
                    ? String(data.religion).trim()
                    : undefined,
                  academicTitleCode: academicTitleCode ?? undefined,
                  postgraduateLevel: data.postgraduateLevel
                    ? String(data.postgraduateLevel).trim()
                    : undefined,
                  employeeType: resolvedType,
                  position: data.position
                    ? String(data.position).trim()
                    : 'General',
                  cargoCode: cargoCode ?? undefined,
                  educationLevelCode: educationLevelCode ?? undefined,
                  categorySystem:
                    data.categorySystem !== undefined &&
                    data.categorySystem !== ''
                      ? String(data.categorySystem).trim()
                      : undefined,
                  weeklyHours:
                    data.weeklyHours !== undefined && data.weeklyHours !== ''
                      ? Number(data.weeklyHours)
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

            if (importRecord && payrollSnapshotRepo) {
              const snapshotData = buildPayrollSnapshotData(data);
              const existingSnapshot = await payrollSnapshotRepo.findOne({
                where: {
                  employeeId: employee.userId,
                  periodYear,
                  periodMonth,
                  staffType: resolvedType,
                },
              });

              const snapshotEntity = payrollSnapshotRepo.create({
                ...(existingSnapshot ? { id: existingSnapshot.id } : {}),
                importId: importRecord.id,
                employeeId: employee.userId,
                academicPeriodId: resolvedPeriod.id,
                periodYear,
                periodMonth,
                staffType: resolvedType,
                cargoCodeAtPeriod: cargoCode,
                educationLevelAtPeriod: educationLevelCode,
                ...snapshotData,
              });
              await payrollSnapshotRepo.save(snapshotEntity);
            }

            if (createdEmployee) {
              created++;
            } else {
              updated++;
            }
          } catch (error: unknown) {
            const rawMessage =
              error instanceof Error ? error.message : 'Error desconocido';
            const message =
              rawMessage.includes('duplicate key') || rawMessage.includes('UQ_')
                ? 'Registro duplicado (cédula o correo ya existente en otra fila).'
                : rawMessage.includes('violates') || rawMessage.includes('invalid input')
                  ? 'Formato de datos incompatible en una columna de esta fila.'
                  : rawMessage;
            errors.push({
              row: rowNum,
              field: 'general',
              message,
            });
          }
        }

        if (errors.length > 0) {
          throw new UploadRollbackException();
        }

        if (importRecord && payrollImportRepo) {
          importRecord.totalRowsProcessed = created + updated;
          importRecord.skippedVacancies = skippedVacancies;
          importRecord.newCodesDetected = newCodesDetected;
          await payrollImportRepo.save(importRecord);
        }
      });
    } catch (error: unknown) {
      return this.buildTransactionErrorResult(file.originalname, errors, error);
    }

    return {
      success: errors.length === 0,
      created,
      updated,
      errors,
      fileName: file.originalname,
      ...(importId ? { importId } : {}),
      periodYear,
      periodMonth,
      staffType: defaultStaffType,
      skippedVacancies,
      newCodesDetected,
    };
  }

  private buildTransactionErrorResult(
    filename: string,
    errors: UploadError[],
    error: unknown,
  ): UploadResult {
    if (!(error instanceof UploadRollbackException)) {
      const rawMessage =
        error instanceof Error
          ? error.message
          : 'Error inesperado en la transacción de base de datos';
      const message =
        rawMessage.includes('violates') || rawMessage.includes('QueryFailed')
          ? 'Error de integridad al guardar el lote en la base de datos.'
          : rawMessage;
      errors.push({
        row: 0,
        field: 'transaction',
        message,
      });
    }
    return {
      success: false,
      created: 0,
      updated: 0,
      errors,
      fileName: filename,
    };
  }

  private async updateContactsFromRows(
    filename: string,
    headerRow: unknown[],
    rows: unknown[][],
    mapping: Record<string, number>,
  ): Promise<UploadResult> {
    const indices = findContactColumnIndices(headerRow, mapping);
    const { cedulaIdx, nacIdx, emailIdx, phoneIdx, sexoIdx } = indices;

    if (cedulaIdx < 0 || (emailIdx < 0 && phoneIdx < 0)) {
      throw new BadRequestException(
        'El archivo debe incluir columnas de Cédula y Correo/Teléfono para actualizar contactos.',
      );
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: UploadError[] = [];
    const seenEmailsInBatch = new Map<string, string>();

    try {
      await this.dataSource.transaction(async (manager) => {
        const userRepo = manager.getRepository(User);
        const employeeRepo = manager.getRepository(Employee);
        const targetPeriod =
          await this.employeeUpsertService.resolveTargetPeriod(manager);
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;
          const rawCedula = String(row[cedulaIdx] ?? '').trim();
          if (!rawCedula || isVacancyRow(rawCedula, '')) {
            skipped++;
            continue;
          }

          const rawNationality = nacIdx >= 0 ? row[nacIdx] : undefined;
          const candidates = buildContactCedulaCandidates(
            rawCedula,
            rawNationality,
          );
          let user: User | null = null;
          for (const candidate of candidates) {
            user = await userRepo.findOneBy({ cedula: candidate });
            if (user) break;
          }

          if (
            user &&
            !this.caslAbilityFactory
              .createForUser(user)
              .can(
                'linkEmployee',
                subject('User', { id: user.id, roles: user.roles }),
              )
          ) {
            skipped++;
            continue;
          }

          let validEmail: string | undefined;
          if (emailIdx >= 0) {
            const emailVal = String(row[emailIdx] ?? '').toLowerCase().trim();
            if (emailVal && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
              const batchOwnerId = seenEmailsInBatch.get(emailVal);
              const owner = await userRepo.findOneBy({ email: emailVal });
              if (
                (batchOwnerId && batchOwnerId !== (user?.id ?? `new-${rowNum}`)) ||
                (owner && owner.id !== user?.id)
              ) {
                errors.push({
                  row: rowNum,
                  field: 'email',
                  message: `El correo "${emailVal}" ya pertenece a otro usuario.`,
                });
                continue;
              }
              seenEmailsInBatch.set(emailVal, user?.id ?? `new-${rowNum}`);
              validEmail = emailVal;
            }
          }

          const normalizedPhones =
            phoneIdx >= 0 ? extractContactPhones(row[phoneIdx]) : null;

          if (!user) {
            const canonicalCedula =
              candidates.find((c) => c.includes('-')) ?? candidates[0];
            if (!canonicalCedula) {
              skipped++;
              continue;
            }
            const cedulaDigits = canonicalCedula.replace(/\D/g, '') || '0';
            const hashedPassword = await bcrypt.hash(
              `SantisimoSalvador-${cedulaDigits}-123!`,
              10,
            );
            const fullName =
              extractContactFullName(row, indices) || 'Sin Nombre';
            const rawSexo =
              sexoIdx >= 0
                ? String(row[sexoIdx] ?? '').trim().toUpperCase()
                : '';
            const sexo =
              rawSexo === 'M' || rawSexo === 'F' ? rawSexo : undefined;

            const draftUser = userRepo.create({
              email: validEmail ?? `${cedulaDigits}-santisimoemail@gmail.com`,
              password: hashedPassword,
              fullName,
              cedula: canonicalCedula,
              roles: ['user'],
              isActive: true,
              ...(sexo ? { sexo } : {}),
              ...(normalizedPhones ? { telefono: normalizedPhones } : {}),
            });
            const savedUser = await userRepo.save(draftUser);
            await this.employeeUpsertService.upsertWithPeriodAssignment(
              manager,
              {
                userId: savedUser.id,
                academicPeriodId: targetPeriod.id,
                start_date: new Date(),
                employeeType: EmployeeType.DOCENTE,
                position: 'Por asignar',
              },
            );
            created++;
            continue;
          }

          const updates: Partial<User> = {};
          if (validEmail) updates.email = validEmail;
          if (normalizedPhones) updates.telefono = normalizedPhones;

          const existingEmployee = await employeeRepo.findOneBy({
            userId: user.id,
          });
          if (!existingEmployee) {
            await this.employeeUpsertService.upsertWithPeriodAssignment(
              manager,
              {
                userId: user.id,
                academicPeriodId: targetPeriod.id,
                start_date: new Date(),
                employeeType: EmployeeType.DOCENTE,
                position: 'Por asignar',
              },
            );
          }

          if (Object.keys(updates).length > 0 || !existingEmployee) {
            if (Object.keys(updates).length > 0) {
              Object.assign(user, updates);
              await userRepo.save(user);
            }
            updated++;
          } else {
            skipped++;
          }
        }

        if (errors.length > 0) {
          throw new UploadRollbackException();
        }
      });
    } catch (error: unknown) {
      return this.buildTransactionErrorResult(filename, errors, error);
    }

    return {
      success: true,
      created,
      updated,
      errors,
      fileName: filename,
      skippedVacancies: skipped,
    };
  }
}
