import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { PayrollImport } from '../entities/payroll-import.entity';

@Injectable()
export class PayrollImportRepository extends Repository<PayrollImport> {
  constructor(private readonly dataSource: DataSource) {
    super(PayrollImport, dataSource.createEntityManager());
  }

  async findRecentImports(limit = 20): Promise<PayrollImport[]> {
    return this.createQueryBuilder('pi')
      .leftJoinAndSelect('pi.academicPeriod', 'ap')
      .orderBy('pi.createdAt', 'DESC')
      .take(limit)
      .getMany();
  }
}
