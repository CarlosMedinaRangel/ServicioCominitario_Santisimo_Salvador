import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EmpleadosService } from '../../src/empleados/services/empleados.service';
import { ConstanciaService } from '../../src/empleados/services/constancia.service';
import { ExcelUploadService } from '../../src/empleados/services/excel-upload.service';
import { Employee } from '../../src/empleados/entities/employee.entity';
import { Schedule } from '../../src/empleados/entities/schedule.entity';
import { Group } from '../../src/empleados/entities/group.entity';
import { Activity } from '../../src/empleados/entities/activity.entity';
import { User } from '../../src/auth/entities/auth.entity';
import { PrinterService } from '../../src/printer/printer.service';
import { DocumentsService } from '../../src/documents/documents.service';
import { CryptoService } from '../../src/crypto/crypto.service';
import { ActivityService } from '../../src/empleados/activity-service/activity-service.service';
import { EmployeeUpsertService } from '../../src/empleados/services/employee-upsert.service';
import { AcademicPeriodsService } from '../../src/academic-periods/academic-periods.service';
import { EmployeePeriodAssignment } from '../../src/empleados/entities/employee-period-assignment.entity';
import { AcademicPeriod } from '../../src/academic-periods/entities/academic-period.entity';
import { InstitutionSettingsService } from '../../src/institution-settings/institution-settings.service';
import { PayrollSnapshotRepository } from '../../src/payroll/repositories/payroll-snapshot.repository';
import { MockType } from './user.fixture';

export interface EmpleadosMocks {
  employeeRepo: MockType<Repository<Employee>>;
  assignmentRepo: MockType<Repository<EmployeePeriodAssignment>>;
  academicPeriodRepo: MockType<Repository<AcademicPeriod>>;
  scheduleRepo: MockType<Repository<Schedule>>;
  groupRepo: MockType<Repository<Group>>;
  activityRepo: MockType<Repository<Activity>>;
  userRepo: MockType<Repository<User>>;
  printerService: MockType<PrinterService>;
  documentsService: MockType<DocumentsService>;
  cryptoService: MockType<CryptoService>;
  dataSource: MockType<DataSource>;
  activityService: MockType<ActivityService>;
  academicPeriodsService: MockType<AcademicPeriodsService>;
  institutionSettingsService?: MockType<InstitutionSettingsService>;
  payrollSnapshotRepository?: MockType<PayrollSnapshotRepository>;
}

/**
 * Creates a standard NestJS testing module for EmpleadosService and its specialized domain services.
 *
 * Eliminates the anti-pattern of manual instantiation with `{} as unknown as Repository<X>`.
 * Each dependency is registered through Nest's Dependency Injection system using `useValue`,
 * providing full type-safety, minimal test boilerplate, and zero type lies.
 *
 * @param overrides Optional partial mock implementations for specific test requirements.
 * @returns Initialized services and the collection of injected typed mocks.
 */
export async function createEmpleadosServiceTestModule(
  overrides: Partial<EmpleadosMocks> = {},
): Promise<{
  service: EmpleadosService;
  constanciaService: ConstanciaService;
  excelUploadService: ExcelUploadService;
  mocks: EmpleadosMocks;
}> {
  const mocks: EmpleadosMocks = {
    employeeRepo: overrides.employeeRepo ?? {
      find: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      count: jest.fn(),
      findAndCount: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve(entity)),
      update: jest.fn(),
      delete: jest.fn(),
      remove: jest.fn(),
      createQueryBuilder: jest.fn(),
    },
    assignmentRepo: overrides.assignmentRepo ?? {
      find: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve(entity)),
    },
      academicPeriodRepo: overrides.academicPeriodRepo ?? {
      findOne: jest.fn().mockResolvedValue({
        id: 'period-active-id',
        label: 'Septiembre 2026 - Julio 2027',
        startDate: new Date('2026-09-01T00:00:00.000Z'),
        endDate: new Date('2027-07-31T00:00:00.000Z'),
        isActive: true,
      }),
    },
    institutionSettingsService: overrides.institutionSettingsService ?? {
      getSettingsOptional: jest.fn().mockResolvedValue(null),
    },
    scheduleRepo: overrides.scheduleRepo ?? {
      find: jest.fn(),
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve(entity)),
      delete: jest.fn(),
      createQueryBuilder: jest.fn(),
    },
    groupRepo: overrides.groupRepo ?? {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve(entity)),
      delete: jest.fn(),
    },
    activityRepo: overrides.activityRepo ?? {
      find: jest.fn(),
      create: jest.fn((dto) => dto),
      save: jest.fn((entity) => Promise.resolve(entity)),
    },
    userRepo: overrides.userRepo ?? {
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      save: jest.fn((entity) => Promise.resolve(entity)),
      create: jest.fn((dto) => dto),
    },
    printerService: overrides.printerService ?? {
      createPdf: jest.fn(),
    },
    documentsService: overrides.documentsService ?? {
      issueDocument: jest.fn(),
      findOne: jest.fn(),
      getQrDataUrl: jest.fn(),
    },
    cryptoService: overrides.cryptoService ?? {
      encryptPayload: jest.fn().mockReturnValue('SS-EDID:v1:mock'),
      decryptPayload: jest.fn(),
    },
    dataSource: overrides.dataSource ?? {
      transaction: jest.fn(async (cb: (em: unknown) => unknown) => {
        const manager = {
          getRepository: jest.fn((entityClass) => {
            if (entityClass === User) return mocks.userRepo;
            if (entityClass === Employee) return mocks.employeeRepo;
            if (entityClass === EmployeePeriodAssignment)
              return mocks.assignmentRepo;
            if (entityClass === AcademicPeriod)
              return mocks.academicPeriodRepo;
            return null;
          }),
          findOne: jest.fn((entityClass, options) => {
            if (entityClass === AcademicPeriod)
              return mocks.academicPeriodRepo.findOne!(options);
            if (entityClass === Employee)
              return (
                mocks.employeeRepo.findOne?.(options) ??
                mocks.employeeRepo.findOneBy?.(options?.where) ??
                null
              );
            if (entityClass === EmployeePeriodAssignment)
              return mocks.assignmentRepo.findOne?.(options) ?? null;
            return null;
          }),
          find: jest.fn().mockResolvedValue([]),
          findOneBy: jest.fn(),
          create: jest.fn((entityClass, dto) => {
            if (entityClass === Employee && mocks.employeeRepo.create)
              return mocks.employeeRepo.create(dto);
            if (
              entityClass === EmployeePeriodAssignment &&
              mocks.assignmentRepo.create
            )
              return mocks.assignmentRepo.create(dto);
            return dto;
          }),
          save: jest.fn((entityClass, entity) => {
            const payload = entity ?? entityClass;
            if (entityClass === Employee && mocks.employeeRepo.save)
              return mocks.employeeRepo.save(payload);
            if (
              entityClass === EmployeePeriodAssignment &&
              mocks.assignmentRepo.save
            )
              return mocks.assignmentRepo.save(payload);
            return Promise.resolve(payload);
          }),
          update: jest.fn(),
          delete: jest.fn(),
        };
        return await cb(manager);
      }),
    },
    activityService: overrides.activityService ?? {
      log: jest.fn(),
      logMany: jest.fn(),
    },
    academicPeriodsService: overrides.academicPeriodsService ?? {
      findActiveOptional: jest.fn().mockResolvedValue({
        id: 'period-active-id',
        label: 'Septiembre 2026 - Julio 2027',
        startDate: new Date('2026-09-01T00:00:00.000Z'),
        endDate: new Date('2027-07-31T00:00:00.000Z'),
        isActive: true,
      }),
    },
  };

  const moduleRef = await Test.createTestingModule({
    providers: [
      EmpleadosService,
      ConstanciaService,
      ExcelUploadService,
      EmployeeUpsertService,
      { provide: getRepositoryToken(Employee), useValue: mocks.employeeRepo },
      { provide: getRepositoryToken(Schedule), useValue: mocks.scheduleRepo },
      { provide: getRepositoryToken(Group), useValue: mocks.groupRepo },
      { provide: getRepositoryToken(Activity), useValue: mocks.activityRepo },
      { provide: getRepositoryToken(User), useValue: mocks.userRepo },
      { provide: PrinterService, useValue: mocks.printerService },
      { provide: DocumentsService, useValue: mocks.documentsService },
      { provide: CryptoService, useValue: mocks.cryptoService },
      { provide: DataSource, useValue: mocks.dataSource },
      { provide: ActivityService, useValue: mocks.activityService },
      {
        provide: AcademicPeriodsService,
        useValue: mocks.academicPeriodsService,
      },
      {
        provide: InstitutionSettingsService,
        useValue: mocks.institutionSettingsService,
      },
      ...(overrides.payrollSnapshotRepository
        ? [
            {
              provide: PayrollSnapshotRepository,
              useValue: overrides.payrollSnapshotRepository,
            },
          ]
        : []),
    ],
  }).compile();

  const service = moduleRef.get<EmpleadosService>(EmpleadosService);
  const constanciaService = moduleRef.get<ConstanciaService>(ConstanciaService);
  const excelUploadService = moduleRef.get<ExcelUploadService>(ExcelUploadService);
  return { service, constanciaService, excelUploadService, mocks };
}
