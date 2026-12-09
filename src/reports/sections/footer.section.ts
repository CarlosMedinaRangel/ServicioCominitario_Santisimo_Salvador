import { Content } from 'src/interfaces/pdfmake.interface';

export interface InstitutionalFooterData {
  address: string;
  phone: string;
  telefax?: string | null;
  email: string;
  city: string;
}

export const footerSection = (
  institutionalFooter?: InstitutionalFooterData,
): Content => {
  if (!institutionalFooter) return '';

  return {
    margin: [50, 8, 50, 0],
    alignment: 'center',
    stack: [
      {
        text: institutionalFooter.address.toUpperCase(),
        fontSize: 7.5,
        color: '#334155',
      },
      {
        text: [
          `TELÉFONO: ${institutionalFooter.phone}`,
          institutionalFooter.telefax
            ? ` - TELEFAX ${institutionalFooter.telefax}`
            : '',
          ` – E-MAIL ${institutionalFooter.email}`,
        ].join(''),
        fontSize: 7.5,
        color: '#334155',
        margin: [0, 2, 0, 0],
      },
    ],
  };
};
