import { createMongoAbility, subject } from '@casl/ability';
import { unpackRules } from '@casl/ability/extra';
import { AppAbility, CaslAbilityFactory } from '../casl-ability.factory';
import { ValidRoles } from '../../auth/interfaces/valid-roles';

describe('CaslAbilityFactory (RBAC + ABAC Policies)', () => {
  let factory: CaslAbilityFactory;

  beforeEach(() => {
    factory = new CaslAbilityFactory();
  });

  it('denies everything when user is null or undefined', () => {
    const ability = factory.createForUser(null);

    expect(ability.can('read', 'AcademicPeriod')).toBe(false);
    expect(ability.can('read', 'Employee')).toBe(false);
    expect(ability.can('read', 'Document')).toBe(false);
  });

  it('grants regular user access only to own Employee, Document, and User records', () => {
    const user = { id: 'user-1', roles: [ValidRoles.user] };
    const ability = factory.createForUser(user);

    expect(ability.can('read', 'AcademicPeriod')).toBe(true);
    expect(ability.can('create', 'AcademicPeriod')).toBe(false);

    expect(
      ability.can('read', subject('Employee', { userId: 'user-1' })),
    ).toBe(true);
    expect(
      ability.can('read', subject('Employee', { userId: 'user-2' })),
    ).toBe(false);

    expect(
      ability.can('revoke', subject('Document', { recipientId: 'user-1' })),
    ).toBe(true);
    expect(
      ability.can('revoke', subject('Document', { recipientId: 'user-2' })),
    ).toBe(false);

    expect(
      ability.can('update', subject('User', { id: 'user-1' })),
    ).toBe(true);
    expect(
      ability.can('update', subject('User', { id: 'user-2' })),
    ).toBe(false);
    expect(
      ability.can('linkEmployee', subject('User', { id: 'user-1', roles: [ValidRoles.user] })),
    ).toBe(true);
    expect(ability.can('updateRole', 'User')).toBe(false);
  });

  it('grants admin full operational management while protecting self-demotion and super-admin accounts', () => {
    const admin = { id: 'admin-1', roles: [ValidRoles.admin] };
    const ability = factory.createForUser(admin);

    expect(ability.can('manage', 'AcademicPeriod')).toBe(true);
    expect(ability.can('manage', 'InstitutionSettings')).toBe(true);
    expect(ability.can('manage', 'Employee')).toBe(true);
    expect(ability.can('manage', 'Document')).toBe(true);
    expect(ability.can('manage', 'Seed')).toBe(true);

    // Can update/promote normal user
    expect(
      ability.can(
        'updateRole',
        subject('User', { id: 'user-1', roles: ['user'] }),
      ),
    ).toBe(true);

    // Cannot change own roles
    expect(
      ability.can(
        'updateRole',
        subject('User', { id: 'admin-1', roles: ['admin'] }),
      ),
    ).toBe(false);

    // Cannot mutate or change roles of a super-admin
    expect(
      ability.can(
        'update',
        subject('User', {
          id: 'super-1',
          roles: [ValidRoles.superAdmin],
        }),
      ),
    ).toBe(false);
    expect(
      ability.can(
        'updateRole',
        subject('User', {
          id: 'super-1',
          roles: [ValidRoles.superAdmin],
        }),
      ),
    ).toBe(false);
  });

  it('inherits full admin rights for super-admin, allows self profile update, and blocks employee link or role change', () => {
    const superAdmin = { id: 'super-1', roles: [ValidRoles.superAdmin] };
    const ability = factory.createForUser(superAdmin);

    expect(ability.can('manage', 'AcademicPeriod')).toBe(true);
    expect(ability.can('manage', 'Document')).toBe(true);
    expect(
      ability.can(
        'update',
        subject('User', {
          id: 'super-1',
          roles: [ValidRoles.superAdmin],
        }),
      ),
    ).toBe(true);
    expect(
      ability.can(
        'updateRole',
        subject('User', {
          id: 'super-1',
          roles: [ValidRoles.superAdmin],
        }),
      ),
    ).toBe(false);
    expect(
      ability.can(
        'create',
        subject('Employee', { userId: 'super-1' }),
      ),
    ).toBe(false);
    expect(
      ability.can(
        'linkEmployee',
        subject('User', { id: 'super-1', roles: [ValidRoles.superAdmin] }),
      ),
    ).toBe(false);
  });

  it('round-trips packed rules into an identical client ability instance', () => {
    const admin = { id: 'admin-1', roles: [ValidRoles.admin] };
    const packed = factory.packRulesForUser(admin);
    const hydrated = createMongoAbility<AppAbility>(unpackRules(packed));

    expect(hydrated.can('manage', 'AcademicPeriod')).toBe(true);
    expect(
      hydrated.can(
        'update',
        subject('User', {
          id: 'super-1',
          roles: [ValidRoles.superAdmin],
        }),
      ),
    ).toBe(false);
  });
});
