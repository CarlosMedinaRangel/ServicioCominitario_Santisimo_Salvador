import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CANONICAL_INSTITUTION_SETTINGS } from '../data/institution-settings.canonical';
import {
  InstitutionSettings,
  SalarySourcePolicy,
} from '../entities/institution-settings.entity';
import { Employee } from '../../empleados/entities/employee.entity';
import { InstitutionSettingsRepository } from '../institution-settings.repository';
import { InstitutionSettingsService } from '../institution-settings.service';
import { createMockEmployee } from '../../../test/fixtures/employee.fixture';
import {
  createMockAdminUser,
  createMockUser,
  MockType,
} from '../../../test/fixtures/user.fixture';

function createSettingsEntity(
  overrides: Partial<InstitutionSettings> = {},
): InstitutionSettings {
  return {
    ...CANONICAL_INSTITUTION_SETTINGS,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('InstitutionSettingsService', () => {
  let service: InstitutionSettingsService;
  let mockRepo: MockType<InstitutionSettingsRepository>;
  let mockEmployeeRepo: MockType<Repository<Employee>>;

  beforeEach(async () => {
    mockRepo = {
      findPrimary: jest.fn(),
      create: jest.fn((data) => createSettingsEntity(data)),
      merge: jest.fn((entity, dto) => ({ ...entity, ...dto })),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };

    mockEmployeeRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        InstitutionSettingsService,
        { provide: InstitutionSettingsRepository, useValue: mockRepo },
        { provide: getRepositoryToken(Employee), useValue: mockEmployeeRepo },
      ],
    }).compile();

    service = moduleRef.get<InstitutionSettingsService>(
      InstitutionSettingsService,
    );
  });

  it('auto-seeds canonical settings and auto-links eligible Director & Rector when present', async () => {
    const directorEmp = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000006',
      position: 'Directora',
      user: createMockAdminUser({
        id: 'a0000000-0000-4000-8000-000000000006',
        fullName: 'Prof. Sussy Margarita Morales',
        cedula: 'V10234567',
        roles: ['admin', 'user'],
      }),
    });
    const rectorEmp = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000007',
      position: 'Rector Administrativo',
      user: createMockAdminUser({
        id: 'a0000000-0000-4000-8000-000000000007',
        fullName: 'Lcdo. Ronald Medina',
        cedula: 'V12345679',
        roles: ['admin', 'user'],
      }),
    });

    (mockRepo.findPrimary as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        createSettingsEntity({
          signer1EmployeeUserId: directorEmp.userId,
          signer1Prefix: 'Prof.',
          signer1: directorEmp,
          signer2EmployeeUserId: rectorEmp.userId,
          signer2Prefix: 'Lcdo.',
          signer2: rectorEmp,
        }),
      );
    (mockEmployeeRepo.find as jest.Mock).mockResolvedValue([
      directorEmp,
      rectorEmp,
    ]);

    const result = await service.getSettings();

    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        plantelCode: 'PD01022023',
        avecCode: '230032',
        rif: 'J-09004532-5',
        signer1EmployeeUserId: directorEmp.userId,
        signer2EmployeeUserId: rectorEmp.userId,
      }),
    );
    expect(mockRepo.save).toHaveBeenCalledTimes(1);
    expect(result.signer1?.fullName).toBe('Prof. Sussy Margarita Morales');
    expect(result.signer2?.position).toBe('Rector Administrativo');
  });

  it('returns existing projected settings without re-creating when singleton row exists', async () => {
    const existing = createSettingsEntity();
    (mockRepo.findPrimary as jest.Mock).mockResolvedValue(existing);

    const result = await service.getSettings();

    expect(mockRepo.save).not.toHaveBeenCalled();
    expect(result.plantelCode).toBe('PD01022023');
    expect(result.signer1).toBeNull();
  });

  it('updates policy, food benefit, and authorized linked signers', async () => {
    const adminEmp = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000006',
      position: 'Directora',
      user: createMockAdminUser({
        id: 'a0000000-0000-4000-8000-000000000006',
        fullName: 'Prof. Sussy Margarita Morales',
        cedula: 'V10234567',
        roles: ['admin', 'user'],
      }),
    });
    const existing = createSettingsEntity();
    (mockRepo.findPrimary as jest.Mock)
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce(
        createSettingsEntity({
          salarySourcePolicy: SalarySourcePolicy.SISTEMA,
          foodBenefitObrero: 1500,
          signer1EmployeeUserId: adminEmp.userId,
          signer1Prefix: 'MSc.',
          signer1: adminEmp,
          telefax: null,
        }),
      );
    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(adminEmp);

    const updated = await service.updateSettings({
      salarySourcePolicy: SalarySourcePolicy.SISTEMA,
      foodBenefitObrero: 1500,
      signer1EmployeeUserId: adminEmp.userId,
      signer1Prefix: 'MSc.',
      telefax: null,
    });

    expect(mockRepo.save).toHaveBeenCalledWith(
      expect.not.objectContaining({ signer1: expect.anything() }),
    );
    expect(updated.salarySourcePolicy).toBe(SalarySourcePolicy.SISTEMA);
    expect(updated.foodBenefitObrero).toBe(1500);
    expect(updated.signer1?.cedula).toBe('V-10234567');
    expect(updated.signer1Prefix).toBe('MSc.');
    expect(updated.telefax).toBeNull();
  });

  it('rejects assigning the same employee to both signer slots or a non-admin employee', async () => {
    const existing = createSettingsEntity();
    (mockRepo.findPrimary as jest.Mock).mockResolvedValue(existing);

    const sharedId = 'a0000000-0000-4000-8000-000000000006';
    await expect(
      service.updateSettings({
        signer1EmployeeUserId: sharedId,
        signer2EmployeeUserId: sharedId,
      }),
    ).rejects.toThrow(BadRequestException);

    const regularEmp = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000099',
      position: 'Docente',
      user: createMockUser({
        id: 'a0000000-0000-4000-8000-000000000099',
        roles: ['user'],
      }),
    });
    (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValueOnce(regularEmp);

    await expect(
      service.updateSettings({ signer1EmployeeUserId: regularEmp.userId }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('returns null gracefully from getSettingsOptional when repository throws', async () => {
    (mockRepo.findPrimary as jest.Mock).mockRejectedValue(
      new Error('DB offline'),
    );

    await expect(service.getSettingsOptional()).resolves.toBeNull();
  });

  it('filters signer candidates strictly via CASL without exposing roles or non-admin employees', async () => {
    const adminEmp = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000006',
      position: 'Directora',
      user: createMockAdminUser({
        id: 'a0000000-0000-4000-8000-000000000006',
        fullName: 'Prof. Sussy Margarita Morales',
        cedula: 'V10234567',
        roles: ['admin', 'user'],
      }),
    });
    const regularEmp = createMockEmployee({
      userId: 'a0000000-0000-4000-8000-000000000099',
      position: 'Docente',
      user: createMockUser({
        id: 'a0000000-0000-4000-8000-000000000099',
        fullName: 'Docente Regular',
        cedula: 'V20000001',
        roles: ['user'],
      }),
    });
    (mockEmployeeRepo.find as jest.Mock).mockResolvedValue([
      adminEmp,
      regularEmp,
    ]);

    const candidates = await service.getSignerCandidates();

    expect(candidates).toEqual([
      {
        userId: 'a0000000-0000-4000-8000-000000000006',
        fullName: 'Prof. Sussy Margarita Morales',
        cedula: 'V-10234567',
        position: 'Directora',
      },
    ]);
    expect(candidates[0]).not.toHaveProperty('roles');
  });
});
