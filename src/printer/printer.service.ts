import { Injectable } from '@nestjs/common';
import * as path from 'path';
import pdfmake from 'pdfmake';
import type { TDocumentDefinitions, BufferOptions } from 'pdfmake/build/pdfmake';
import * as PDFKit from 'pdfkit';

const fonts = {
  Roboto: {
    normal: 'fonts/GoogleSans-Regular.ttf',
    bold: 'fonts/GoogleSans-Bold.ttf',
    italics: 'fonts/GoogleSans-Italic.ttf',
    bolditalics: 'fonts/GoogleSans-BoldItalic.ttf',
  },
};

const ALLOWED_LOCAL_DIRS = [
  path.resolve(process.cwd(), 'fonts'),
  path.resolve(process.cwd(), 'src', 'assets'),
];

@Injectable()
export class PrinterService {
  constructor() {
    pdfmake.setFonts(fonts);
    pdfmake.setUrlAccessPolicy(() => false);
    pdfmake.setLocalAccessPolicy((filePath: string) => {
      const resolved = path.resolve(filePath);
      return ALLOWED_LOCAL_DIRS.some((dir) => resolved.startsWith(dir));
    });
  }

  async createPdf(
    docDefinition: TDocumentDefinitions,
    options: BufferOptions = {},
  ): Promise<PDFKit.PDFDocument> {
    return pdfmake
      .createPdf(docDefinition, options)
      .getStream() as Promise<PDFKit.PDFDocument>;
  }
}
