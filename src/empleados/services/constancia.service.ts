import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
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
import { reciboPagoReport } from 'src/reports/reciboPago.report';
import { AcademicPeriodsService } from 'src/academic-periods/academic-periods.service';
import { AvecCatalogsService } from 'src/avec-catalogs/avec-catalogs.service';
import { AvecCatalogType } from 'src/avec-catalogs/entities/avec-catalog.entity';
import { InstitutionSettingsService } from 'src/institution-settings/institution-settings.service';
import { SalarySourcePolicy } from 'src/institution-settings/entities/institution-settings.entity';
import { PayrollSnapshotRepository } from 'src/payroll/repositories/payroll-snapshot.repository';
import { ConstanciaSalaryBreakdown } from 'src/reports/employementLetterByID.report';
import { EmployeeType } from '../entities/employee-period-assignment.entity';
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
    @Optional()
    private readonly institutionSettingsService?: InstitutionSettingsService,
    @Optional()
    private readonly avecCatalogsService?: AvecCatalogsService,
    @Optional()
    private readonly payrollSnapshotRepository?: PayrollSnapshotRepository,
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

  private formatSignerName(prefix: string, fullName: string): string {
    const cleanPrefix = prefix.trim();
    const cleanName = fullName.trim();
    if (!cleanPrefix) return cleanName;
    if (cleanName.toLowerCase().startsWith(cleanPrefix.toLowerCase())) {
      return cleanName;
    }
    return `${cleanPrefix} ${cleanName}`;
  }

  private async resolveInstitutionalSignatories(
    activePeriodId?: string,
  ): Promise<{
    director: { name: string; position: string; cedula?: string | null };
    rector: { name: string; position: string; cedula?: string | null };
    institutionName: string;
  }> {
    const settings =
      await this.institutionSettingsService?.getSettingsOptional();

    const fallback = {
      director: { name: 'Prof. Sussy Margarita Morales', position: 'Directora', cedula: null as string | null },
      rector: { name: 'Lcdo. Ronald Medina', position: 'Rector Administrativo', cedula: null as string | null },
      institutionName: 'U.E. Colegio Santísimo Salvador',
    };

    const institutionName = settings?.institutionName || fallback.institutionName;

    if (settings?.signer1 && settings?.signer2) {
      return {
        director: {
          name: this.formatSignerName(
            settings.signer1Prefix,
            settings.signer1.fullName,
          ),
          position: settings.signer1.position || fallback.director.position,
          cedula: settings.signer1.cedula ?? null,
        },
        rector: {
          name: this.formatSignerName(
            settings.signer2Prefix,
            settings.signer2.fullName,
          ),
          position: settings.signer2.position || fallback.rector.position,
          cedula: settings.signer2.cedula ?? null,
        },
        institutionName,
      };
    }

    if (typeof this.employeeRepository.find !== 'function') {
      return {
        director: settings?.signer1
          ? {
              name: this.formatSignerName(
                settings.signer1Prefix,
                settings.signer1.fullName,
              ),
              position: settings.signer1.position || fallback.director.position,
            }
          : fallback.director,
        rector: settings?.signer2
          ? {
              name: this.formatSignerName(
                settings.signer2Prefix,
                settings.signer2.fullName,
              ),
              position: settings.signer2.position || fallback.rector.position,
            }
          : fallback.rector,
        institutionName,
      };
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
      director: settings?.signer1
        ? {
            name: this.formatSignerName(
              settings.signer1Prefix,
              settings.signer1.fullName,
            ),
            position: settings.signer1.position || fallback.director.position,
          }
        : directorEmp
          ? { name: directorEmp.user!.fullName, position: directorEmp.position }
          : fallback.director,
      rector: settings?.signer2
        ? {
            name: this.formatSignerName(
              settings.signer2Prefix,
              settings.signer2.fullName,
            ),
            position: settings.signer2.position || fallback.rector.position,
          }
        : rectorEmp
          ? { name: rectorEmp.user!.fullName, position: rectorEmp.position }
          : fallback.rector,
      institutionName,
    };
  }

  private resolveAcademicPrimeLabel(postgraduateLevel?: string | null): string {
    const clean = String(postgraduateLevel ?? '').trim();
    if (!clean || /^ningun/i.test(clean)) return 'Compensación Académica';
    return clean;
  }

  private resolveFoodBenefit(
    employeeType: EmployeeType | string | undefined,
    settings?: Awaited<
      ReturnType<InstitutionSettingsService['getSettingsOptional']>
    >,
  ): number {
    const type = String(employeeType ?? EmployeeType.DOCENTE).toUpperCase();
    if (!settings) {
      return type === EmployeeType.OBRERO ? 1127 : 1000;
    }
    if (type === EmployeeType.OBRERO) return Number(settings.foodBenefitObrero ?? 0);
    if (type === EmployeeType.ADMINISTRATIVO) {
      return Number(settings.foodBenefitAdministrativo ?? 0);
    }
    return Number(settings.foodBenefitDocente ?? 0);
  }

  private async assertVerifiedCargoAndSettings(
    cargoCode: string | null | undefined,
    settings?: Awaited<
      ReturnType<InstitutionSettingsService['getSettingsOptional']>
    >,
  ): Promise<void> {
    if (settings) {
      if (
        !settings.institutionName?.trim() ||
        !settings.plantelCode?.trim() ||
        !settings.avecCode?.trim() ||
        !settings.rif?.trim() ||
        !settings.signer1 ||
        !settings.signer2
      ) {
        throw new BadRequestException(
          'Faltan datos institucionales o firmantes obligatorios en Configuración Institucional.',
        );
      }
    }

    if (cargoCode && this.avecCatalogsService) {
      const cargos = await this.avecCatalogsService.findAll({
        catalogType: AvecCatalogType.CARGO,
      });
      const normalized = cargoCode.trim().toUpperCase();
      const match = cargos.find(
        (c) => c.code.trim().toUpperCase() === normalized,
      );
      if (match && !match.isVerified) {
        throw new BadRequestException(
          `El cargo "${match.code}" aún no está verificado en Catálogos AVEC. Apruébalo antes de emitir constancias.`,
        );
      }
    }
  }

  private async buildSalaryBreakdown(
    employeeId: string,
    employeeType: EmployeeType | string | undefined,
    postgraduateLevel: string | null | undefined,
    settings?: Awaited<
      ReturnType<InstitutionSettingsService['getSettingsOptional']>
    >,
    targetMonth?: { year: number; month: number },
  ): Promise<ConstanciaSalaryBreakdown | null> {
    if (!this.payrollSnapshotRepository) return null;
    const snapshots =
      await this.payrollSnapshotRepository.findWithFinancialsByEmployee(
        employeeId,
        targetMonth ? 24 : 1,
      );
    const snap = targetMonth
      ? snapshots.find(
          (s) =>
            Number(s.periodYear) === targetMonth.year &&
            Number(s.periodMonth) === targetMonth.month,
        )
      : snapshots[0];
    if (!snap) return null;

    const useSystem = settings?.salarySourcePolicy === SalarySourcePolicy.SISTEMA;
    const baseSalary = useSystem
      ? Number(snap.sueldoSistema ?? 0)
      : Number(snap.sueldoPlantel ?? 0);

    const candidatePrimes = [
      {
        label: 'Antigüedad',
        amount: useSystem
          ? Number(snap.primaAntiguedadSistema ?? 0)
          : Number(snap.primaAntiguedad ?? 0),
      },
      {
        label: 'Ejercicio Docente',
        amount: useSystem
          ? Number(snap.primaEjercicioDocenteSistema ?? 0)
          : Number(snap.primaEjercicioDocente ?? 0),
      },
      {
        label: 'Geográfica',
        amount: useSystem
          ? Number(snap.primaGeograficaSistema ?? 0)
          : Number(snap.primaGeografica ?? 0),
      },
      {
        label: this.resolveAcademicPrimeLabel(postgraduateLevel),
        amount: useSystem
          ? Number(snap.primaCompensacionAcademicaSistema ?? 0)
          : Number(snap.primaCompensacionAcademica ?? 0),
      },
      {
        label: 'Hijos',
        amount: useSystem
          ? Number(snap.primaPorHijoSistema ?? 0)
          : Number(snap.primaPorHijo ?? 0),
      },
      { label: 'Asistencial', amount: Number(snap.primaAsistencial ?? 0) },
      { label: 'Compensatoria', amount: Number(snap.primaCompensatoria ?? 0) },
      {
        label: 'Educación Especial',
        amount: Number(snap.primaEducacionEspecial ?? 0),
      },
      {
        label: 'Educación Técnica',
        amount: Number(snap.primaEducacionTecnica ?? 0),
      },
      { label: 'Jerárquica', amount: Number(snap.primaJerarquica ?? 0) },
      { label: 'Nocturno', amount: Number(snap.primaNocturno ?? 0) },
    ];

    const primes = candidatePrimes.filter((p) => p.amount > 0);
    const total = useSystem
      ? Number(snap.grossTotalSystem ?? 0)
      : Number(snap.grossTotalSchool ?? 0);

    const deductions = targetMonth
      ? [
          { label: 'SSO', amount: Number(snap.deductionSso ?? 0) },
          { label: 'RPE', amount: Number(snap.deductionRpe ?? 0) },
          { label: 'FAOV', amount: Number(snap.deductionFaov ?? 0) },
        ].filter((d) => d.amount > 0)
      : undefined;

    const netTotal = targetMonth
      ? snap.netTotalSchool != null
        ? Number(snap.netTotalSchool)
        : Math.max(
            0,
            total -
              (deductions?.reduce((acc, item) => acc + item.amount, 0) ?? 0),
          )
      : undefined;

    return {
      baseSalary,
      primes,
      total,
      foodBenefit: this.resolveFoodBenefit(employeeType, settings),
      ...(deductions ? { deductions } : {}),
      ...(netTotal !== undefined ? { netTotal } : {}),
    };
  }

  private parseReceiptMonth(rawMonth?: string | null): {
    year: number;
    month: number;
    key: string;
    label: string;
  } {
    const trimmed = (rawMonth ?? '').trim();
    const match = /^(\d{4})-(\d{2})$/.exec(trimmed);
    if (!match) {
      throw new BadRequestException(
        'Para generar un recibo de pago debe indicar el mes en formato YYYY-MM (ej: 2026-11).',
      );
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12 || year < 2000 || year > 2100) {
      throw new BadRequestException(
        `El período "${trimmed}" no es válido para un recibo de pago.`,
      );
    }
    const MONTHS_ES = [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ];
    return {
      year,
      month,
      key: `${match[1]}-${match[2]}`,
      label: `${MONTHS_ES[month - 1]} ${year}`,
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
    if (this.avecCatalogsService) {
      empView.position = await this.avecCatalogsService.resolveCargoLabel(
        empView.cargoCode ?? empView.position,
        user.sexo,
        empView.employeeType,
      );
    }
    const settings =
      await this.institutionSettingsService?.getSettingsOptional();
    const { director, rector, institutionName } =
      await this.resolveInstitutionalSignatories(activePeriod?.id);

    await this.assertVerifiedCargoAndSettings(empView.cargoCode, settings);

    const institutionalHeader = settings
      ? {
          institutionName: settings.institutionName,
          agreementText: settings.agreementText,
          plantelCode: settings.plantelCode,
          avecCode: settings.avecCode,
          rif: settings.rif,
        }
      : undefined;

    const institutionalFooter = settings
      ? {
          address: settings.address,
          phone: settings.phone,
          telefax: settings.telefax,
          email: settings.email,
          city: settings.city,
        }
      : undefined;

    const employerName = director.name;
    const employerPosition = this.avecCatalogsService
      ? await this.avecCatalogsService.resolveCargoLabel(director.position)
      : director.position;
    const secondarySignerName = rector.name;
    const secondarySignerPosition = this.avecCatalogsService
      ? await this.avecCatalogsService.resolveCargoLabel(rector.position)
      : rector.position;
    const employerCompany = institutionName;
    const issuedBySummary = `${employerName} (${employerPosition}) / ${rector.name} (${rector.position})`;

    let docRecordId: string;
    let qrDataUrl: string;
    let effectiveIssueDate: Date | string;
    let isReused = false;
    let effectiveDocumentType =
      options?.documentType ?? DocumentType.CONSTANCIA_TRABAJO;
    const isReceiptRequest =
      !options?.documentId &&
      effectiveDocumentType === DocumentType.RECIBO_PAGO;
    const receiptPeriod = isReceiptRequest
      ? this.parseReceiptMonth(options?.month)
      : null;

    if (
      !options?.documentId &&
      effectiveDocumentType !== DocumentType.CONSTANCIA_TRABAJO &&
      effectiveDocumentType !== DocumentType.RECIBO_PAGO
    ) {
      throw new BadRequestException(
        `La generación automática en PDF para el tipo "${effectiveDocumentType}" aún no está disponible.`,
      );
    }

    let salaryBreakdown: ConstanciaSalaryBreakdown | null =
      await this.buildSalaryBreakdown(
        employee.userId,
        empView.employeeType,
        empView.postgraduateLevel,
        settings,
        receiptPeriod
          ? { year: receiptPeriod.year, month: receiptPeriod.month }
          : undefined,
      );

    if (isReceiptRequest && !salaryBreakdown && receiptPeriod) {
      throw new BadRequestException(
        `No existe nómina importada para ${user.fullName} en el período ${receiptPeriod.label} (${receiptPeriod.key}).`,
      );
    }

    let periodLabelForReceipt = receiptPeriod?.label ?? '';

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
      if (
        effectiveDocumentType !== DocumentType.CONSTANCIA_TRABAJO &&
        effectiveDocumentType !== DocumentType.RECIBO_PAGO
      ) {
        throw new BadRequestException(
          `La descarga automática en PDF para el tipo "${effectiveDocumentType}" aún no está disponible.`,
        );
      }
      const existingMeta = existing.metadata as {
        mes?: string | null;
      } | null;
      if (
        effectiveDocumentType === DocumentType.RECIBO_PAGO &&
        existingMeta?.mes
      ) {
        const parsedExisting = this.parseReceiptMonth(existingMeta.mes);
        periodLabelForReceipt = parsedExisting.label;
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
      const frozenBreakdown = existing.metadata?.desgloseSalarial as
        | ConstanciaSalaryBreakdown
        | undefined;
      if (frozenBreakdown) {
        salaryBreakdown = frozenBreakdown;
      }
    } else {
      // La Constancia de Trabajo siempre aplica al período académico vigente, no a cortes mensuales
      const activePeriodFilter =
        activePeriod?.id || activePeriod?.label || undefined;
      const periodFilter =
        effectiveDocumentType === DocumentType.CONSTANCIA_TRABAJO
          ? activePeriodFilter
          : receiptPeriod?.key ?? options?.month;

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
        const frozenBreakdown = existing.metadata?.desgloseSalarial as
          | ConstanciaSalaryBreakdown
          | undefined;
        if (frozenBreakdown) {
          salaryBreakdown = frozenBreakdown;
        }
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
                : receiptPeriod?.key ?? options?.month ?? null,
            firmantes,
            ...(salaryBreakdown ? { desgloseSalarial: salaryBreakdown } : {}),
          },
        });
        docRecordId = issued.record.id;
        qrDataUrl = issued.qrDataUrl;
        effectiveIssueDate = new Date();
      }
    }

    if (effectiveDocumentType === DocumentType.RECIBO_PAGO && !salaryBreakdown) {
      throw new BadRequestException(
        'No se encontró desglose salarial para emitir el recibo de pago.',
      );
    }

    const docDefinition =
      effectiveDocumentType === DocumentType.RECIBO_PAGO
        ? reciboPagoReport({
            employerName,
            employerPosition,
            secondarySignerName,
            secondarySignerPosition,
            employerCompany,
            institutionalHeader,
            institutionalFooter,
            salaryBreakdown: salaryBreakdown!,
            employeeName: user.fullName,
            employeeCedula: user.cedula || 'N/A',
            employeePosition: empView.position,
            employeeType: empView.employeeType,
            periodLabel: periodLabelForReceipt || receiptPeriod?.key || 'Mensual',
            qrDataUrl,
            issueDate: effectiveIssueDate,
            isReused,
          })
        : employementLetterReportByID({
            employerName,
            employerPosition,
            employerCedula: director.cedula,
            secondarySignerName,
            secondarySignerPosition,
            secondarySignerCedula: rector.cedula,
            employerCompany,
            institutionalHeader,
            institutionalFooter,
            salaryBreakdown,
            employeeName: user.fullName,
            employeeCedula: user.cedula || 'N/A',
            employeePosition: empView.position,
            employeeType: empView.employeeType,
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
      tipo:
        effectiveDocumentType === DocumentType.RECIBO_PAGO
          ? 'Recibo de Pago Generado'
          : 'Constancia Generada',
      descripcion:
        effectiveDocumentType === DocumentType.RECIBO_PAGO
          ? `Recibo de pago (${periodLabelForReceipt || receiptPeriod?.key || 'Mensual'})`
          : 'Constancia de trabajo',
      detalle: `Firmada por ${issuedBySummary}`,
      destacada: true,
    });

    return pdf;
  }
}
