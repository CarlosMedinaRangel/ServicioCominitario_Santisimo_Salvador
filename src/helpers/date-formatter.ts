export class DateFormatter {
  static formatter = new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'long',
    day: '2-digit',
    timeZone: 'America/Caracas',
  });
  static utcDateOnlyFormatter = new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'long',
    day: '2-digit',
    timeZone: 'UTC',
  });
  static getDDMMMMYYYY(date: Date): string {
    return this.formatter.format(date);
  }
  static getDateOnlyDDMMMMYYYY(date: Date | string): string {
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
      const [y, m, d] = date.slice(0, 10).split('-').map(Number);
      return this.utcDateOnlyFormatter.format(new Date(Date.UTC(y, m - 1, d)));
    }
    const parsed = date instanceof Date ? date : new Date(date);
    return Number.isNaN(parsed.getTime())
      ? ''
      : this.utcDateOnlyFormatter.format(parsed);
  }
  static formatCedulaHyphen(cedula?: string | null): string {
    if (!cedula) return '';
    const clean = cedula.trim().toUpperCase();
    const prefix = clean.startsWith('E') ? 'E-' : 'V-';
    const digits = clean.replace(/\D/g, '');
    return digits ? `${prefix}${digits}` : clean;
  }
  static formatCedulaDots(cedula?: string | null): string {
    const hyphen = this.formatCedulaHyphen(cedula);
    if (!hyphen) return '';
    const [prefix, digits] = hyphen.split('-');
    if (!digits) return hyphen;
    const withDots = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${prefix}-${withDots}`;
  }
  static getDDMMYYYY(date: Date | string): string {
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
      const [y, m, d] = date.slice(0, 10).split('-');
      return `${d}/${m}/${y}`;
    }
    const parsed = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(parsed.getTime())) return '';
    const d = String(parsed.getUTCDate()).padStart(2, '0');
    const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
    const y = parsed.getUTCFullYear();
    return `${d}/${m}/${y}`;
  }
  static getVenezuelanDayMonthYear(date: Date | string): {
    day: string;
    month: string;
    year: string;
  } {
    const parsed = date instanceof Date ? date : new Date(date);
    const parts = new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Caracas',
    }).formatToParts(parsed);
    const day = parts.find((p) => p.type === 'day')?.value ?? '';
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    return { day, month, year };
  }
  static formatBs(amount: number): string {
    const safe = Number.isFinite(amount) ? amount : 0;
    const fixed = safe.toFixed(2);
    const [intPart, decPart] = fixed.split('.');
    const intWithDots = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${intWithDots},${decPart}`;
  }
}
