import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import {
  createMockAdminUser,
  createMockUser,
  MockType,
} from '../../../test/fixtures/user.fixture';
import { CaslModule } from '../../casl/casl.module';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';
import { PayrollController } from '../payroll.controller';
import { PayrollService } from '../payroll.service';

describe('PayrollController (HTTP Integration)', () => {
  let app: INestApplication;
  let mockService: MockType<PayrollService>;

  const validUuid = '11111111-1111-4111-8111-111111111111';
  const normalUser = createMockUser({ id: 'user-pay-1', roles: ['user'] });
  const adminUser = createMockAdminUser({
    id: 'admin-pay-1',
    roles: ['admin'],
  });

  beforeEach(async () => {
    mockService = {
      findRecentImports: jest.fn().mockResolvedValue([
        {
          id: validUuid,
          periodYear: 2026,
          periodMonth: 11,
          academicPeriodId: validUuid,
          academicPeriodLabel: 'Septiembre 2026 - Julio 2027',
          staffType: EmployeeType.DOCENTE,
          filename: 'nomina-dd-centro-2026-11-23.xls',
          totalRowsProcessed: 79,
          skippedVacancies: 2,
          discrepancyWarningsCount: 11,
          newCodesDetected: [],
          uploadedByUserId: adminUser.id,
          createdAt: new Date('2026-11-23T12:00:00.000Z'),
        },
      ]),
      findSnapshotsByEmployee: jest.fn().mockResolvedValue([]),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CaslModule],
      controllers: [PayrollController],
      providers: [
        { provide: PayrollService, useValue: mockService },
        Reflector,
      ],
    })
      .overrideGuard(AuthGuard('jwt'))
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const authHeader = req.headers['authorization'];
          if (!authHeader) throw new UnauthorizedException();
          if (authHeader === 'Bearer admin-token') {
            req.user = adminUser;
            return true;
          }
          if (authHeader === 'Bearer user-token') {
            req.user = normalUser;
            return true;
          }
          throw new UnauthorizedException();
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('should return 401 when unauthenticated', async () => {
    await request(app.getHttpServer()).get('/payroll/imports').expect(401);
    await request(app.getHttpServer()).get('/payroll/snapshots/me').expect(401);
  });

  it('should forbid standard user from listing imports or viewing other employee snapshots', async () => {
    await request(app.getHttpServer())
      .get('/payroll/imports')
      .set('Authorization', 'Bearer user-token')
      .expect(403);

    await request(app.getHttpServer())
      .get(`/payroll/snapshots/employee/${validUuid}`)
      .set('Authorization', 'Bearer user-token')
      .expect(403);
  });

  it('should allow standard user to read own snapshots', async () => {
    await request(app.getHttpServer())
      .get('/payroll/snapshots/me')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(mockService.findSnapshotsByEmployee).toHaveBeenCalledWith(
      normalUser.id,
    );
  });

  it('should allow admin to list imports and validate UUID on employee snapshots', async () => {
    const res = await request(app.getHttpServer())
      .get('/payroll/imports')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].skippedVacancies).toBe(2);

    await request(app.getHttpServer())
      .get('/payroll/snapshots/employee/not-a-uuid')
      .set('Authorization', 'Bearer admin-token')
      .expect(400);

    await request(app.getHttpServer())
      .get(`/payroll/snapshots/employee/${validUuid}`)
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
  });
});
