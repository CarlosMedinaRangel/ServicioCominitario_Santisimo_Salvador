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
import { NotificationsController } from '../notifications.controller';
import { NotificationsService } from '../notifications.service';

describe('NotificationsController (HTTP Integration)', () => {
  let app: INestApplication;
  let mockService: MockType<NotificationsService>;

  const normalUser = createMockUser({ id: 'user-notif-1', roles: ['user'] });
  const adminUser = createMockAdminUser({
    id: 'admin-notif-1',
    roles: ['admin'],
  });

  beforeEach(async () => {
    mockService = {
      getAdminAlerts: jest.fn().mockResolvedValue({
        totalAlerts: 1,
        totalPendingItems: 5,
        alerts: [
          {
            id: 'unverified-avec-codes',
            type: 'UNVERIFIED_AVEC_CODES',
            severity: 'warning',
            title: 'Códigos AVEC sin verificar',
            description: '5 código(s) requieren aprobación.',
            count: 5,
            actionPath: '/administracion?tab=catalogos',
          },
        ],
      }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CaslModule],
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: mockService },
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
    await request(app.getHttpServer())
      .get('/notifications/admin-alerts')
      .expect(401);
  });

  it('should return 403 Forbidden when non-admin requests admin-alerts', async () => {
    await request(app.getHttpServer())
      .get('/notifications/admin-alerts')
      .set('Authorization', 'Bearer user-token')
      .expect(403);
  });

  it('should return 200 OK with alerts payload for admin', async () => {
    const res = await request(app.getHttpServer())
      .get('/notifications/admin-alerts')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(res.body.totalAlerts).toBe(1);
    expect(res.body.totalPendingItems).toBe(5);
    expect(res.body.alerts).toHaveLength(1);
  });
});
