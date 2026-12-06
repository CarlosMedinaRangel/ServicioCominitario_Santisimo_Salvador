import type { StyleDictionary } from 'pdfmake/build/pdfmake';

import { TDocumentDefinitions } from 'src/interfaces/pdfmake.interface';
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
    margin: [0, 15, 0, 25],
    color: '#0f172a',
  },
  body: {
    alignment: 'justify',
    lineHeight: 1.5,
    fontSize: 11,
    color: '#1e293b',
  },
  signature: {
    fontSize: 11,
    bold: true,
    color: '#0f172a',
  },
};

interface ReportProps {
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
    employeeHours,
    employeeStartDate,
    employeeWorkSchedule,
    employerCompany,
    employerName,
    employerPosition,
    secondarySignerName,
    secondarySignerPosition,
    issueDate,
    isReused = false,
    qrDataUrl,
    verificationId,
  } = Props;

  const targetDate = issueDate ? new Date(issueDate) : new Date();
  const formattedIssueDate = DateFormatter.getDDMMMMYYYY(targetDate);
  const formattedCedula = DateFormatter.formatCedulaHyphen(employeeCedula);
  const documentTitle = `Constancia de Trabajo (${formattedIssueDate}) - ${employeeName} ${formattedCedula}`.trim();

  const docDefinition: TDocumentDefinitions = {
    info: {
      title: documentTitle,
      author: employerCompany,
      subject: `Constancia de Trabajo para ${employeeName} (${formattedCedula})`,
      keywords: `${isReused ? 'reused' : 'issued'}|${targetDate.toISOString()}`,
    },
    pageSize: 'LETTER',
    pageMargins: [50, 45, 50, 45],
    styles: styles,

    header: headerSection({
      showLogo: true,
      ShowDate: true,
      date: targetDate,
      city: 'San Cristóbal',
    }),

    content: [
      {
        text: 'CONSTANCIA DE TRABAJO',
        style: 'header',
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
              { text: DateFormatter.getDateOnlyDDMMMMYYYY(employeeStartDate), bold: true },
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
              { text: DateFormatter.getDateOnlyDDMMMMYYYY(employeeStartDate), bold: true },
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
      {
        text: `Esta constancia se expide a solicitud de la parte interesada para los fines que considere convenientes.`,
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
