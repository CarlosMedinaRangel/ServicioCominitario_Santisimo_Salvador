import {
  isVacancyRow,
  parseNumericAmount,
  resolveAvecAutoMapping,
} from '../excel-parser.util';
import { buildPayrollSnapshotData } from '../payroll-snapshot-builder.util';

describe('AVEC XLS Parser & PayrollSnapshot Builder', () => {
  it('should auto-map real AVEC headers case-insensitively', () => {
    const headers = [
      'Centro',
      'Apellidos Y Nombres',
      'Identificación',
      'Sexo',
      'Fecha de ingreso al Plantel',
      'Cargo',
      'Sueldo Plantel',
      'Sueldo SISTEMA',
      'Porcentaje SSO',
      'Porcentaje RPE',
      'Porcentaje FAOV',
    ];

    const mapping = resolveAvecAutoMapping(headers);
    expect(mapping).toMatchObject({
      fullName: 1,
      cedula: 2,
      sexo: 3,
      hireDateOfficial: 4,
      position: 5,
      sueldoPlantel: 6,
      sueldoSistema: 7,
      deductionSso: 8,
      deductionRpe: 9,
      deductionFaov: 10,
    });
  });

  it('should detect V-0 and VACANTE rows as vacancies', () => {
    expect(isVacancyRow('V-0', 'ESCALANTE')).toBe(true);
    expect(isVacancyRow('V-123456', 'VACANTE PPH')).toBe(true);
    expect(isVacancyRow('V-10744309', 'ESCALANTE DE ZAMBRANO  CARMEN')).toBe(false);
  });

  it('should parse numeric amounts in both dot and Venezuelan comma format', () => {
    expect(parseNumericAmount(450.7)).toBe(450.7);
    expect(parseNumericAmount('1.234,56')).toBe(1234.56);
    expect(parseNumericAmount('34,24')).toBe(34.24);
    expect(parseNumericAmount('')).toBe(0);
  });

  it('should compute exact gross, net, and Plantel vs SISTEMA discrepancies', () => {
    const result = buildPayrollSnapshotData({
      sueldoClasificacion: 342.43,
      sueldoPlantel: 342.43,
      sueldoSistema: 342.43,
      primaAntiguedad: 13.7,
      primaAntiguedadSistema: 13.7,
      primaEjercicioDocente: 32.24,
      primaEjercicioDocenteSistema: 34.24,
      primaGeografica: 34.24,
      primaGeograficaSistema: 34.24,
      primaAsistencial: 17.5,
      deductionSso: 20.35,
      deductionRpe: 2.54,
      deductionFaov: 4.67,
    });

    expect(result.grossTotalSchool).toBe(440.11);
    expect(result.grossTotalSystem).toBe(442.11);
    expect(result.netTotalSchool).toBe(412.55);
    expect(result.hasSystemDiscrepancy).toBe(true);
    expect(result.discrepancyDetails).toEqual([
      {
        field: 'Prima Ejercicio Docente',
        plantelValue: 32.24,
        systemValue: 34.24,
      },
    ]);
  });
});
