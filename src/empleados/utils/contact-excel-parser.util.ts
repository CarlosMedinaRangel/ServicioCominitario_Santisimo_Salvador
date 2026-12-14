import { formatCedulaLookupCandidates } from './excel-parser.util';

export interface ContactColumnIndices {
  cedulaIdx: number;
  nacIdx: number;
  emailIdx: number;
  phoneIdx: number;
  firstName1Idx: number;
  firstName2Idx: number;
  lastName1Idx: number;
  lastName2Idx: number;
  fullNameIdx: number;
  sexoIdx: number;
}

function normalizeHeaderName(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(\*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resuelve los índices de columna para la carga masiva de contactos (Cédula, Nacionalidad, Correo, Teléfono),
 * priorizando mapeo explícito y cayendo en coincidencia por título normalizado.
 */
export function findContactColumnIndices(
  headerRow: unknown[],
  mapping: Record<string, number>,
): ContactColumnIndices {
  const normalizedHeaders = headerRow.map(normalizeHeaderName);

  const findCol = (field: string, patterns: RegExp[]): number => {
    const explicit = mapping[field];
    if (explicit !== undefined && explicit >= 0 && explicit < normalizedHeaders.length) {
      return explicit;
    }
    return normalizedHeaders.findIndex((h) => patterns.some((p) => p.test(h)));
  };

  return {
    cedulaIdx: findCol('cedula', [/cedula\s*titular/, /^cedula$/]),
    nacIdx: findCol('nac', [/^nac\s*titular$/, /^nacionalidad$/]),
    emailIdx: findCol('email', [/correo/, /email/, /e-mail/]),
    phoneIdx: findCol('telefono', [/telefono/, /celular/, /movil/]),
    firstName1Idx: findCol('firstName1', [/^primer nombre$/]),
    firstName2Idx: findCol('firstName2', [/^segundo nombre$/]),
    lastName1Idx: findCol('lastName1', [/^primer apellido$/]),
    lastName2Idx: findCol('lastName2', [/^segundo apellido$/]),
    fullNameIdx: findCol('fullName', [/apellidos y nombres/, /nombre completo/, /^nombre$/]),
    sexoIdx: findCol('sexo', [/^sexo$/]),
  };
}

/**
 * Construye el nombre completo desde columnas separadas (PRIMER NOMBRE, etc.) o columna única.
 */
export function extractContactFullName(
  row: unknown[],
  indices: ContactColumnIndices,
): string {
  const parts = [
    indices.firstName1Idx >= 0 ? row[indices.firstName1Idx] : '',
    indices.firstName2Idx >= 0 ? row[indices.firstName2Idx] : '',
    indices.lastName1Idx >= 0 ? row[indices.lastName1Idx] : '',
    indices.lastName2Idx >= 0 ? row[indices.lastName2Idx] : '',
  ]
    .map((p) => String(p ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (parts.length > 0) {
    return parts.join(' ');
  }
  if (indices.fullNameIdx >= 0) {
    return String(row[indices.fullNameIdx] ?? '').replace(/\s+/g, ' ').trim();
  }
  return '';
}

/**
 * Construye candidatos de búsqueda de cédula para el Excel de contactos.
 * Cuando `Cédula` viene solo como dígitos, considera `Nac Titular` (VENEZOLANO / EXTRANJERO)
 * y soporta búsqueda en ambos prefijos (`V`/`E`, con y sin guion) para no omitir extranjeros.
 */
export function buildContactCedulaCandidates(
  rawCedula: unknown,
  rawNationality?: unknown,
): string[] {
  const raw = String(rawCedula ?? '')
    .replace(/\./g, '')
    .trim()
    .toUpperCase();
  if (!raw) return [];

  if (raw.startsWith('V') || raw.startsWith('E')) {
    return formatCedulaLookupCandidates(raw);
  }

  const digits = raw.replace(/\D/g, '');
  if (!digits) return [];

  const nat = String(rawNationality ?? '')
    .trim()
    .toUpperCase();

  const isForeign = nat.startsWith('E');
  const primaryPrefix = isForeign ? 'E' : 'V';
  const secondaryPrefix = isForeign ? 'V' : 'E';

  return Array.from(
    new Set([
      `${primaryPrefix}${digits}`,
      `${primaryPrefix}-${digits}`,
      `${secondaryPrefix}${digits}`,
      `${secondaryPrefix}-${digits}`,
    ]),
  );
}

/**
 * Extrae y normaliza uno o varios teléfonos venezolanos desde una celda (ej. `0416-7609045 / 0416-5763614`
 * o `0424-7533677  0276-3431934`) sin concatenarlos en una sola cadena inválida.
 * Devuelve dígitos limpios por número, separados por ` / ` cuando hay múltiples.
 */
export function extractContactPhones(rawValue: unknown): string | null {
  const text = String(rawValue ?? '').trim();
  if (!text) return null;

  const chunks = text
    .split(/[/,;\r\n]+|\s{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const phones: string[] = [];

  for (const chunk of chunks) {
    const digits = chunk.replace(/\D/g, '');
    if (!digits) continue;

    // Si en un mismo bloque quedaron dos números venezolanos seguidos (20-22 dígitos), separarlos.
    if (digits.length >= 20) {
      const splitMatches = digits.match(/0\d{9,10}/g);
      if (splitMatches && splitMatches.length > 0) {
        phones.push(...splitMatches);
        continue;
      }
    }

    phones.push(digits);
  }

  if (phones.length === 0) return null;
  const uniquePhones = Array.from(new Set(phones));
  return uniquePhones.join(' / ');
}
