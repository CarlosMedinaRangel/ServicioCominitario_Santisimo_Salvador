import {
  PayrollImportResponseDto,
  PayrollSnapshotResponseDto,
} from '../dto/payroll-response.dto';
import { PayrollImport } from '../entities/payroll-import.entity';
import { PayrollSnapshot } from '../entities/payroll-snapshot.entity';

export function toSafePayrollImport(
  entity: PayrollImport,
): PayrollImportResponseDto {
  return {
    id: entity.id,
    periodYear: entity.periodYear,
    periodMonth: entity.periodMonth,
    academicPeriodId: entity.academicPeriodId,
    academicPeriodLabel: entity.academicPeriod?.label ?? null,
    staffType: entity.staffType,
    filename: entity.filename,
    totalRowsProcessed: entity.totalRowsProcessed,
    skippedVacancies: entity.skippedVacancies,
    discrepancyWarningsCount: entity.discrepancyWarningsCount,
    newCodesDetected: entity.newCodesDetected ?? [],
    uploadedByUserId: entity.uploadedByUserId,
    createdAt: entity.createdAt,
  };
}

export function toSafePayrollSnapshot(
  entity: PayrollSnapshot,
): PayrollSnapshotResponseDto {
  return {
    id: entity.id,
    importId: entity.importId,
    employeeId: entity.employeeId,
    academicPeriodId: entity.academicPeriodId,
    academicPeriodLabel: entity.academicPeriod?.label ?? null,
    periodYear: entity.periodYear,
    periodMonth: entity.periodMonth,
    staffType: entity.staffType,
    cargoCodeAtPeriod: entity.cargoCodeAtPeriod ?? null,
    educationLevelAtPeriod: entity.educationLevelAtPeriod ?? null,
    sueldoClasificacion: Number(entity.sueldoClasificacion ?? 0),
    sueldoSistema: Number(entity.sueldoSistema ?? 0),
    sueldoPlantel: Number(entity.sueldoPlantel ?? 0),
    primaAntiguedad: Number(entity.primaAntiguedad ?? 0),
    primaEjercicioDocente: Number(entity.primaEjercicioDocente ?? 0),
    primaGeografica: Number(entity.primaGeografica ?? 0),
    primaCompensacionAcademica: Number(entity.primaCompensacionAcademica ?? 0),
    primaPorHijo: Number(entity.primaPorHijo ?? 0),
    childrenCount: Number(entity.childrenCount ?? 0),
    primaAsistencial: Number(entity.primaAsistencial ?? 0),
    primaCompensatoria: Number(entity.primaCompensatoria ?? 0),
    primaEducacionEspecial: Number(entity.primaEducacionEspecial ?? 0),
    primaEducacionTecnica: Number(entity.primaEducacionTecnica ?? 0),
    primaJerarquica: Number(entity.primaJerarquica ?? 0),
    primaNocturno: Number(entity.primaNocturno ?? 0),
    deductionSso: Number(entity.deductionSso ?? 0),
    deductionRpe: Number(entity.deductionRpe ?? 0),
    deductionFaov: Number(entity.deductionFaov ?? 0),
    grossTotalSchool: Number(entity.grossTotalSchool ?? 0),
    grossTotalSystem: Number(entity.grossTotalSystem ?? 0),
    netTotalSchool: Number(entity.netTotalSchool ?? 0),
    hasSystemDiscrepancy: Boolean(entity.hasSystemDiscrepancy),
    discrepancyDetails: entity.discrepancyDetails ?? null,
    createdAt: entity.createdAt,
  };
}
