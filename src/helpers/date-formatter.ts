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
}
