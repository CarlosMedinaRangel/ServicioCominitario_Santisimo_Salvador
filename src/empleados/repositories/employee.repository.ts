import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Employee } from '../entities/employee.entity';

/**
 * Custom TypeORM repository for Employee domain queries (D-29).
 */
@Injectable()
export class EmployeeRepository extends Repository<Employee> {
  constructor(private readonly dataSource: DataSource) {
    super(Employee, dataSource.createEntityManager());
  }

  /**
   * Loads an employee with user profile, period assignments, schedules, and groups.
   */
  findOneWithPeriodContext(userId: string): Promise<Employee | null> {
    return this.findOne({
      where: { userId },
      relations: {
        user: true,
        periodAssignments: { academicPeriod: true },
        schedules: true,
        groups: true,
        activities: true,
      },
    });
  }
}
