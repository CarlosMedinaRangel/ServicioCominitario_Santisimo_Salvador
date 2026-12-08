import * as XLSX from 'xlsx';

export interface UploadError {
  row: number;
  field: string;
  message: string;
}

export interface UploadDiscrepancyWarning {
  row: number;
  cedula: string;
  fullName: string;
  details: Array<{
    field: string;
    plantelValue: number;
    systemValue: number;
  }>;
}

export interface UploadResult {
  success: boolean;
  created: number;
  updated: number;
  errors: UploadError[];
  fileName?: string;
  importId?: string;
  periodYear?: number;
  periodMonth?: number;
  staffType?: string;
  skippedVacancies?: number;
  discrepancyWarningsCount?: number;
  discrepancies?: UploadDiscrepancyWarning[];
  newCodesDetected?: string[];
}

/**
 * Mapea las columnas de una fila tabular cruda a un objeto indexado por campos del DTO
 */
export function extractRowData(
  row: unknown[],
  mapping: Record<string, number>,
): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [field, colIndex] of Object.entries(mapping)) {
    if (colIndex >= 0 && colIndex < row.length) {
      data[field] = row[colIndex];
    }
  }
  return data;
}

/**
 * Convierte valores de fecha crudos de Excel (números de serie, strings o Dates) a formato YYYY-MM-DD
 */
export function formatDateValue(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return '';
    return value.toISOString().split('T')[0];
  }
  if (typeof value === 'number') {
    const date = XLSX.SSF?.parse_date_code?.(value);
    if (date?.y && date?.m && date?.d) {
      return `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
    }
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';

    // Si es un número serial de Excel como string (ej. "43109" o "43108.99")
    const numericSerial = Number(trimmed);
    if (!isNaN(numericSerial) && numericSerial > 1000 && numericSerial < 200000) {
      const date = XLSX.SSF?.parse_date_code?.(numericSerial);
      if (date?.y && date?.m && date?.d) {
        return `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
      }
    }

    // Formato DD/MM/YYYY o D/M/YYYY o DD-MM-YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const dayNum = Number(dmyMatch[1]);
      const monthNum = Number(dmyMatch[2]);
      const yearNum = Number(dmyMatch[3]);
      if (!isValidCalendarDate(yearNum, monthNum, dayNum)) return '';
      return `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }

    // Formato ISO YYYY-MM-DD o YYYY/MM/DD
    const ymdMatch = trimmed.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (ymdMatch) {
      const yearNum = Number(ymdMatch[1]);
      const monthNum = Number(ymdMatch[2]);
      const dayNum = Number(ymdMatch[3]);
      if (!isValidCalendarDate(yearNum, monthNum, dayNum)) return '';
      return `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    }

    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
    return '';
  }
  return '';
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Convierte fechas crudas de Excel devolviendo `null` ante valores vacíos o `'00/00/0000'`.
 */
export function parseDateValueOrNull(value: unknown): string | null {
  const formatted = formatDateValue(value);
  return formatted || null;
}

/**
 * Separa nombres AVEC (`APELLIDOS  NOMBRES`) preservando apellidos compuestos (`DE`, `DEL`, `LA`).
 */
export function splitAvecFullName(rawName: string): {
  lastNames: string;
  firstNames: string;
  fullName: string;
} {
  const cleaned = String(rawName ?? '').trim();
  if (!cleaned) return { lastNames: '', firstNames: '', fullName: '' };

  const blocks = cleaned.split(/\s{2,}/).filter(Boolean);
  if (blocks.length >= 2) {
    const lastNames = blocks[0].trim();
    const firstNames = blocks.slice(1).join(' ').trim();
    return {
      lastNames,
      firstNames,
      fullName: `${firstNames} ${lastNames}`.replace(/\s+/g, ' ').trim(),
    };
  }

  return {
    lastNames: '',
    firstNames: cleaned,
    fullName: cleaned.replace(/\s+/g, ' '),
  };
}

/**
 * Normaliza valores de hora al estándar HH:mm (ej. '8:00' -> '08:00')
 */
export function normalizeTime(value: string): string {
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/**
 * Estandariza la cédula venezolana o extranjera (V / E) sin forzar V sobre E, eliminando puntos.
 */
export function formatCedulaValue(value: string): string {
  let cleaned = String(value).replace(/\./g, '').trim().toUpperCase();
  if (!cleaned) return '';
  if (!cleaned.startsWith('V') && !cleaned.startsWith('E')) {
    cleaned = 'V' + cleaned;
  }
  return cleaned;
}

/**
 * Normaliza la cédula preservando prefijo V/E con guion canónico (ej. `E-81911476` o `V-10744309`).
 */
export function normalizeCedulaCanonical(value: string): string {
  const cleaned = formatCedulaValue(value);
  if (!cleaned) return '';
  const prefix = cleaned.startsWith('E') ? 'E' : 'V';
  const digits = cleaned.replace(/\D/g, '');
  return digits ? `${prefix}-${digits}` : cleaned;
}

/**
 * Retorna variantes posibles de cédula (sin guion y con guion) para búsquedas tolerantes en BD.
 */
export function formatCedulaLookupCandidates(value: string): string[] {
  const canonical = normalizeCedulaCanonical(value);
  if (!canonical) return [];
  const compact = canonical.replace(/-/g, '');
  return Array.from(new Set([compact, canonical]));
}

const AVEC_HEADER_TO_FIELD: Record<string, string> = {
  'apellidos y nombres': 'fullName',
  'identificación': 'cedula',
  'identificacion': 'cedula',
  'sexo': 'sexo',
  'religión': 'religion',
  'religion': 'religion',
  'fecha de ingreso al plantel': 'hireDateOfficial',
  'fecha de ingreso en centros avec': 'hireDateAvec',
  'título': 'academicTitleCode',
  'titulo': 'academicTitleCode',
  'postgrado': 'postgraduateLevel',
  'categoría sistema': 'categorySystem',
  'categoria sistema': 'categorySystem',
  'categoría plantel': 'categorySchool',
  'categoria plantel': 'categorySchool',
  'nivel educativo': 'educationLevelCode',
  'cargo': 'position',
  'horas semanales': 'weeklyHours',
  'horas dedicación': 'dedicationHours',
  'horas dedicacion': 'dedicationHours',
  'sueldo según clasificación': 'sueldoClasificacion',
  'sueldo segun clasificacion': 'sueldoClasificacion',
  'sueldo sistema': 'sueldoSistema',
  'sueldo plantel': 'sueldoPlantel',
  'prima antigüedad': 'primaAntiguedad',
  'prima antiguedad': 'primaAntiguedad',
  'prima antigüedad según sistema': 'primaAntiguedadSistema',
  'prima antiguedad segun sistema': 'primaAntiguedadSistema',
  'prima ejercicio docente': 'primaEjercicioDocente',
  'prima ejercicio docente según sistema': 'primaEjercicioDocenteSistema',
  'prima ejercicio docente segun sistema': 'primaEjercicioDocenteSistema',
  'prima geográfica': 'primaGeografica',
  'prima geografica': 'primaGeografica',
  'prima geográfica según sistema': 'primaGeograficaSistema',
  'prima geografica segun sistema': 'primaGeograficaSistema',
  'prima compensación académica': 'primaCompensacionAcademica',
  'prima compensacion academica': 'primaCompensacionAcademica',
  'prima compensación académica según sistema': 'primaCompensacionAcademicaSistema',
  'prima compensacion academica segun sistema': 'primaCompensacionAcademicaSistema',
  'cantidad de hijos': 'childrenCount',
  'prima por hijo': 'primaPorHijo',
  'prima por hijo según sistema': 'primaPorHijoSistema',
  'prima por hijo segun sistema': 'primaPorHijoSistema',
  'prima asistencial': 'primaAsistencial',
  'prima compensatoria': 'primaCompensatoria',
  'prima educación especial': 'primaEducacionEspecial',
  'prima educacion especial': 'primaEducacionEspecial',
  'prima educación técnica': 'primaEducacionTecnica',
  'prima educacion tecnica': 'primaEducacionTecnica',
  'prima jerarquica': 'primaJerarquica',
  'prima jerárquica': 'primaJerarquica',
  'prima nocturno': 'primaNocturno',
  'porcentaje sso': 'deductionSso',
  'porcentaje rpe': 'deductionRpe',
  'porcentaje faov': 'deductionFaov',
};

/**
 * Construye automáticamente el mapa de columnas AVEC a partir de las cabeceras del Excel.
 */
export function resolveAvecAutoMapping(
  headers: unknown[],
  explicitMapping?: Record<string, number>,
): Record<string, number> {
  const autoMapping: Record<string, number> = {};
  headers.forEach((rawHeader, index) => {
    const normalized = String(rawHeader ?? '')
      .trim()
      .toLowerCase();
    const field = AVEC_HEADER_TO_FIELD[normalized];
    if (field && autoMapping[field] === undefined) {
      autoMapping[field] = index;
    }
  });
  return { ...autoMapping, ...(explicitMapping ?? {}) };
}

/**
 * Detecta filas vacantes oficiales (`V-0` o `VACANTE` en apellidos/nombres).
 */
export function isVacancyRow(rawCedula: unknown, rawName: unknown): boolean {
  const cedula = String(rawCedula ?? '').trim().toUpperCase();
  const name = String(rawName ?? '').trim().toUpperCase();
  if (cedula === 'V-0' || cedula === 'V0' || cedula === '0') return true;
  return name.includes('VACANTE');
}

/**
 * Convierte montos numéricos crudos o texto a número redondeado a 2 decimales.
 */
export function parseNumericAmount(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
  }
  const cleaned = String(value).trim().replace(/\s+/g, '');
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.includes(',')
        ? cleaned.replace(',', '.')
        : cleaned;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
}
