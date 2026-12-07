import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { EmployeeType } from '../empleados/entities/employee-period-assignment.entity';
import { AvecCatalog, AvecCatalogType } from './entities/avec-catalog.entity';

export interface AvecCatalogFilterOptions {
  catalogType?: AvecCatalogType;
  staffTypeScope?: EmployeeType;
  isVerified?: boolean;
  search?: string;
}

@Injectable()
export class AvecCatalogsRepository extends Repository<AvecCatalog> {
  constructor(private readonly dataSource: DataSource) {
    super(AvecCatalog, dataSource.createEntityManager());
  }

  async findAllFiltered(
    filters?: AvecCatalogFilterOptions,
  ): Promise<AvecCatalog[]> {
    const qb = this.createQueryBuilder('catalog')
      .orderBy('catalog.catalogType', 'ASC')
      .addOrderBy('catalog.isVerified', 'ASC')
      .addOrderBy('catalog.code', 'ASC');

    if (filters?.catalogType) {
      qb.andWhere('catalog.catalogType = :catalogType', {
        catalogType: filters.catalogType,
      });
    }

    if (filters?.staffTypeScope) {
      qb.andWhere(
        '(catalog.staffTypeScope = :staffTypeScope OR catalog.staffTypeScope IS NULL)',
        { staffTypeScope: filters.staffTypeScope },
      );
    }

    if (typeof filters?.isVerified === 'boolean') {
      qb.andWhere('catalog.isVerified = :isVerified', {
        isVerified: filters.isVerified,
      });
    }

    if (filters?.search?.trim()) {
      const term = `%${filters.search.trim()}%`;
      qb.andWhere(
        '(catalog.code ILIKE :term OR catalog.labelMale ILIKE :term OR catalog.labelFemale ILIKE :term)',
        { term },
      );
    }

    return qb.getMany();
  }

  findByCompositeKey(
    catalogType: AvecCatalogType,
    code: string,
    staffTypeScope?: EmployeeType | null,
  ): Promise<AvecCatalog | null> {
    const normalizedCode = code.trim().toUpperCase();
    const scopeKey = staffTypeScope ?? 'GLOBAL';
    return this.findOne({
      where: {
        catalogType,
        code: normalizedCode,
        scopeKey,
      },
    });
  }
}
