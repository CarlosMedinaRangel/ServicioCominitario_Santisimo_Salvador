import { Injectable } from '@nestjs/common';
import {
  PayrollImportResponseDto,
  PayrollSnapshotResponseDto,
} from './dto/payroll-response.dto';
import {
  toSafePayrollImport,
  toSafePayrollSnapshot,
} from './mappers/payroll-response.mapper';
import { PayrollImportRepository } from './repositories/payroll-import.repository';
import { PayrollSnapshotRepository } from './repositories/payroll-snapshot.repository';

@Injectable()
export class PayrollService {
  constructor(
    private readonly payrollImportRepository: PayrollImportRepository,
    private readonly payrollSnapshotRepository: PayrollSnapshotRepository,
  ) {}

  async findRecentImports(limit = 20): Promise<PayrollImportResponseDto[]> {
    const rows = await this.payrollImportRepository.findRecentImports(limit);
    return rows.map(toSafePayrollImport);
  }

  async findSnapshotsByEmployee(
    employeeId: string,
    limit = 24,
  ): Promise<PayrollSnapshotResponseDto[]> {
    const rows =
      await this.payrollSnapshotRepository.findWithFinancialsByEmployee(
        employeeId,
        limit,
      );
    return rows.map(toSafePayrollSnapshot);
  }
}
