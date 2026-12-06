import {
  extractRowData,
  formatDateValue,
  parseDateValueOrNull,
  splitAvecFullName,
  normalizeTime,
  formatCedulaValue,
  normalizeCedulaCanonical,
  formatCedulaLookupCandidates,
} from '../excel-parser.util';

describe('excel-parser.util (Pure Functional Utilities)', () => {
  describe('extractRowData', () => {
    it('should map row columns according to provided index mapping', () => {
      const row = ['V-12345678', 'Juan Pérez', 'juan@test.com', 'Docente'];
      const mapping = {
        cedula: 0,
        fullName: 1,
        email: 2,
        position: 3,
      };

      const result = extractRowData(row, mapping);

      expect(result).toEqual({
        cedula: 'V-12345678',
        fullName: 'Juan Pérez',
        email: 'juan@test.com',
        position: 'Docente',
      });
    });

    it('should ignore column indices that are out of bounds or negative', () => {
      const row = ['Valor A'];
      const mapping = {
        colA: 0,
        colB: 5,
        colC: -1,
      };

      const result = extractRowData(row, mapping);

      expect(result).toEqual({
        colA: 'Valor A',
      });
    });
  });

  describe('formatDateValue', () => {
    it('should format Date instance to YYYY-MM-DD', () => {
      const date = new Date('2024-05-15T12:00:00.000Z');
      expect(formatDateValue(date)).toBe('2024-05-15');
    });

    it('should format string date to YYYY-MM-DD', () => {
      expect(formatDateValue('2023-11-20')).toBe('2023-11-20');
      expect(formatDateValue('15/02/2020')).toBe('2020-02-15');
      expect(formatDateValue('1/9/2023')).toBe('2023-09-01');
      expect(formatDateValue('43109')).toBe('2018-01-09');
    });

    it('should return empty string for null, undefined, or sentinel zero dates (00/00/0000)', () => {
      expect(formatDateValue(null)).toBe('');
      expect(formatDateValue(undefined)).toBe('');
      expect(formatDateValue('00/00/0000')).toBe('');
      expect(formatDateValue('00-00-0000')).toBe('');
      expect(formatDateValue('0000-00-00')).toBe('');
      expect(formatDateValue('31/02/2020')).toBe('');
      expect(parseDateValueOrNull('00/00/0000')).toBeNull();
      expect(parseDateValueOrNull('15/02/2020')).toBe('2020-02-15');
    });
  });

  describe('splitAvecFullName', () => {
    it('should split compound surnames using multi-space separator without breaking DE/DEL/LA', () => {
      expect(splitAvecFullName('RODRIGUEZ DE LEON  MARIA ELENA')).toEqual({
        lastNames: 'RODRIGUEZ DE LEON',
        firstNames: 'MARIA ELENA',
        fullName: 'MARIA ELENA RODRIGUEZ DE LEON',
      });
      expect(splitAvecFullName('DEL VALLE   CARLOS ALBERTO')).toEqual({
        lastNames: 'DEL VALLE',
        firstNames: 'CARLOS ALBERTO',
        fullName: 'CARLOS ALBERTO DEL VALLE',
      });
    });

    it('should gracefully normalize single-spaced names when multi-space delimiter is absent', () => {
      expect(splitAvecFullName('Elena   Rodríguez').fullName).toBe('Rodríguez Elena');
      expect(splitAvecFullName('Juan Pérez')).toEqual({
        lastNames: '',
        firstNames: 'Juan Pérez',
        fullName: 'Juan Pérez',
      });
    });
  });

  describe('normalizeTime', () => {
    it('should pad single-digit hour to two digits (e.g. 8:00 -> 08:00)', () => {
      expect(normalizeTime('8:00')).toBe('08:00');
      expect(normalizeTime('7:30')).toBe('07:30');
    });

    it('should preserve already formatted two-digit hour (e.g. 14:30)', () => {
      expect(normalizeTime('14:30')).toBe('14:30');
    });

    it('should return original string if pattern does not match', () => {
      expect(normalizeTime('invalid-time')).toBe('invalid-time');
    });
  });

  describe('formatCedulaValue', () => {
    it('should prepend V when missing and uppercase characters', () => {
      expect(formatCedulaValue('12345678')).toBe('V12345678');
      expect(formatCedulaValue('v12345678')).toBe('V12345678');
    });

    it('should preserve E- and V- prefixes without forcing V over E-', () => {
      expect(formatCedulaValue('E-81.911.476')).toBe('E-81911476');
      expect(formatCedulaValue('e81911476')).toBe('E81911476');
      expect(normalizeCedulaCanonical('E-81.911.476')).toBe('E-81911476');
      expect(normalizeCedulaCanonical('10.744.309')).toBe('V-10744309');
      expect(formatCedulaLookupCandidates('E-81.911.476')).toEqual([
        'E81911476',
        'E-81911476',
      ]);
    });
  });
});
