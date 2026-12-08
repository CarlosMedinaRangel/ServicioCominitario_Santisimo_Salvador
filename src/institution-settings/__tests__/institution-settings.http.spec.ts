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
import { CANONICAL_INSTITUTION_SETTINGS } from '../data/institution-settings.canonical';
import { SalarySourcePolicy } from '../entities/institution-settings.entity';
import { InstitutionSettingsController } from '../institution-settings.controller';
import { InstitutionSettingsService } from '../institution-settings.service';

describe('InstitutionSettingsController (HTTP Integration)', () => {
  let app: INestApplication;
  let mockService: MockType<InstitutionSettingsService>;

  const normalUser = createMockUser({ id: 'user-inst-1', roles: ['user'] });
  const adminUser = createMockAdminUser({
    id: 'admin-inst-1',
    roles: ['admin'],
  });

  beforeEach(async () => {
    mockService = {
      getSettings: jest.fn().mockResolvedValue(CANONICAL_INSTITUTION_SETTINGS),
      getSignerCandidates: jest.fn().mockResolvedValue([
        {
          userId: 'a0000000-0000-4000-8000-000000000006',
          fullName: 'Prof. Sussy Margarita Morales',
          cedula: 'V-10234567',
          position: 'Directora',
        },
      ]),
      updateSettings: jest.fn((dto) =>
        Promise.resolve({ ...CANONICAL_INSTITUTION_SETTINGS, ...dto }),
      ),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CaslModule],
      controllers: [InstitutionSettingsController],
      providers: [
        { provide: InstitutionSettingsService, useValue: mockService },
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

  it('returns 401 when unauthenticated', async () => {
    await request(app.getHttpServer()).get('/institution-settings').expect(401);
  });

  it('returns 403 Forbidden when non-admin accesses GET, signer-candidates or PATCH /institution-settings', async () => {
    await request(app.getHttpServer())
      .get('/institution-settings')
      .set('Authorization', 'Bearer user-token')
      .expect(403);

    await request(app.getHttpServer())
      .get('/institution-settings/signer-candidates')
      .set('Authorization', 'Bearer user-token')
      .expect(403);

    await request(app.getHttpServer())
      .patch('/institution-settings')
      .set('Authorization', 'Bearer user-token')
      .send({ city: 'Mérida' })
      .expect(403);
  });

  it('allows admin to GET and PATCH /institution-settings with 200 OK', async () => {
    const getRes = await request(app.getHttpServer())
      .get('/institution-settings')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(getRes.body.plantelCode).toBe('PD01022023');

    const candidatesRes = await request(app.getHttpServer())
      .get('/institution-settings/signer-candidates')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(candidatesRes.body).toHaveLength(1);
    expect(candidatesRes.body[0].userId).toBe(
      'a0000000-0000-4000-8000-000000000006',
    );

    const patchRes = await request(app.getHttpServer())
      .patch('/institution-settings')
      .set('Authorization', 'Bearer admin-token')
      .send({
        salarySourcePolicy: SalarySourcePolicy.SISTEMA,
        foodBenefitDocente: 1250,
      })
      .expect(200);

    expect(patchRes.body.salarySourcePolicy).toBe(SalarySourcePolicy.SISTEMA);
    expect(mockService.updateSettings).toHaveBeenCalledWith({
      salarySourcePolicy: SalarySourcePolicy.SISTEMA,
      foodBenefitDocente: 1250,
    });
  });

  it('rejects unwhitelisted fields and invalid formats with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .patch('/institution-settings')
      .set('Authorization', 'Bearer admin-token')
      .send({ singletonKey: 'HIJACKED' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/institution-settings')
      .set('Authorization', 'Bearer admin-token')
      .send({ signer1FullName: 'Manual Override Blocked' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/institution-settings')
      .set('Authorization', 'Bearer admin-token')
      .send({ email: 'not-an-email', foodBenefitObrero: -10 })
      .expect(400);
  });
});
