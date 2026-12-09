import { DateFormatter } from 'src/helpers/date-formatter';
import { Content } from 'src/interfaces/pdfmake.interface';

export interface SalaryLineItem {
  label: string;
  amount: number;
}

export interface SalaryBreakdownData {
  baseSalary: number;
  primes: SalaryLineItem[];
  total: number;
  foodBenefit: number;
  deductions?: SalaryLineItem[];
  netTotal?: number;
}

export interface SalaryBreakdownFlags {
  introText?: string;
  showFoodBenefit?: boolean;
  showDeductions?: boolean;
  compact?: boolean;
}

export const salaryBreakdownSection = (
  breakdown: SalaryBreakdownData,
  flags: SalaryBreakdownFlags = {},
): Content[] => {
  const {
    introText = 'Y percibe unas asignaciones de:',
    showFoodBenefit = true,
    showDeductions = false,
    compact = false,
  } = flags;

  const tableBody: Content[][] = [
    [
      { text: 'Sueldo Base Mensual:', fontSize: 10.5 },
      { text: 'Bs.', fontSize: 10.5, bold: true, alignment: 'right' },
      {
        text: DateFormatter.formatBs(breakdown.baseSalary),
        fontSize: 10.5,
        bold: true,
        alignment: 'right',
      },
    ],
  ];

  const activePrimes = breakdown.primes.filter((p) => p.amount > 0);
  if (activePrimes.length > 0) {
    tableBody.push([
      { text: 'Primas:', fontSize: 10.5, bold: true, margin: [0, 3, 0, 1] },
      { text: '' },
      { text: '' },
    ]);
    for (const prime of activePrimes) {
      tableBody.push([
        { text: `${prime.label}:`, fontSize: 10.5 },
        { text: 'Bs.', fontSize: 10.5, bold: true, alignment: 'right' },
        {
          text: DateFormatter.formatBs(prime.amount),
          fontSize: 10.5,
          alignment: 'right',
        },
      ]);
    }
  }

  tableBody.push([
    { text: 'Total:', fontSize: 10.5, margin: [0, 6, 0, 0] },
    {
      text: 'Bs.',
      fontSize: 10.5,
      bold: true,
      alignment: 'right',
      margin: [0, 6, 0, 0],
    },
    {
      text: DateFormatter.formatBs(breakdown.total),
      fontSize: 10.5,
      bold: true,
      alignment: 'right',
      margin: [0, 6, 0, 0],
    },
  ]);

  if (showDeductions && breakdown.deductions && breakdown.deductions.length > 0) {
    tableBody.push([
      { text: 'Deducciones:', fontSize: 10.5, bold: true, margin: [0, 6, 0, 1] },
      { text: '' },
      { text: '' },
    ]);
    for (const ded of breakdown.deductions) {
      if (ded.amount <= 0) continue;
      tableBody.push([
        { text: `${ded.label}:`, fontSize: 10.5 },
        { text: 'Bs.', fontSize: 10.5, bold: true, alignment: 'right' },
        {
          text: DateFormatter.formatBs(ded.amount),
          fontSize: 10.5,
          alignment: 'right',
        },
      ]);
    }
    if (breakdown.netTotal !== undefined) {
      tableBody.push([
        { text: 'Neto a Pagar:', fontSize: 10.5, bold: true, margin: [0, 6, 0, 0] },
        {
          text: 'Bs.',
          fontSize: 10.5,
          bold: true,
          alignment: 'right',
          margin: [0, 6, 0, 0],
        },
        {
          text: DateFormatter.formatBs(breakdown.netTotal),
          fontSize: 10.5,
          bold: true,
          alignment: 'right',
          margin: [0, 6, 0, 0],
        },
      ]);
    }
  }

  const result: Content[] = [
    {
      text: introText,
      style: 'body',
      margin: [0, 0, 0, compact ? 4 : 6],
    },
    {
      margin: [45, 0, 0, compact ? 5 : 8],
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingTop: () => (compact ? 0.5 : 1),
        paddingBottom: () => (compact ? 0.5 : 1),
      },
      table: {
        widths: [165, 25, 70],
        body: tableBody,
      },
    },
  ];

  if (showFoodBenefit) {
    result.push({
      text: [
        'Adicionalmente percibe el Beneficio de Alimentación a razón de ',
        {
          text: `Bs. ${DateFormatter.formatBs(breakdown.foodBenefit)}`,
          bold: true,
        },
      ],
      style: 'body',
      margin: [0, 0, 0, compact ? 6 : 10],
    });
  }

  return result;
};
