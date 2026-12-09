import type { StyleDictionary } from 'pdfmake/build/pdfmake';
import { Content, TDocumentDefinitions } from 'src/interfaces/pdfmake.interface';
import { headerSection, InstitutionalHeaderData } from './sections/header.section';
import { footerSection, InstitutionalFooterData } from './sections/footer.section';
import { signaturesSection } from './sections/signatures.section';
import {
  salaryBreakdownSection,
  SalaryBreakdownData,
  SalaryLineItem,
} from './sections/salary-breakdown.section';
import { DateFormatter } from 'src/helpers/date-formatter';
import { User } from 'src/auth/entities/auth.entity';
import { Employee } from 'src/empleados/entities/employee.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from 'src/empleados/entities/employee-period-assignment.entity';
import { DocumentVerification } from 'src/documents/entities/document-verification.entity';

export type ConstanciaSalaryLine = SalaryLineItem;
export type ConstanciaSalaryBreakdown = SalaryBreakdownData;
export type { InstitutionalFooterData };

const styles: StyleDictionary = {
  header: {
    fontSize: 13,
    bold: true,
    alignment: 'center',
    margin: [0, 8, 0, 22],
    color: '#0f172a',
  },
  body: {
    alignment: 'justify',
    lineHeight: 1.45,
    fontSize: 11,
    color: '#0f172a',
  },
  signature: {
    fontSize: 10.5,
    bold: true,
    italics: true,
    color: '#0f172a',
  },
};

interface ReportProps {
  employerName: string;
  employerPosition: string;
  employerCedula?: string | null;
  secondarySignerName?: string;
  secondarySignerPosition?: string;
  secondarySignerCedula?: string | null;
  employeeName: User['fullName'];
  employeeCedula: NonNullable<User['cedula']>;
  employeePosition: EmployeePeriodAssignment['position'];
  employeeType?: EmployeeType | string;
  employeeStartDate: Employee['start_date'];
  employeeHours?: number | null;
  employeeWorkSchedule?: string | null;
  employerCompany: string;
  institutionalHeader?: InstitutionalHeaderData;
  institutionalFooter?: InstitutionalFooterData;
  salaryBreakdown?: ConstanciaSalaryBreakdown | null;
  issueDate?: Date | string;
  isReused?: boolean;
  qrDataUrl?: string;
  verificationId?: DocumentVerification['id'];
}

export const employementLetterReportByID = (
  Props: ReportProps,
): TDocumentDefinitions => {
  const {
    employeeName,
    employeeCedula,
    employeePosition,
    employeeType = EmployeeType.DOCENTE,
    employeeStartDate,
    employerCompany,
    employerName,
    employerPosition,
    employerCedula,
    secondarySignerName,
    secondarySignerPosition,
    secondarySignerCedula,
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
  const formattedStartDate = DateFormatter.getDDMMYYYY(employeeStartDate);
  const { day, month, year } = DateFormatter.getVenezuelanDayMonthYear(targetDate);
  const city = institutionalFooter?.city || 'San Cristóbal';

  const documentTitle =
    `Constancia de Trabajo (${formattedIssueDate}) - ${employeeName} ${DateFormatter.formatCedulaHyphen(employeeCedula)}`.trim();

  const headerData: InstitutionalHeaderData = institutionalHeader ?? {
    institutionName: employerCompany,
    agreementText: 'CONVENIO MPPE – AVEC',
    plantelCode: 'PD01022023',
    avecCode: '230032',
    rif: 'J-09004532-5',
  };

  const signer1CedulaText = employerCedula
    ? `, C.I. ${DateFormatter.formatCedulaDots(employerCedula)}`
    : '';
  const signer2CedulaText = secondarySignerCedula
    ? `, C.I. ${DateFormatter.formatCedulaDots(secondarySignerCedula)}`
    : '';

  const isObrero = String(employeeType).toUpperCase() === EmployeeType.OBRERO;
  const rolePhrase: Content[] = isObrero
    ? [' y se desempeña actualmente ', { text: 'como Personal Obrero.', bold: true }]
    : [
        ' y se desempeña actualmente en el cargo de ',
        { text: `${employeePosition.toUpperCase()}.`, bold: true },
      ];

  const introParagraph: Content = {
    text:
      secondarySignerName && secondarySignerPosition
        ? [
            `Quien suscribe, Director(a) de la ${headerData.institutionName}, ${headerData.agreementText}, ${employerName}${signer1CedulaText} y ${secondarySignerPosition} ${secondarySignerName}${signer2CedulaText} por medio de la presente hacen constar que el(la) ciudadano(a): `,
            { text: employeeName.toUpperCase(), bold: true },
            ', titular de la cédula de identidad ',
            { text: `N° ${formattedCedulaDots}`, bold: true },
            ', presta sus servicios en esta institución desde el ',
            { text: formattedStartDate, bold: true },
            ...rolePhrase,
          ]
        : [
            `Quien suscribe, ${employerPosition} de la ${headerData.institutionName}, ${headerData.agreementText}, ${employerName}${signer1CedulaText}, por medio de la presente hace constar que el(la) ciudadano(a): `,
            { text: employeeName.toUpperCase(), bold: true },
            ', titular de la cédula de identidad ',
            { text: `N° ${formattedCedulaDots}`, bold: true },
            ', presta sus servicios en esta institución desde el ',
            { text: formattedStartDate, bold: true },
            ...rolePhrase,
          ],
    style: 'body',
    margin: [0, 0, 0, 8],
  };

  const salarySection: Content[] = salaryBreakdown
    ? salaryBreakdownSection(salaryBreakdown, {
        showFoodBenefit: true,
        showDeductions: false,
      })
    : [];

  const expeditionParagraph: Content = {
    text: `Constancia que se expide a petición de la parte interesada en la ciudad de ${city}, a los ${day} días del mes de ${month} de ${year}.`,
    style: 'body',
    margin: [0, 0, 0, 84],
  };

  const qrImageAbsolute: Content = qrDataUrl
    ? {
        image: qrDataUrl,
        fit: [86, 86],
        absolutePosition: { x: 263, y: 636 },
      }
    : '';

  return {
    info: {
      title: documentTitle,
      author: employerCompany,
      subject: `Constancia de Trabajo para ${employeeName} (${DateFormatter.formatCedulaHyphen(employeeCedula)})`,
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
      { text: 'CONSTANCIA DE TRABAJO', style: 'header' },
      introParagraph,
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
