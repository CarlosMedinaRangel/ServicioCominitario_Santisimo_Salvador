import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppAbility, CaslAbilityFactory } from '../casl-ability.factory';
import { PoliciesGuard, RequestWithAbility } from '../guards/policies.guard';
import { ValidRoles } from '../../auth/interfaces/valid-roles';
import { createMockAdminUser, createMockUser } from '../../../test/fixtures/user.fixture';

describe('PoliciesGuard', () => {
  let guard: PoliciesGuard;
  let reflector: Reflector;
  let getAllAndOverrideSpy: jest.SpyInstance;

  beforeEach(() => {
    reflector = new Reflector();
    getAllAndOverrideSpy = jest.spyOn(reflector, 'getAllAndOverride');
    guard = new PoliciesGuard(reflector, new CaslAbilityFactory());
  });

  function createContext(request: RequestWithAbility): ExecutionContext {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      getArgs: jest.fn(),
      getArgByIndex: jest.fn(),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
      getType: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue(request),
        getResponse: jest.fn(),
        getNext: jest.fn(),
      }),
    };
  }

  it('allows access when no @CheckPolicies metadata is present', () => {
    getAllAndOverrideSpy.mockReturnValue(undefined);
    expect(guard.canActivate(createContext({}))).toBe(true);
  });

  it('throws BadRequestException when policies exist but user is missing', () => {
    getAllAndOverrideSpy.mockReturnValue([
      (ability: AppAbility) => ability.can('read', 'AcademicPeriod'),
    ]);

    expect(() => guard.canActivate(createContext({}))).toThrow(
      BadRequestException,
    );
  });

  it('throws ForbiddenException when any policy handler rejects the user', () => {
    getAllAndOverrideSpy.mockReturnValue([
      (ability: AppAbility) => ability.can('manage', 'AcademicPeriod'),
    ]);

    const req: RequestWithAbility = {
      user: createMockUser({ id: 'u1', roles: [ValidRoles.user] }),
    };

    expect(() => guard.canActivate(createContext(req))).toThrow(
      ForbiddenException,
    );
  });

  it('grants access and attaches evaluated ability to request when all handlers pass', () => {
    getAllAndOverrideSpy.mockReturnValue([
      (ability: AppAbility) => ability.can('manage', 'AcademicPeriod'),
      {
        handle: (ability: AppAbility) => ability.can('create', 'Employee'),
      },
    ]);

    const req: RequestWithAbility = {
      user: createMockAdminUser({ id: 's1', roles: [ValidRoles.superAdmin] }),
    };

    expect(guard.canActivate(createContext(req))).toBe(true);
    expect(req.ability).toBeDefined();
    expect(req.ability?.can('manage', 'Document')).toBe(true);
  });
});
