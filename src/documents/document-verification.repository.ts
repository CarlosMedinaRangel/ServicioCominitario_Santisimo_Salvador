import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import {
  DocumentStatus,
  DocumentType,
  DocumentVerification,
} from './entities/document-verification.entity';

/**
 * Custom TypeORM repository for DocumentVerification queries (D-29).
 */
@Injectable()
export class DocumentVerificationRepository extends Repository<DocumentVerification> {
  constructor(private readonly dataSource: DataSource) {
    super(DocumentVerification, dataSource.createEntityManager());
  }

  /**
   * Finds the newest valid document for a recipient and optional period key
   * (month YYYY-MM, school year label, or academicPeriodId UUID).
   */
  async findValidByRecipientAndPeriod(
    recipientId: string,
    documentType: DocumentType,
    period?: string | null,
  ): Promise<DocumentVerification | null> {
    const records = await this.find({
      select: {
        id: true,
        documentType: true,
        recipientType: true,
        recipientId: true,
        recipientIdentifier: true,
        recipientName: true,
        issuedByUserId: true,
        issuedByName: true,
        status: true,
        metadata: true,
        verificationCode: true,
        issuedAt: true,
        updatedAt: true,
      },
      where: {
        recipientId,
        documentType,
        status: DocumentStatus.VALID,
      },
      order: { issuedAt: 'DESC' },
    });

    if (records.length === 0) return null;
    if (!period) return records[0];

    return (
      records.find(
        (r) =>
          r.metadata?.mes === period ||
          r.metadata?.anoEscolar === period ||
          r.metadata?.academicPeriodId === period ||
          r.metadata?.period === period,
      ) ?? null
    );
  }
}
