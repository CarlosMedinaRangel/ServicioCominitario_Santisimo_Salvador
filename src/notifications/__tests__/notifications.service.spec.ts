import { Test } from '@nestjs/testing';
import { AvecCatalogsRepository } from '../../avec-catalogs/avec-catalogs.repository';
import { AvecCatalogType } from '../../avec-catalogs/entities/avec-catalog.entity';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';
import { InstitutionSettingsRepository } from '../../institution-settings/institution-settings.repository';
import { PayrollImportRepository } from '../../payroll/repositories/payroll-import.repository';
import { NotificationsService } from '../notifications.service';

describe('NotificationsService', () => {
  it('should aggregate unverified AVEC codes, payroll discrepancies, and missing institution settings', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsService,
        {
          provide: AvecCatalogsRepository,
          useValue: {
            findAllFiltered: jest.fn().mockResolvedValue([
              { id: 'c1', catalogType: AvecCatalogType.CARGO, code: 'PSI', isVerified: false },
              { id: 'c2', catalogType: AvecCatalogType.CARGO, code: 'CDEM', isVerified: false },
            ]),
          },
        },
        {
          provide: PayrollImportRepository,
          useValue: {
            findRecentImports: jest.fn().mockResolvedValue([
              {
                id: 'imp-1',
                periodYear: 2026,
                periodMonth: 11,
                staffType: EmployeeType.DOCENTE,
                filename: 'nomina-dd-centro-2026-11-23.xls',
                discrepancyWarningsCount: 11,
              },
            ]),
          },
        },
        {
          provide: InstitutionSettingsRepository,
          useValue: {
            findPrimary: jest.fn().mockResolvedValue({
              institutionName: 'U.E. Colegio Santísimo Salvador',
              plantelCode: 'PD01022023',
              avecCode: '230032',
              rif: 'J-09004532-5',
              signer1EmployeeUserId: null,
              signer2EmployeeUserId: 'user-2',
              foodBenefitDocente: 1000,
            }),
          },
        },
      ],
    }).compile();

    const service = moduleRef.get(NotificationsService);
    const result = await service.getAdminAlerts();

    expect(result.totalAlerts).toBe(3);
    expect(result.totalPendingItems).toBe(14);
    expect(result.alerts.map((a) => a.type)).toEqual([
      'UNVERIFIED_AVEC_CODES',
      'PAYROLL_DISCREPANCIES',
      'INSTITUTION_SETTINGS_INCOMPLETE',
    ]);
    expect(result.alerts[0].actionPath).toBe('/administracion?tab=catalogos');
    expect(result.alerts[2].actionPath).toBe('/administracion?tab=institucion');
  });

  it('should return empty alerts when everything is verified and configured', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsService,
        {
          provide: AvecCatalogsRepository,
          useValue: { findAllFiltered: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: PayrollImportRepository,
          useValue: { findRecentImports: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: InstitutionSettingsRepository,
          useValue: {
            findPrimary: jest.fn().mockResolvedValue({
              institutionName: 'U.E. Colegio Santísimo Salvador',
              plantelCode: 'PD01022023',
              avecCode: '230032',
              rif: 'J-09004532-5',
              signer1EmployeeUserId: 'user-1',
              signer2EmployeeUserId: 'user-2',
              foodBenefitDocente: 1000,
            }),
          },
        },
      ],
    }).compile();

    const service = moduleRef.get(NotificationsService);
    const result = await service.getAdminAlerts();

    expect(result.totalAlerts).toBe(0);
    expect(result.totalPendingItems).toBe(0);
    expect(result.alerts).toEqual([]);
  });
});
