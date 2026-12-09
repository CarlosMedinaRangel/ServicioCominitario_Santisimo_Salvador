import { DateFormatter } from 'src/helpers/date-formatter';
import { Content } from 'src/interfaces/pdfmake.interface';

export interface InstitutionalHeaderData {
  institutionName: string;
  agreementText: string;
  plantelCode: string;
  avecCode: string;
  rif: string;
}

interface HeaderOptions {
  title?: string;
  subtitle?: string;
  showLogo?: boolean;
  ShowDate?: boolean;
  date?: Date | string;
  city?: string;
  horizontalMargin?: number;
  institutional?: InstitutionalHeaderData;
}

const leftLogo: Content = {
  image: 'src/assets/LogoSantisimoSalvador.png',
  width: 68,
  height: 68,
  alignment: 'left',
};

const rightLogo: Content = {
  image: 'src/assets/LogoAVEC.jpg',
  width: 78,
  alignment: 'right',
  margin: [0, 8, 0, 0],
};

export const headerSection = (options: HeaderOptions): Content => {
  const {
    ShowDate = true,
    showLogo = true,
    date,
    city,
    horizontalMargin = 50,
    institutional,
  } = options;

  if (institutional) {
    return {
      margin: [horizontalMargin, 22, horizontalMargin, 0],
      columns: [
        { width: 72, stack: [showLogo ? leftLogo : ''] },
        {
          width: '*',
          alignment: 'center',
          margin: [6, 4, 6, 0],
          stack: [
            {
              text: institutional.institutionName.toUpperCase(),
              fontSize: 10,
              color: '#0f172a',
            },
            {
              text: institutional.agreementText.toUpperCase(),
              fontSize: 9.5,
              color: '#0f172a',
            },
            {
              text: `CÓDIGO DE PLANTEL ${institutional.plantelCode}`,
              fontSize: 9.5,
              color: '#0f172a',
            },
            {
              text: `CÓDIGO AVEC ${institutional.avecCode}`,
              fontSize: 9.5,
              color: '#0f172a',
            },
            {
              text: `RIF. ${institutional.rif}`,
              fontSize: 9.5,
              color: '#0f172a',
            },
          ],
        },
        { width: 82, stack: [showLogo ? rightLogo : ''] },
      ],
    };
  }

  const targetDate = date ? new Date(date) : new Date();
  const dateString = DateFormatter.getDDMMMMYYYY(targetDate);

  const headerLogo: Content = showLogo
    ? {
        image: 'src/assets/LogoSantisimoSalvador.png',
        width: 85,
        height: 85,
        alignment: 'left',
        margin: [0, 0, 0, 10],
      }
    : '';
  const headerDate: Content = ShowDate
    ? {
        text: city ? `${city}, ${dateString}` : dateString,
        alignment: 'right',
        fontSize: 10,
        color: '#334155',
        margin: [0, 18, 0, 0],
      }
    : '';
  return {
    columns: [headerLogo, headerDate],
    margin: [0, 0, horizontalMargin, 0],
  };
};
