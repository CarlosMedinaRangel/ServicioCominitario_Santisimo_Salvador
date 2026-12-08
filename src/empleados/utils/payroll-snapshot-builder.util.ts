import { PayrollDiscrepancyItem } from '../../payroll/entities/payroll-snapshot.entity';
import { parseNumericAmount } from './excel-parser.util';

export interface ComputedPayrollSnapshotData {
  sueldoClasificacion: number;
  sueldoSistema: number;
  sueldoPlantel: number;
  primaAntiguedad: number;
  primaAntiguedadSistema: number;
  primaEjercicioDocente: number;
  primaEjercicioDocenteSistema: number;
  primaGeografica: number;
  primaGeograficaSistema: number;
  primaCompensacionAcademica: number;
  primaCompensacionAcademicaSistema: number;
  primaPorHijo: number;
  primaPorHijoSistema: number;
  childrenCount: number;
  primaAsistencial: number;
  primaCompensatoria: number;
  primaEducacionEspecial: number;
  primaEducacionTecnica: number;
  primaJerarquica: number;
  primaNocturno: number;
  deductionSso: number;
  deductionRpe: number;
  deductionFaov: number;
  grossTotalSchool: number;
  grossTotalSystem: number;
  netTotalSchool: number;
  hasSystemDiscrepancy: boolean;
  discrepancyDetails: PayrollDiscrepancyItem[] | null;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

export function buildPayrollSnapshotData(
  data: Record<string, unknown>,
): ComputedPayrollSnapshotData {
  const sueldoClasificacion = parseNumericAmount(data.sueldoClasificacion);
  const sueldoSistema = parseNumericAmount(data.sueldoSistema);
  const sueldoPlantel = parseNumericAmount(data.sueldoPlantel);

  const primaAntiguedad = parseNumericAmount(data.primaAntiguedad);
  const primaAntiguedadSistema = parseNumericAmount(data.primaAntiguedadSistema);
  const primaEjercicioDocente = parseNumericAmount(data.primaEjercicioDocente);
  const primaEjercicioDocenteSistema = parseNumericAmount(
    data.primaEjercicioDocenteSistema,
  );
  const primaGeografica = parseNumericAmount(data.primaGeografica);
  const primaGeograficaSistema = parseNumericAmount(data.primaGeograficaSistema);
  const primaCompensacionAcademica = parseNumericAmount(
    data.primaCompensacionAcademica,
  );
  const primaCompensacionAcademicaSistema = parseNumericAmount(
    data.primaCompensacionAcademicaSistema,
  );
  const primaPorHijo = parseNumericAmount(data.primaPorHijo);
  const primaPorHijoSistema = parseNumericAmount(data.primaPorHijoSistema);
  const childrenCount = Math.max(
    0,
    Math.trunc(parseNumericAmount(data.childrenCount)),
  );

  const primaAsistencial = parseNumericAmount(data.primaAsistencial);
  const primaCompensatoria = parseNumericAmount(data.primaCompensatoria);
  const primaEducacionEspecial = parseNumericAmount(data.primaEducacionEspecial);
  const primaEducacionTecnica = parseNumericAmount(data.primaEducacionTecnica);
  const primaJerarquica = parseNumericAmount(data.primaJerarquica);
  const primaNocturno = parseNumericAmount(data.primaNocturno);

  const deductionSso = parseNumericAmount(data.deductionSso);
  const deductionRpe = parseNumericAmount(data.deductionRpe);
  const deductionFaov = parseNumericAmount(data.deductionFaov);

  const grossTotalSchool = round2(
    sueldoPlantel +
      primaAntiguedad +
      primaEjercicioDocente +
      primaGeografica +
      primaCompensacionAcademica +
      primaPorHijo +
      primaAsistencial +
      primaCompensatoria +
      primaEducacionEspecial +
      primaEducacionTecnica +
      primaJerarquica +
      primaNocturno,
  );

  const grossTotalSystem = round2(
    sueldoSistema +
      primaAntiguedadSistema +
      primaEjercicioDocenteSistema +
      primaGeograficaSistema +
      primaCompensacionAcademicaSistema +
      primaPorHijoSistema +
      primaAsistencial +
      primaCompensatoria +
      primaEducacionEspecial +
      primaEducacionTecnica +
      primaJerarquica +
      primaNocturno,
  );

  const netTotalSchool = round2(
    grossTotalSchool - (deductionSso + deductionRpe + deductionFaov),
  );

  const comparisons: Array<[string, number, number]> = [
    ['Sueldo', sueldoPlantel, sueldoSistema],
    ['Prima Antigüedad', primaAntiguedad, primaAntiguedadSistema],
    [
      'Prima Ejercicio Docente',
      primaEjercicioDocente,
      primaEjercicioDocenteSistema,
    ],
    ['Prima Geográfica', primaGeografica, primaGeograficaSistema],
    [
      'Prima Compensación Académica',
      primaCompensacionAcademica,
      primaCompensacionAcademicaSistema,
    ],
    ['Prima por Hijo', primaPorHijo, primaPorHijoSistema],
  ];

  const discrepancyDetails: PayrollDiscrepancyItem[] = [];
  if (sueldoPlantel > 0 || sueldoSistema > 0) {
    for (const [field, plantelValue, systemValue] of comparisons) {
      if (Math.abs(plantelValue - systemValue) > 0.009) {
        discrepancyDetails.push({ field, plantelValue, systemValue });
      }
    }
  }

  return {
    sueldoClasificacion,
    sueldoSistema,
    sueldoPlantel,
    primaAntiguedad,
    primaAntiguedadSistema,
    primaEjercicioDocente,
    primaEjercicioDocenteSistema,
    primaGeografica,
    primaGeograficaSistema,
    primaCompensacionAcademica,
    primaCompensacionAcademicaSistema,
    primaPorHijo,
    primaPorHijoSistema,
    childrenCount,
    primaAsistencial,
    primaCompensatoria,
    primaEducacionEspecial,
    primaEducacionTecnica,
    primaJerarquica,
    primaNocturno,
    deductionSso,
    deductionRpe,
    deductionFaov,
    grossTotalSchool,
    grossTotalSystem,
    netTotalSchool,
    hasSystemDiscrepancy: discrepancyDetails.length > 0,
    discrepancyDetails:
      discrepancyDetails.length > 0 ? discrepancyDetails : null,
  };
}
