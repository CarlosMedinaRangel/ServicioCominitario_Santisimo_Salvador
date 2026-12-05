import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AcademicPeriodsService } from '../academic-periods.service';
import { AcademicPeriodsRepository } from '../academic-periods.repository';
import { AcademicPeriod } from '../entities/academic-period.entity';
import { MockType } from '../../../test/fixtures/user.fixture';

describe('AcademicPeriodsService', () => {
  let service: AcademicPeriodsService;
  let mockRepo: MockType<AcademicPeriodsRepository>;
  let mockDataSource: MockType<DataSource>;
  let mockManager: {
    update: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
  };

  beforeEach(async () => {
    mockManager = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((_, dto) => dto),
      save: jest.fn((_, entity) =>
        Promise.resolve({
          id: 'period-uuid-new',
          ...entity,
        }),
      ),
      findOne: jest.fn(),
    };

    mockRepo = {
      findAllOrdered: jest.fn().mockResolvedValue([]),
      findActive: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn((entity) => Promise.resolve(entity as AcademicPeriod)),
    };

    mockDataSource = {
      transaction: jest.fn(async (cb: (em: unknown) => unknown) => cb(mockManager)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AcademicPeriodsService,
        { provide: AcademicPeriodsRepository, useValue: mockRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = moduleRef.get<AcademicPeriodsService>(AcademicPeriodsService);
  });

  it('should throw NotFoundException in getActive when no active period exists', async () => {
    (mockRepo.findActive as jest.Mock).mockResolvedValue(null);
    await expect(service.getActive()).rejects.toThrow(NotFoundException);
  });

  it('should reject create when startDate >= endDate', async () => {
    await expect(
      service.create({
        label: 'Inválido 2026',
        startDate: '2026-09-01',
        endDate: '2026-08-31',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject duplicate period labels with ConflictException', async () => {
    (mockRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'existing-id',
      label: 'Septiembre 2026 - Julio 2027',
    });

    await expect(
      service.create({
        label: 'Septiembre 2026 - Julio 2027',
        startDate: '2026-09-01',
        endDate: '2027-07-31',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should deactivate prior active periods atomically when creating with isActive=true', async () => {
    (mockRepo.findOne as jest.Mock).mockResolvedValue(null);

    const created = await service.create({
      label: 'Septiembre 2027 - Julio 2028',
      startDate: '2027-09-01',
      endDate: '2028-07-31',
      isActive: true,
    });

    expect(mockManager.update).toHaveBeenCalledWith(
      AcademicPeriod,
      { isActive: true },
      { isActive: false },
    );
    expect(created.isActive).toBe(true);
  });

  it('should atomically switch active period in activate()', async () => {
    const targetPeriod = {
      id: 'period-2',
      label: 'Septiembre 2027 - Julio 2028',
      startDate: new Date('2027-09-01'),
      endDate: new Date('2028-07-31'),
      isActive: false,
    } as AcademicPeriod;

    mockManager.findOne.mockResolvedValue(targetPeriod);

    const result = await service.activate('period-2');

    expect(mockManager.update).toHaveBeenCalledWith(
      AcademicPeriod,
      { isActive: true },
      { isActive: false },
    );
    expect(result.isActive).toBe(true);
  });
});
