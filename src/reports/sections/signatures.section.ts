import { Content } from 'src/interfaces/pdfmake.interface';

export interface SignaturesSectionOptions {
  employerName: string;
  employerPosition: string;
  secondarySignerName?: string;
  secondarySignerPosition?: string;
}

export const signaturesSection = (
  options: SignaturesSectionOptions,
): Content => {
  const {
    employerName,
    employerPosition,
    secondarySignerName,
    secondarySignerPosition,
  } = options;

  if (secondarySignerName && secondarySignerPosition) {
    return {
      margin: [0, 10, 0, 0],
      columns: [
        {
          width: '*',
          alignment: 'center',
          stack: [
            { text: employerName, style: 'signature' },
            { text: employerPosition, style: 'signature' },
          ],
        },
        {
          width: '*',
          alignment: 'center',
          stack: [
            { text: secondarySignerName, style: 'signature' },
            { text: secondarySignerPosition, style: 'signature' },
          ],
        },
      ],
    };
  }

  return {
    margin: [0, 10, 0, 0],
    alignment: 'center',
    stack: [
      { text: employerName, style: 'signature' },
      { text: employerPosition, style: 'signature' },
    ],
  };
};
