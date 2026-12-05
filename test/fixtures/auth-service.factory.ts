import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../../src/auth/auth.service';
import { User } from '../../src/auth/entities/auth.entity';
import { CloudinaryService } from '../../src/cloudinary/cloudinary.service';
import { TurnstileService } from '../../src/auth/services/turnstile.service';
import { CryptoService } from '../../src/crypto/crypto.service';
import { ActivityService } from '../../src/empleados/activity-service/activity-service.service';
import { UserRepository } from '../../src/auth/repositories/user.repository';
import { MockType, createMockUser } from './user.fixture';

export interface AuthMocks {
  userRepo: MockType<Repository<User>>;
  userCustomRepo: MockType<UserRepository>;
  jwtService: MockType<JwtService>;
  cloudinaryService: MockType<CloudinaryService>;
  turnstileService: MockType<TurnstileService>;
  cryptoService: MockType<CryptoService>;
  activityService: MockType<ActivityService>;
}

export async function createAuthServiceTestModule(
  overrides: Partial<AuthMocks> = {},
): Promise<{ service: AuthService; mocks: AuthMocks }> {
  const defaultUserRepo = overrides.userRepo ?? {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    find: jest.fn(),
    create: jest.fn((dto) => createMockUser(dto)),
    save: jest.fn((entity) => Promise.resolve(createMockUser(entity))),
  };
  const mocks: AuthMocks = {
    userRepo: defaultUserRepo,
    userCustomRepo: overrides.userCustomRepo ?? {
      ...defaultUserRepo,
      findUsersForGovernance: jest.fn().mockResolvedValue([]),
    },
    jwtService: overrides.jwtService ?? {
      sign: jest.fn().mockReturnValue('mock.jwt.token'),
    },
    cloudinaryService: overrides.cloudinaryService ?? {
      uploadFile: jest.fn().mockResolvedValue({
        secure_url: 'https://cloudinary.com/dummy/profile.jpg',
        public_id: 'dummy/profile',
      }),
      deleteFile: jest.fn().mockResolvedValue({ result: 'ok' }),
    },
    turnstileService: overrides.turnstileService ?? {
      verifyToken: jest.fn().mockResolvedValue(true),
    },
    cryptoService: overrides.cryptoService ?? {
      encryptPayload: jest.fn().mockReturnValue('SS-EDID:v1:mock.token'),
    },
    activityService: overrides.activityService ?? {
      log: jest.fn(),
      logMany: jest.fn(),
    },
  };

  const moduleRef = await Test.createTestingModule({
    providers: [
      AuthService,
      { provide: getRepositoryToken(User), useValue: mocks.userRepo },
      { provide: UserRepository, useValue: mocks.userCustomRepo },
      { provide: JwtService, useValue: mocks.jwtService },
      { provide: CloudinaryService, useValue: mocks.cloudinaryService },
      { provide: TurnstileService, useValue: mocks.turnstileService },
      { provide: CryptoService, useValue: mocks.cryptoService },
      { provide: ActivityService, useValue: mocks.activityService },
    ],
  }).compile();

  const service = moduleRef.get<AuthService>(AuthService);
  return { service, mocks };
}
