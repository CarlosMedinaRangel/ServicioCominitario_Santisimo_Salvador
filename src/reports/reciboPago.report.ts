import type { StyleDictionary } from 'pdfmake/build/pdfmake';
import { Content, TDocumentDefinitions } from 'src/interfaces/pdfmake.interface';
import { headerSection, InstitutionalHeaderData } from './sections/header.section';
import { footerSection, InstitutionalFooterData } from './sections/footer.section';
import { signaturesSection } from './sections/signatures.section';
import {
  salaryBreakdownSection,
  SalaryBreakdownData,
} from './sections/salary-breakdown.section';
import { DateFormatter } from 'src/helpers/date-formatter';
import { User } from 'src/auth/entities/auth.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from 'src/empleados/entities/employee-period-assignment.entity';

const styles: StyleDictionary = {
  header: {
    fontSize: 13,
    bold: true,
    alignment: 'center',
    margin: [0, 8, 0, 4],
    color: '#0f172a',
  },
  subheader: {
    fontSize: 10.5,
    bold: true,
    alignment: 'center',
    margin: [0, 0, 0, 10],
    color: '#334155',
  },
  body: {
    alignment: 'justify',
    lineHeight: 1.25,
    fontSize: 10.5,
    color: '#0f172a',
  },
  signature: {
    fontSize: 10.5,
    bold: true,
    italics: true,
    color: '#0f172a',
  },
};

export interface ReciboPagoReportProps {
  employerName: string;
  employerPosition: string;
  secondarySignerName?: string;
  secondarySignerPosition?: string;
  employeeName: User['fullName'];
  employeeCedula: NonNullable<User['cedula']>;
  employeePosition: EmployeePeriodAssignment['position'];
  employeeType?: EmployeeType | string;
  periodLabel: string;
  employerCompany: string;
  institutionalHeader?: InstitutionalHeaderData;
  institutionalFooter?: InstitutionalFooterData;
  salaryBreakdown: SalaryBreakdownData;
  issueDate?: Date | string;
  isReused?: boolean;
  qrDataUrl?: string;
}

export const reciboPagoReport = (
  Props: ReciboPagoReportProps,
): TDocumentDefinitions => {
  const {
    employeeName,
    employeeCedula,
    employeePosition,
    employeeType = EmployeeType.DOCENTE,
    periodLabel,
    employerCompany,
    employerName,
    employerPosition,
    secondarySignerName,
    secondarySignerPosition,
    institutionalHeader,
    institutionalFooter,
    salaryBreakdown,
    issueDate,
    isReused = false,
    qrDataUrl,
  } = Props;

  const targetDate = issueDate ? new Date(issueDate) : new Date();
  const formattedIssueDate = DateFormatter.getDDMMMMYYYY(targetDate);
  const formattedCedulaDots = DateFormatter.formatCedulaDots(employeeCedula);
  const city = institutionalFooter?.city || 'San Cristóbal';
  const { day, month, year } = DateFormatter.getVenezuelanDayMonthYear(targetDate);

  const documentTitle =
    `Recibo de Pago (${formattedIssueDate}) - ${employeeName} ${DateFormatter.formatCedulaHyphen(employeeCedula)}`.trim();

  const headerData: InstitutionalHeaderData = institutionalHeader ?? {
    institutionName: employerCompany,
    agreementText: 'CONVENIO MPPE – AVEC',
    plantelCode: 'PD01022023',
    avecCode: '230032',
    rif: 'J-09004532-5',
  };

  const isObrero = String(employeeType).toUpperCase() === EmployeeType.OBRERO;
  const cargoDisplay = isObrero
    ? 'Personal Obrero'
    : employeePosition.toUpperCase();

  const employeeInfoBlock: Content = {
    margin: [0, 0, 0, 8],
    table: {
      widths: ['*', '*'],
      body: [
        [
          {
            text: [
              { text: 'Trabajador(a): ', bold: true },
              employeeName.toUpperCase(),
            ],
            fontSize: 10,
          },
          {
            text: [{ text: 'C.I.: ', bold: true }, `N° ${formattedCedulaDots}`],
            fontSize: 10,
          },
        ],
        [
          {
            text: [{ text: 'Cargo: ', bold: true }, cargoDisplay],
            fontSize: 10,
          },
          {
            text: [
              { text: 'Tipo de Personal: ', bold: true },
              String(employeeType).toUpperCase(),
            ],
            fontSize: 10,
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => '#cbd5e1',
      vLineColor: () => '#cbd5e1',
      paddingTop: () => 4,
      paddingBottom: () => 4,
      paddingLeft: () => 6,
      paddingRight: () => 6,
    },
  };

  const salarySection = salaryBreakdownSection(salaryBreakdown, {
    introText: 'Detalle de asignaciones y deducciones del período:',
    showFoodBenefit: true,
    showDeductions: true,
    compact: true,
  });

  const expeditionParagraph: Content = {
    text: `Comprobante emitido en la ciudad de ${city}, a los ${day} días del mes de ${month} de ${year}.`,
    style: 'body',
    margin: [0, 0, 0, 125],
  };

  const qrImageAbsolute: Content = qrDataUrl
    ? {
      image: qrDataUrl,
      fit: [106, 106],
      absolutePosition: { x: 250, y: 628 },
    }
    : '';

  return {
    info: {
      title: documentTitle,
      author: employerCompany,
      subject: `Recibo de Pago ${periodLabel} para ${employeeName} (${DateFormatter.formatCedulaHyphen(employeeCedula)})`,
      keywords: `${isReused ? 'reused' : 'issued'}|${targetDate.toISOString()}`,
    },
    pageSize: 'LETTER',
    pageMargins: [55, 104, 55, 58],
    styles,

    header: headerSection({
      showLogo: true,
      ShowDate: false,
      horizontalMargin: 48,
      institutional: headerData,
    }),

    content: [
      { text: 'RECIBO DE PAGO', style: 'header' },
      { text: `Período: ${periodLabel}`, style: 'subheader' },
      employeeInfoBlock,
      ...salarySection,
      expeditionParagraph,
      signaturesSection({
        employerName,
        employerPosition,
        secondarySignerName,
        secondarySignerPosition,
      }),
      qrImageAbsolute,
    ],

    footer: footerSection(institutionalFooter),
  };
};
