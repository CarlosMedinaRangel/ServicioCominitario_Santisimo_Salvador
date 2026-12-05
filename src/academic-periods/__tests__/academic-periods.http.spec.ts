import { Test, TestingModule } from '@nestjs/testing';
import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import request from 'supertest';
import { AcademicPeriodsController } from '../academic-periods.controller';
import { AcademicPeriodsService } from '../academic-periods.service';
import { CaslModule } from '../../casl/casl.module';
import {
  createMockAdminUser,
  createMockUser,
  MockType,
} from '../../../test/fixtures/user.fixture';

describe('AcademicPeriodsController (HTTP Integration)', () => {
  let app: INestApplication;
  let mockService: MockType<AcademicPeriodsService>;

  const normalUser = createMockUser({
    id: 'user-period-1',
    roles: ['user'],
  });
  const adminUser = createMockAdminUser({
    id: 'admin-period-1',
    roles: ['admin'],
  });

  beforeEach(async () => {
    mockService = {
      findAll: jest.fn().mockResolvedValue([]),
      getActive: jest.fn().mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
        label: 'Septiembre 2026 - Julio 2027',
        isActive: true,
      }),
      create: jest.fn((dto) => Promise.resolve({ id: 'new-period-id', ...dto })),
      update: jest.fn((id, dto) => Promise.resolve({ id, ...dto })),
      activate: jest.fn((id) => Promise.resolve({ id, isActive: true })),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CaslModule],
      controllers: [AcademicPeriodsController],
      providers: [
        { provide: AcademicPeriodsService, useValue: mockService },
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
    if (app) await app.close();
  });

  it('should return 401 when unauthenticated', async () => {
    await request(app.getHttpServer()).get('/academic-periods').expect(401);
  });

  it('should allow authenticated regular users to GET active period (200 OK)', async () => {
    const res = await request(app.getHttpServer())
      .get('/academic-periods/active')
      .set('Authorization', 'Bearer user-token')
      .expect(200);

    expect(res.body.label).toBe('Septiembre 2026 - Julio 2027');
  });

  it('should return 403 Forbidden when non-admin calls POST /academic-periods', async () => {
    await request(app.getHttpServer())
      .post('/academic-periods')
      .set('Authorization', 'Bearer user-token')
      .send({
        label: 'Septiembre 2027 - Julio 2028',
        startDate: '2027-09-01',
        endDate: '2028-07-31',
      })
      .expect(403);
  });

  it('should reject unwhitelisted fields on POST /academic-periods with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/academic-periods')
      .set('Authorization', 'Bearer admin-token')
      .send({
        label: 'Septiembre 2027 - Julio 2028',
        startDate: '2027-09-01',
        endDate: '2028-07-31',
        evilExtra: true,
      })
      .expect(400);
  });

  it('should allow admin to create (201) and activate (200) period', async () => {
    await request(app.getHttpServer())
      .post('/academic-periods')
      .set('Authorization', 'Bearer admin-token')
      .send({
        label: 'Septiembre 2027 - Julio 2028',
        startDate: '2027-09-01',
        endDate: '2028-07-31',
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch('/academic-periods/11111111-1111-4111-8111-111111111111/activate')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
  });
});
