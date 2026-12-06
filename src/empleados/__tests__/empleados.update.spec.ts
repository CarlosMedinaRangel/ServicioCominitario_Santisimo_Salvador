import { NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { EmpleadosService } from '../services/empleados.service';
import { Employee } from '../entities/employee.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from '../entities/employee-period-assignment.entity';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { ActivityService } from '../activity-service/activity-service.service';
import { UpdateEmpleadoDto } from '../dto/update-empleado.dto';
import { toEmployeeResponse } from '../mappers/employee-response.mapper';
import { createMockEmployee } from '../../../test/fixtures/employee.fixture';
import { createValidDto } from '../../../test/fixtures/dto-factory.helper';
import { MockType } from '../../../test/fixtures/user.fixture';
import { createEmpleadosServiceTestModule } from '../../../test/fixtures/empleados-service.factory';

describe('EmpleadosService - Update Operations (update & updateByUserId)', () => {
  let service: EmpleadosService;
  let mockEmployeeRepo: MockType<Repository<Employee>>;
  let mockDataSource: MockType<DataSource>;
  let mockActivityService: MockType<ActivityService>;
  let mockEntityManager: MockType<EntityManager>;

  const MOCK_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

  const activePeriodFixture = {
    id: 'period-active-id',
    label: 'Septiembre 2026 - Julio 2027',
    startDate: new Date('2026-09-01T00:00:00.000Z'),
    endDate: new Date('2027-07-31T00:00:00.000Z'),
    isActive: true,
    createdAt: new Date('2026-09-01T00:00:00.000Z'),
    updatedAt: new Date('2026-09-01T00:00:00.000Z'),
  } as AcademicPeriod;

  beforeEach(async () => {
    mockEntityManager = {
      create: jest.fn((_, dto) => dto),
      save: jest.fn((_, entity) => Promise.resolve(entity ?? _)),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
    };

    mockDataSource = {
      transaction: jest.fn((cb: (em: unknown) => unknown) => cb(mockEntityManager)),
    };

    mockEmployeeRepo = {
      findOne: jest.fn(),
      save: jest.fn((e) => Promise.resolve(createMockEmployee(e))),
    };

    mockActivityService = {
      logMany: jest.fn().mockResolvedValue(undefined),
    };

    const module = await createEmpleadosServiceTestModule({
      employeeRepo: mockEmployeeRepo,
      dataSource: mockDataSource,
      activityService: mockActivityService,
    });
    service = module.service;
  });

  describe('updateByUserId', () => {
    it('should throw NotFoundException if employee is not found for userId', async () => {
      (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(null);

      await expect(
        service.updateByUserId(MOCK_USER_ID, { position: 'Coordinador' }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.updateByUserId(MOCK_USER_ID, { position: 'Coordinador' }),
      ).rejects.toThrow('No tienes datos de empleado registrados');
    });

    it('should find employee by userId and delegate to update with employee.userId', async () => {
      const existingEmployee = createMockEmployee({ userId: MOCK_USER_ID });
      const resolvedView = toEmployeeResponse(existingEmployee);
      (mockEmployeeRepo.findOne as jest.Mock).mockResolvedValue(existingEmployee);

      const updateSpy = jest
        .spyOn(service, 'update')
        .mockResolvedValue(resolvedView);

      const dto = createValidDto(UpdateEmpleadoDto, { position: 'Coordinador General' });
      const result = await service.updateByUserId(MOCK_USER_ID, dto);

      expect(updateSpy).toHaveBeenCalledWith(MOCK_USER_ID, dto);
      expect(result).toBe(resolvedView);
    });
  });

  describe('update', () => {
    it('should throw NotFoundException if employee is not found by id', async () => {
      jest.spyOn(service, 'findOne').mockRejectedValue(new NotFoundException('No hay empleado con este ID'));

      await expect(
        service.update('non-existent-id', createValidDto(UpdateEmpleadoDto, { position: 'Docente' })),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update scalar fields inside transaction and trigger activity logging', async () => {
      const existingEntity = createMockEmployee({
        userId: MOCK_USER_ID,
        position: 'Docente Auxiliar',
        hours_per_day: 4,
        work_schedule: 'Medio Tiempo',
      });
      const existingEmployee = Object.assign(
        toEmployeeResponse(existingEntity),
        { digitalIdToken: 'SS-EDID:v1:mock.token' },
      );

      jest.spyOn(service, 'findOne').mockResolvedValue(existingEmployee);

      const updatedEntity = createMockEmployee({
        userId: MOCK_USER_ID,
        position: 'Profesor Titular',
        hours_per_day: 8,
        work_schedule: 'Medio Tiempo',
      });

      (mockEntityManager.findOne as jest.Mock).mockImplementation(
        async (entityClass: unknown, opts?: { relations?: unknown }) => {
          if (entityClass === AcademicPeriod) return activePeriodFixture;
          if (entityClass === EmployeePeriodAssignment)
            return existingEntity.periodAssignments?.[0] ?? null;
          if (entityClass === Employee) {
            return opts?.relations ? updatedEntity : existingEntity;
          }
          return null;
        },
      );

      const result = await service.update(
        MOCK_USER_ID,
        createValidDto(UpdateEmpleadoDto, {
          position: 'Profesor Titular',
          hours_per_day: 8,
        }),
      );

      expect(mockDataSource.transaction).toHaveBeenCalled();
      expect(mockEntityManager.save).toHaveBeenCalledWith(
        EmployeePeriodAssignment,
        expect.objectContaining({
          employeeType: EmployeeType.DOCENTE,
          position: 'Profesor Titular',
          hours_per_day: 8,
        }),
      );
      expect(mockActivityService.logMany).toHaveBeenCalledWith(
        MOCK_USER_ID,
        expect.arrayContaining([
          expect.objectContaining({ tipo: 'Actualización Laboral' }),
        ]),
      );
      expect(result?.position).toBe('Profesor Titular');
      expect(result?.hours_per_day).toBe(8);
    });

    it('should update 3A.2 extension fields (religion, academicTitleCode, weeklyHours, cargoCode)', async () => {
      const existingEntity = createMockEmployee({ userId: MOCK_USER_ID });
      const existingEmployee = Object.assign(
        toEmployeeResponse(existingEntity),
        { digitalIdToken: 'SS-EDID:v1:mock.token' },
      );
      jest.spyOn(service, 'findOne').mockResolvedValue(existingEmployee);

      const updatedEntity = createMockEmployee({
        userId: MOCK_USER_ID,
        religion: 'Católica',
        academicTitleCode: 'P',
        weeklyHours: 36,
        dedicationHours: 36,
        cargoCode: 'DOC-III',
      });

      (mockEntityManager.findOne as jest.Mock).mockImplementation(
        async (entityClass: unknown, opts?: { relations?: unknown }) => {
          if (entityClass === AcademicPeriod) return activePeriodFixture;
          if (entityClass === EmployeePeriodAssignment)
            return existingEntity.periodAssignments?.[0] ?? null;
          if (entityClass === Employee) {
            return opts?.relations ? updatedEntity : existingEntity;
          }
          return null;
        },
      );

      const result = await service.update(
        MOCK_USER_ID,
        createValidDto(UpdateEmpleadoDto, {
          religion: 'Católica',
          academicTitleCode: 'P',
          weeklyHours: 36,
          dedicationHours: 36,
          cargoCode: 'DOC-III',
        }),
      );

      expect(mockEntityManager.save).toHaveBeenCalledWith(
        EmployeePeriodAssignment,
        expect.objectContaining({
          weeklyHours: 36,
          dedicationHours: 36,
          cargoCode: 'DOC-III',
        }),
      );
      expect(result?.religion).toBe('Católica');
      expect(result?.academicTitleCode).toBe('P');
      expect(result?.weeklyHours).toBe(36);
      expect(result?.cargoCode).toBe('DOC-III');
    });
  });
});
