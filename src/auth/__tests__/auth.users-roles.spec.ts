import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '../auth.service';
import { ValidRoles } from '../interfaces/valid-roles';
import { createAuthServiceTestModule } from '../../../test/fixtures/auth-service.factory';
import { createMockAdminUser, createMockUser } from '../../../test/fixtures/user.fixture';

describe('AuthService - User Governance & Role Management', () => {
  let service: AuthService;
  let mocks: Awaited<ReturnType<typeof createAuthServiceTestModule>>['mocks'];

  const adminActor = createMockAdminUser({
    id: 'admin-actor-id',
    roles: [ValidRoles.admin],
  });

  beforeEach(async () => {
    const initialized = await createAuthServiceTestModule();
    service = initialized.service;
    mocks = initialized.mocks;
  });

  it('should return safe user list with hasEmployee flag and zero secrets', async () => {
    const unassignedUser = createMockUser({
      id: 'pending-user-1',
      password: 'hashed-secret-value',
      tokenVersion: 4,
    });
    (mocks.userCustomRepo.findUsersForGovernance as jest.Mock).mockResolvedValue([
      unassignedUser,
    ]);

    const result = await service.listUsers(false);

    expect(mocks.userCustomRepo.findUsersForGovernance).toHaveBeenCalledWith(false);
    expect(result).toHaveLength(1);
    expect(result[0].hasEmployee).toBe(false);
    expect('password' in result[0]).toBe(false);
    expect('tokenVersion' in result[0]).toBe(false);
  });

  it('should prevent an admin from revoking their own admin role', async () => {
    (mocks.userRepo.findOne as jest.Mock).mockResolvedValue(adminActor);

    await expect(
      service.updateUserRoles(adminActor.id, [ValidRoles.user], adminActor),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should block removing admin role from the last active admin', async () => {
    const onlyAdmin = createMockAdminUser({
      id: 'other-admin-id',
      isActive: true,
      roles: [ValidRoles.admin],
    });
    (mocks.userRepo.findOne as jest.Mock).mockResolvedValue(onlyAdmin);
    (mocks.userRepo.find as jest.Mock).mockResolvedValue([onlyAdmin]);

    await expect(
      service.updateUserRoles(onlyAdmin.id, [ValidRoles.user], adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException when target user does not exist', async () => {
    (mocks.userRepo.findOne as jest.Mock).mockResolvedValue(null);

    await expect(
      service.updateUserRoles('missing-id', [ValidRoles.admin], adminActor),
    ).rejects.toThrow(NotFoundException);
  });

  it('should update roles and bump tokenVersion when valid', async () => {
    const regularUser = createMockUser({
      id: 'regular-user-id',
      roles: [ValidRoles.user],
      tokenVersion: 1,
    });
    (mocks.userRepo.findOne as jest.Mock).mockResolvedValue(regularUser);

    const updated = await service.updateUserRoles(
      regularUser.id,
      [ValidRoles.user, ValidRoles.admin],
      adminActor,
    );

    expect(mocks.userRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'regular-user-id',
        roles: [ValidRoles.user, ValidRoles.admin],
        tokenVersion: 2,
      }),
    );
    expect(updated.roles).toEqual([ValidRoles.user, ValidRoles.admin]);
  });

  it('should forbid assigning super-user role or modifying an existing super-user account', async () => {
    const regularUser = createMockUser({
      id: 'regular-user-id',
      roles: [ValidRoles.user],
    });
    (mocks.userRepo.findOne as jest.Mock).mockResolvedValue(regularUser);

    await expect(
      service.updateUserRoles('regular-user-id', [ValidRoles.superUser], adminActor),
    ).rejects.toThrow(ForbiddenException);

    const superAdmin = createMockAdminUser({
      id: 'super-admin-id',
      roles: [ValidRoles.superUser],
    });
    (mocks.userRepo.findOne as jest.Mock).mockResolvedValue(superAdmin);

    await expect(
      service.updateUserRoles('super-admin-id', [ValidRoles.admin], adminActor),
    ).rejects.toThrow(ForbiddenException);
  });
});
