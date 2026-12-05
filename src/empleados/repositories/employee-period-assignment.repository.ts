import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { EmployeePeriodAssignment } from '../entities/employee-period-assignment.entity';

/**
 * Custom TypeORM repository for period-scoped Employee assignments (D-29).
 */
@Injectable()
export class EmployeePeriodAssignmentRepository extends Repository<EmployeePeriodAssignment> {
  constructor(private readonly dataSource: DataSource) {
    super(EmployeePeriodAssignment, dataSource.createEntityManager());
  }

  /**
   * Resolves the assignment for an employee in a specific period or the active period.
   */
  async findForEmployee(
    employeeId: string,
    academicPeriodId?: string,
  ): Promise<EmployeePeriodAssignment | null> {
    if (academicPeriodId) {
      return this.findOne({
        where: { employeeId, academicPeriodId },
        relations: { academicPeriod: true },
      });
    }

    const active = await this.findOne({
      where: { employeeId, academicPeriod: { isActive: true } },
      relations: { academicPeriod: true },
    });
    if (active) return active;

    return this.findOne({
      where: { employeeId },
      relations: { academicPeriod: true },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Lists full historical period assignments for an employee ordered newest first.
   */
  findHistoryForEmployee(
    employeeId: string,
  ): Promise<EmployeePeriodAssignment[]> {
    return this.find({
      where: { employeeId },
      relations: { academicPeriod: true },
      order: { createdAt: 'DESC' },
    });
  }
}
