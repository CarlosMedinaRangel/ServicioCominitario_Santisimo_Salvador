import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../entities/employee.entity';
import { Activity } from '../entities/activity.entity';
import { User } from 'src/auth/entities/auth.entity';
import { PrinterService } from 'src/printer/printer.service';
import { DocumentsService } from 'src/documents/documents.service';
import { CryptoService } from 'src/crypto/crypto.service';
import { ActivityService } from '../activity-service/activity-service.service';
import {
  DocumentStatus,
  DocumentType,
  RecipientType,
} from 'src/documents/entities/document-verification.entity';
import { employementLetterReportByID } from 'src/reports/employementLetterByID.report';
import { AcademicPeriodsService } from 'src/academic-periods/academic-periods.service';
import { toEmployeeResponse } from '../mappers/employee-response.mapper';
import { formatCedulaLookupCandidates } from '../utils/excel-parser.util';

export interface ConstanciaOptions {
  month?: string;
  documentId?: string;
  documentType?: DocumentType;
  issuedByUser?: User;
}

@Injectable()
export class ConstanciaService {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(Activity)
    private readonly activityRepository: Repository<Activity>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly printerService: PrinterService,
    private readonly documentsService: DocumentsService,
    private readonly cryptoService: CryptoService,
    private readonly activityService: ActivityService,
    private readonly academicPeriodsService: AcademicPeriodsService,
  ) {}

  private async findEmployee(id: string): Promise<Employee> {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let employee: Employee | null = null;

    if (uuidRegex.test(id)) {
      employee = await this.employeeRepository.findOne({
        where: { userId: id },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
        },
      });
    }

    if (!employee) {
      const candidates = formatCedulaLookupCandidates(id);
      let user: User | null = null;
      for (const candidate of candidates) {
        user = await this.userRepository.findOneBy({ cedula: candidate });
        if (user) break;
      }
      if (user) {
        employee = await this.employeeRepository.findOne({
          where: { userId: user.id },
          relations: {
            user: true,
            periodAssignments: { academicPeriod: true },
          },
        });
      }
    }

    if (!employee) {
      throw new BadRequestException(`No hay empleado con este "${id}" ID`);
    }

    return employee;
  }

  private async resolveInstitutionalSignatories(
    activePeriodId?: string,
  ): Promise<{
    director: { name: string; position: string };
    rector: { name: string; position: string };
  }> {
    const fallback = {
      director: { name: 'Prof. Sussy Margarita Morales', position: 'Directora' },
      rector: { name: 'Lcdo. Ronald Medina', position: 'Rector Administrativo' },
    };

    if (typeof this.employeeRepository.find !== 'function') {
      return fallback;
    }

    const candidates =
      (await this.employeeRepository.find({
        where: { user: { isActive: true } },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
        },
      })) || [];

    const resolved = candidates.map((e) =>
      toEmployeeResponse(e, activePeriodId),
    );
    const directorEmp = resolved.find(
      (e) => /^director/i.test(e.position.trim()) && e.user?.fullName,
    );
    const rectorEmp = resolved.find(
      (e) =>
        /rector.*administrativ/i.test(e.position.trim()) && e.user?.fullName,
    );

    return {
      director: directorEmp
        ? { name: directorEmp.user!.fullName, position: directorEmp.position }
        : fallback.director,
      rector: rectorEmp
        ? { name: rectorEmp.user!.fullName, position: rectorEmp.position }
        : fallback.rector,
    };
  }

  async ConstanciaEmpleadoByID(
    id: string,
    options?: ConstanciaOptions,
  ) {
    const activePeriod =
      await this.academicPeriodsService.findActiveOptional();
    const employee = await this.findEmployee(id);
    const empView = toEmployeeResponse(employee, activePeriod?.id);
    const user = employee.user!;
    const { director, rector } = await this.resolveInstitutionalSignatories(
      activePeriod?.id,
    );

    const employerName = director.name;
    const employerPosition = director.position;
    const secondarySignerName = rector.name;
    const secondarySignerPosition = rector.position;
    const employerCompany = 'U.E. Colegio Santísimo Salvador';
    const issuedBySummary = `${employerName} (${employerPosition}) / ${rector.name} (${rector.position})`;

    let docRecordId: string;
    let qrDataUrl: string;
    let effectiveIssueDate: Date | string;
    let isReused = false;
    let effectiveDocumentType =
      options?.documentType ?? DocumentType.CONSTANCIA_TRABAJO;

    if (
      !options?.documentId &&
      effectiveDocumentType !== DocumentType.CONSTANCIA_TRABAJO
    ) {
      throw new BadRequestException(
        `La generación automática en PDF para el tipo "${effectiveDocumentType}" aún no está disponible.`,
      );
    }

    if (options?.documentId) {
      // 1. Reconstruir documento existente desde el registro criptográfico
      const existing = await this.documentsService.findOne(
        options.documentId,
        true,
      );
      if (!existing) {
        throw new NotFoundException(
          `Documento con ID ${options.documentId} no encontrado.`,
        );
      }
      if (existing.status === DocumentStatus.REVOKED) {
        throw new BadRequestException(
          'No se puede generar la constancia de un documento revocado o anulado.',
        );
      }
      effectiveDocumentType = existing.documentType;
      if (effectiveDocumentType !== DocumentType.CONSTANCIA_TRABAJO) {
        throw new BadRequestException(
          `La descarga automática en PDF para el tipo "${effectiveDocumentType}" aún no está disponible.`,
        );
      }

      // 2. Desencriptar sello criptográfico AES-256-GCM para verificar integridad y extraer fecha inalterable
      const payload = this.cryptoService.decryptPayload(
        existing.verificationCode,
        'DOC',
      );
      effectiveIssueDate = payload.issuedAt || existing.issuedAt;

      // 3. Regenerar QR desde el sello existente sin duplicar registros en base de datos
      qrDataUrl = await this.documentsService.getQrDataUrl(
        existing.verificationCode,
      );
      docRecordId = existing.id;
      isReused = true;
    } else {
      // La Constancia de Trabajo siempre aplica al período académico vigente, no a cortes mensuales
      const activePeriodFilter =
        activePeriod?.id || activePeriod?.label || undefined;
      const periodFilter =
        effectiveDocumentType === DocumentType.CONSTANCIA_TRABAJO
          ? activePeriodFilter
          : options?.month;

      // 1. Verificar si ya existe un documento VÁLIDO emitido para este empleado y período
      const existing =
        await this.documentsService.findValidByRecipientAndPeriod(
          employee.userId,
          effectiveDocumentType,
          periodFilter,
        );

      if (existing) {
        // Reutilizar documento criptográfico existente para garantizar idempotencia y no duplicar registros
        const payload = this.cryptoService.decryptPayload(
          existing.verificationCode,
          'DOC',
        );
        effectiveIssueDate = payload.issuedAt || existing.issuedAt;
        qrDataUrl = await this.documentsService.getQrDataUrl(
          existing.verificationCode,
        );
        docRecordId = existing.id;
        isReused = true;
      } else {
        // Emisión de documento nuevo cuando no existe constancia previa para el período
        const firmantes = secondarySignerName && secondarySignerPosition
          ? [
              `${employerName} (${employerPosition})`,
              `${secondarySignerName} (${secondarySignerPosition})`,
            ]
          : [`${employerName} (${employerPosition})`];

        const issued = await this.documentsService.issueDocument({
          documentType: effectiveDocumentType,
          recipientType: RecipientType.EMPLOYEE,
          recipientId: employee.userId,
          recipientIdentifier: user.cedula || 'N/A',
          recipientName: user.fullName,
          issuedByUserId: options?.issuedByUser?.id,
          issuedByName: options?.issuedByUser?.fullName || issuedBySummary,
          metadata: {
            empresa: employerCompany,
            cargo: empView.position,
            employeeType: empView.employeeType,
            horas: empView.weeklyHours ?? empView.hours_per_day ?? null,
            horario: empView.work_schedule ?? null,
            fechaInicio: empView.start_date,
            academicPeriodId: activePeriod?.id || null,
            anoEscolar: activePeriod?.label || null,
            mes:
              effectiveDocumentType === DocumentType.CONSTANCIA_TRABAJO
                ? null
                : options?.month || null,
            firmantes,
          },
        });
        docRecordId = issued.record.id;
        qrDataUrl = issued.qrDataUrl;
        effectiveIssueDate = issued.record.issuedAt;
      }
    }

    const docDefinition = employementLetterReportByID({
      employerName,
      employerPosition,
      secondarySignerName,
      secondarySignerPosition,
      employerCompany,
      employeeName: user.fullName,
      employeeCedula: user.cedula || 'N/A',
      employeePosition: empView.position,
      employeeStartDate: empView.start_date,
      employeeHours: empView.weeklyHours ?? empView.hours_per_day ?? null,
      employeeWorkSchedule: empView.work_schedule ?? null,
      qrDataUrl,
      verificationId: docRecordId,
      issueDate: effectiveIssueDate,
      isReused,
    });

    const pdf = this.printerService.createPdf(docDefinition);
    void this.activityService.log(employee.userId, {
      tipo: 'Constancia Generada',
      descripcion: 'Constancia de trabajo',
      detalle: `Firmada por ${issuedBySummary}`,
      destacada: true,
    });

    return pdf;
  }
}
