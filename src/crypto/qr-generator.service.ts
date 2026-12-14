import { Injectable } from '@nestjs/common';
import * as QRCode from 'qrcode';

@Injectable()
export class QrGeneratorService {
  /**
   * Generates a base64 Data URL PNG image for the given text/token.
   * Direct drop-in for PDFMake `{ image: dataUrl }`.
   */
  async generateDataUrl(
    text: string,
    options?: QRCode.QRCodeToDataURLOptions,
  ): Promise<string> {
    return QRCode.toDataURL(text, {
      errorCorrectionLevel: 'L',
      margin: 4,
      width: 520,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      ...options,
    });
  }

  /**
   * Generates a PNG Buffer of the QR code.
   */
  async generateBuffer(
    text: string,
    options?: QRCode.QRCodeToBufferOptions,
  ): Promise<Buffer> {
    return QRCode.toBuffer(text, {
      errorCorrectionLevel: 'L',
      margin: 3,
      width: 320,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      ...options,
    });
  }
}
