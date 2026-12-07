import {
  ConflictException,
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
import { AvecCatalogsController } from '../avec-catalogs.controller';
import { AvecCatalogsService } from '../avec-catalogs.service';

describe('AvecCatalogsController (HTTP Integration)', () => {
  let app: INestApplication;
  let mockService: MockType<AvecCatalogsService>;

  const validUuid = '11111111-1111-4111-8111-111111111111';
  const normalUser = createMockUser({ id: 'user-cat-1', roles: ['user'] });
  const adminUser = createMockAdminUser({
    id: 'admin-cat-1',
    roles: ['admin'],
  });

  beforeEach(async () => {
    mockService = {
      findAll: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue({ id: validUuid, code: 'DOC' }),
      create: jest.fn((dto) => Promise.resolve({ id: validUuid, ...dto })),
      update: jest.fn((id, dto) => Promise.resolve({ id, ...dto })),
      remove: jest.fn((id) => Promise.resolve({ deleted: true, id })),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [CaslModule],
      controllers: [AvecCatalogsController],
      providers: [
        { provide: AvecCatalogsService, useValue: mockService },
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
    await request(app.getHttpServer()).get('/avec-catalogs').expect(401);
  });

  it('should return 403 Forbidden when non-admin calls GET /avec-catalogs', async () => {
    await request(app.getHttpServer())
      .get('/avec-catalogs')
      .set('Authorization', 'Bearer user-token')
      .expect(403);
  });

  it('should allow admin to GET /avec-catalogs with filters (200 OK)', async () => {
    await request(app.getHttpServer())
      .get('/avec-catalogs?catalogType=CARGO&isVerified=false')
      .set('Authorization', 'Bearer admin-token')
      .expect(200);

    expect(mockService.findAll).toHaveBeenCalledWith({
      catalogType: 'CARGO',
      staffTypeScope: undefined,
      isVerified: false,
      search: undefined,
    });
  });

  it('should return 403 Forbidden when non-admin calls POST, PATCH or DELETE /avec-catalogs', async () => {
    await request(app.getHttpServer())
      .post('/avec-catalogs')
      .set('Authorization', 'Bearer user-token')
      .send({
        catalogType: 'CARGO',
        code: 'TEST',
        labelMale: 'Prueba',
        labelFemale: 'Prueba',
      })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/avec-catalogs/${validUuid}`)
      .set('Authorization', 'Bearer user-token')
      .send({ isVerified: true })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/avec-catalogs/${validUuid}`)
      .set('Authorization', 'Bearer user-token')
      .expect(403);
  });

  it('should reject unwhitelisted fields on POST /avec-catalogs with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/avec-catalogs')
      .set('Authorization', 'Bearer admin-token')
      .send({
        catalogType: 'CARGO',
        code: 'DOC',
        labelMale: 'Docente',
        labelFemale: 'Docente',
        injected: 'evil',
      })
      .expect(400);
  });

  it('should allow admin to create (201), update (200) and delete (200 or 409) catalog entries', async () => {
    await request(app.getHttpServer())
      .post('/avec-catalogs')
      .set('Authorization', 'Bearer admin-token')
      .send({
        catalogType: 'TITULO',
        code: 'MSC',
        labelMale: 'Magíster',
        labelFemale: 'Magíster',
        isVerified: true,
      })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/avec-catalogs/${validUuid}`)
      .set('Authorization', 'Bearer admin-token')
      .send({ labelMale: 'Psicólogo Clínico', isVerified: true })
      .expect(200);

    (mockService.remove as jest.Mock).mockRejectedValueOnce(
      new ConflictException('En uso'),
    );
    await request(app.getHttpServer())
      .delete(`/avec-catalogs/${validUuid}`)
      .set('Authorization', 'Bearer admin-token')
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/avec-catalogs/${validUuid}`)
      .set('Authorization', 'Bearer admin-token')
      .expect(200);
  });
});
