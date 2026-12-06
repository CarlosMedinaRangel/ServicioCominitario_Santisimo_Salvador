import type { StyleDictionary } from 'pdfmake/build/pdfmake';
import type { TDocumentDefinitions } from 'src/interfaces/pdfmake.interface';
import { headerSection } from './sections/header.section';
import { DateFormatter } from 'src/helpers/date-formatter';
import { User } from 'src/auth/entities/auth.entity';
import { Employee } from 'src/empleados/entities/employee.entity';
import { EmployeePeriodAssignment } from 'src/empleados/entities/employee-period-assignment.entity';
import { DocumentVerification } from 'src/documents/entities/document-verification.entity';

const styles: StyleDictionary = {
  header: {
    fontSize: 18,
    bold: true,
    alignment: 'center',
    margin: [0, 15, 0, 6],
    color: '#0f172a',
  },
  subheader: {
    fontSize: 11,
    alignment: 'center',
    margin: [0, 0, 0, 22],
    color: '#475569',
  },
  body: {
    alignment: 'justify',
    lineHeight: 1.5,
    fontSize: 11,
    color: '#1e293b',
  },
  tableHeader: {
    fontSize: 9,
    bold: true,
    fillColor: '#f1f5f9',
    margin: [0, 4, 0, 4],
    color: '#1e293b',
  },
  tableCell: {
    fontSize: 8,
    margin: [0, 3, 0, 3],
  },
  signature: {
    fontSize: 11,
    bold: true,
    color: '#0f172a',
  },
};

interface ActivityData {
  tipo: string;
  descripcion: string;
  detalle: string;
  timestamp: Date;
}

interface MonthlyReportProps {
  employerName: string;
  employerPosition: string;
  secondarySignerName?: string;
  secondarySignerPosition?: string;
  employeeName: User['fullName'];
  employeeCedula: NonNullable<User['cedula']>;
  employeePosition: EmployeePeriodAssignment['position'];
  employeeStartDate: Employee['start_date'];
  employeeHours?: number | null;
  employeeWorkSchedule?: string | null;
  employerCompany: string;
  month: string;
  issueDate?: Date | string;
  activities: ActivityData[];
  qrDataUrl?: string;
  verificationId?: DocumentVerification['id'];
}

const monthsMap: Record<string, string> = {
  '01': 'enero',
  '02': 'febrero',
  '03': 'marzo',
  '04': 'abril',
  '05': 'mayo',
  '06': 'junio',
  '07': 'julio',
  '08': 'agosto',
  '09': 'septiembre',
  '10': 'octubre',
  '11': 'noviembre',
  '12': 'diciembre',
};

function formatMonth(monthStr: string): string {
  const [mes, year] = monthStr.split('-');
  return `${monthsMap[mes] || mes} de ${year}`;
}

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const constanciaMensualReport = (
  props: MonthlyReportProps,
): TDocumentDefinitions => {
  const {
    employeeName,
    employeeCedula,
    employeePosition,
    employeeHours,
    employeeStartDate,
    employeeWorkSchedule,
    employerCompany,
    employerName,
    employerPosition,
    secondarySignerName,
    secondarySignerPosition,
    month,
    issueDate,
    activities,
    qrDataUrl,
    verificationId,
  } = props;

  const targetDate = issueDate ? new Date(issueDate) : new Date();
  const formattedIssueDate = DateFormatter.getDDMMMMYYYY(targetDate);

  const activityRows = activities.map((a) => [
    { text: formatDate(a.timestamp), style: 'tableCell' },
    { text: a.tipo, style: 'tableCell' },
    { text: a.descripcion, style: 'tableCell' },
    { text: a.detalle || '-', style: 'tableCell' },
  ]);

  const formattedCedula = DateFormatter.formatCedulaHyphen(employeeCedula);
  const documentTitle = `Constancia de Trabajo Mensual (${formattedIssueDate}) - ${employeeName} ${formattedCedula}`.trim();

  const docDefinition: TDocumentDefinitions = {
    info: {
      title: documentTitle,
      author: employerCompany,
      subject: `Constancia de Trabajo Mensual para ${employeeName} (${formattedCedula})`,
    },
    pageSize: 'LETTER',
    pageMargins: [50, 45, 50, 45],
    styles,
    header: headerSection({
      showLogo: true,
      ShowDate: true,
      date: targetDate,
      city: 'San Cristóbal',
      horizontalMargin: 50,
    }),
    content: [
      { text: 'CONSTANCIA DE TRABAJO MENSUAL', style: 'header' },
      {
        text: `Correspondiente al mes de ${formatMonth(month)}`,
        style: 'subheader',
      },
      {
        text: secondarySignerName && secondarySignerPosition
          ? [
              'Quienes suscriben, ',
              { text: employerName, bold: true },
              ` (${employerPosition}) y `,
              { text: secondarySignerName, bold: true },
              ` (${secondarySignerPosition}) de ${employerCompany}, por medio de la presente certifican que `,
              { text: employeeName, bold: true },
              ', titular de la cédula de identidad Nº ',
              { text: employeeCedula, bold: true },
              ', labora en nuestra institución desde el ',
              { text: DateFormatter.getDDMMMMYYYY(new Date(employeeStartDate)), bold: true },
              ', desempeñando el cargo de ',
              { text: employeePosition, bold: true },
              '.',
            ]
          : [
              'Yo, ',
              { text: employerName, bold: true },
              `, en mi calidad de ${employerPosition} de ${employerCompany}, por medio de la presente certifico que `,
              { text: employeeName, bold: true },
              ', titular de la cédula de identidad Nº ',
              { text: employeeCedula, bold: true },
              ', labora en nuestra institución desde el ',
              { text: DateFormatter.getDDMMMMYYYY(new Date(employeeStartDate)), bold: true },
              ', desempeñando el cargo de ',
              { text: employeePosition, bold: true },
              '.',
            ],
        style: 'body',
        margin: [0, 0, 0, 20],
      },
      {
        text: (() => {
          const hasHours =
            employeeHours !== null &&
            employeeHours !== undefined &&
            Number(employeeHours) > 0;
          const hasSchedule =
            typeof employeeWorkSchedule === 'string' &&
            employeeWorkSchedule.trim().length > 0;
          if (hasHours && hasSchedule) {
            return `La jornada laboral del Sr./Sra. ${employeeName} es de ${employeeHours} horas semanales, con un horario de ${employeeWorkSchedule}, cumpliendo a cabalidad con las políticas y procedimientos establecidos por la institución.`;
          }
          if (hasHours) {
            return `La jornada laboral del Sr./Sra. ${employeeName} es de ${employeeHours} horas semanales, cumpliendo a cabalidad con las políticas y procedimientos establecidos por la institución.`;
          }
          if (hasSchedule) {
            return `La jornada laboral del Sr./Sra. ${employeeName} se cumple en un horario de ${employeeWorkSchedule}, cumpliendo a cabalidad con las políticas y procedimientos establecidos por la institución.`;
          }
          return `El/La Sr./Sra. ${employeeName} cumple a cabalidad con su jornada laboral y las políticas y procedimientos establecidos por la institución.`;
        })(),
        style: 'body',
        margin: [0, 0, 0, 20],
      },
      /* =========================================================================
       * AI_PRESERVE_FEATURE: Monthly Activities Breakdown Table
       * DO NOT DELETE OR STRIP THIS COMMENT BLOCK.
       * 
       * Kept in reserve while historical monthly activity recording is being fully fledged out.
       * When ready to display detailed monthly activity logs on the printed letter, uncomment this block:
       *
      activities.length > 0
        ? {
            table: {
              headerRows: 1,
              widths: ['15%', '20%', '35%', '30%'],
              body: [
                [
                  { text: 'Fecha', style: 'tableHeader' },
                  { text: 'Tipo', style: 'tableHeader' },
                  { text: 'Descripción', style: 'tableHeader' },
                  { text: 'Detalle', style: 'tableHeader' },
                ],
                ...activityRows,
              ],
            },
            layout: 'lightHorizontalLines',
            margin: [0, 5, 0, 15],
          }
        : {
            text: 'No se registraron actividades especiales para este periodo.',
            italics: true,
            margin: [0, 5, 0, 15],
          },
       * ========================================================================= */
      {
        text: 'Esta constancia se expide a solicitud de la parte interesada para los fines que considere convenientes.',
        style: 'body',
        margin: [0, 0, 0, 10],
      },
      {
        text: 'Atentamente,',
        style: 'signature',
        margin: [0, 4, 0, 145],
      },
      secondarySignerName && secondarySignerPosition
        ? {
            columns: [
              {
                width: '45%',
                stack: [
                  {
                    canvas: [
                      { type: 'line', x1: 0, y1: 0, x2: 195, y2: 0, lineWidth: 0.8, lineColor: '#334155' },
                    ],
                    margin: [0, 0, 0, 5],
                  },
                  { text: employerName, style: 'signature', fontSize: 10 },
                  { text: employerPosition, fontSize: 9, italics: true, color: '#334155' },
                  { text: employerCompany, fontSize: 8, color: '#475569' },
                ],
              },
              { width: '10%', text: '' },
              {
                width: '45%',
                stack: [
                  {
                    canvas: [
                      { type: 'line', x1: 0, y1: 0, x2: 195, y2: 0, lineWidth: 0.8, lineColor: '#334155' },
                    ],
                    margin: [0, 0, 0, 5],
                  },
                  { text: secondarySignerName, style: 'signature', fontSize: 10 },
                  { text: secondarySignerPosition, fontSize: 9, italics: true, color: '#334155' },
                  { text: employerCompany, fontSize: 8, color: '#475569' },
                ],
              },
            ],
            margin: [0, 0, 0, 18],
          }
        : {
            stack: [
              {
                canvas: [
                  { type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 0.8, lineColor: '#334155' },
                ],
                margin: [0, 0, 0, 5],
              },
              { text: employerName, style: 'signature' },
              { text: employerPosition, fontSize: 10, italics: true, color: '#334155' },
              { text: employerCompany, fontSize: 10, color: '#334155' },
            ],
            margin: [0, 0, 0, 18],
          },
      qrDataUrl
        ? {
            alignment: 'center',
            margin: [0, 6, 0, 0],
            stack: [
              {
                image: qrDataUrl,
                width: 138,
                height: 138,
                alignment: 'center',
              },
              {
                text: 'SELLO DIGITAL OFICIAL',
                fontSize: 8,
                bold: true,
                alignment: 'center',
                margin: [0, 5, 0, 2],
                color: '#1e293b',
              },
              {
                text: 'Escanear para verificar autenticidad',
                fontSize: 7,
                italics: true,
                alignment: 'center',
                color: '#475569',
              },
            ],
          }
        : {
            text: `Emitido el ${formattedIssueDate}`,
            fontSize: 9,
            color: '#64748b',
            alignment: 'center',
          },
    ],
  };

  return docDefinition;
};
