import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { InstitutionSettings } from './entities/institution-settings.entity';

const SIGNER_RELATION_SELECT = {
  userId: true,
  user: {
    id: true,
    fullName: true,
    cedula: true,
    isActive: true,
  },
  periodAssignments: {
    id: true,
    academicPeriodId: true,
    position: true,
    createdAt: true,
    academicPeriod: {
      id: true,
      startDate: true,
      isActive: true,
    },
  },
} as const;

@Injectable()
export class InstitutionSettingsRepository extends Repository<InstitutionSettings> {
  constructor(dataSource: DataSource) {
    super(InstitutionSettings, dataSource.createEntityManager());
  }

  async findPrimary(): Promise<InstitutionSettings | null> {
    return this.findOne({
      select: {
        id: true,
        institutionName: true,
        agreementText: true,
        plantelCode: true,
        avecCode: true,
        rif: true,
        address: true,
        phone: true,
        telefax: true,
        email: true,
        city: true,
        salarySourcePolicy: true,
        foodBenefitDocente: true,
        foodBenefitAdministrativo: true,
        foodBenefitObrero: true,
        signer1EmployeeUserId: true,
        signer1Prefix: true,
        signer2EmployeeUserId: true,
        signer2Prefix: true,
        createdAt: true,
        updatedAt: true,
        signer1: SIGNER_RELATION_SELECT,
        signer2: SIGNER_RELATION_SELECT,
      },
      where: { singletonKey: 'PRIMARY' },
      relations: {
        signer1: { user: true, periodAssignments: { academicPeriod: true } },
        signer2: { user: true, periodAssignments: { academicPeriod: true } },
      },
    });
  }
}
