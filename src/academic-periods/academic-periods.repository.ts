import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { AcademicPeriod } from './entities/academic-period.entity';

/**
 * Custom TypeORM repository for AcademicPeriod domain queries (D-29).
 */
@Injectable()
export class AcademicPeriodsRepository extends Repository<AcademicPeriod> {
  constructor(private readonly dataSource: DataSource) {
    super(AcademicPeriod, dataSource.createEntityManager());
  }

  /**
   * Returns the currently active school year or null when none is marked active.
   */
  findActive(): Promise<AcademicPeriod | null> {
    return this.findOne({
      where: { isActive: true },
      order: { startDate: 'DESC' },
    });
  }

  /**
   * Lists all academic periods ordered from newest to oldest startDate.
   */
  findAllOrdered(): Promise<AcademicPeriod[]> {
    return this.find({
      order: { startDate: 'DESC', createdAt: 'DESC' },
    });
  }
}
