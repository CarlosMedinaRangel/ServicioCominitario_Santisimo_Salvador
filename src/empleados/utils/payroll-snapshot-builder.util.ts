import { parseNumericAmount } from './excel-parser.util';

export interface ComputedPayrollSnapshotData {
  sueldoClasificacion: number;
  sueldoSistema: number;
  primaAntiguedadSistema: number;
  primaEjercicioDocenteSistema: number;
  primaGeograficaSistema: number;
  primaCompensacionAcademicaSistema: number;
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
  grossTotalSystem: number;
  netTotalSystem: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

export function buildPayrollSnapshotData(
  data: Record<string, unknown>,
): ComputedPayrollSnapshotData {
  const sueldoClasificacion = parseNumericAmount(data.sueldoClasificacion);
  const sueldoSistema = parseNumericAmount(data.sueldoSistema);

  const primaAntiguedadSistema = parseNumericAmount(data.primaAntiguedadSistema);
  const primaEjercicioDocenteSistema = parseNumericAmount(
    data.primaEjercicioDocenteSistema,
  );
  const primaGeograficaSistema = parseNumericAmount(data.primaGeograficaSistema);
  const primaCompensacionAcademicaSistema = parseNumericAmount(
    data.primaCompensacionAcademicaSistema,
  );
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

  const netTotalSystem = round2(
    grossTotalSystem - (deductionSso + deductionRpe + deductionFaov),
  );

  return {
    sueldoClasificacion,
    sueldoSistema,
    primaAntiguedadSistema,
    primaEjercicioDocenteSistema,
    primaGeograficaSistema,
    primaCompensacionAcademicaSistema,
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
    grossTotalSystem,
    netTotalSystem,
  };
}
