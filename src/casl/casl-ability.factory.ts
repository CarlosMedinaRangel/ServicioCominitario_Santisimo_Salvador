import { Injectable } from '@nestjs/common';
import {
  AbilityBuilder,
  ForcedSubject,
  MongoAbility,
  createMongoAbility,
} from '@casl/ability';
import { PackRule, packRules } from '@casl/ability/extra';
import { User } from '../auth/entities/auth.entity';
import { ValidRoles } from '../auth/interfaces/valid-roles';

function isAdminRoleList(roles?: readonly string[] | null): boolean {
  if (!roles?.length) return false;
  return (
    roles.includes(ValidRoles.admin) || roles.includes(ValidRoles.superAdmin)
  );
}

function isSuperAdminRoleList(roles?: readonly string[] | null): boolean {
  return Boolean(roles?.includes(ValidRoles.superAdmin));
}

export type AppAction =
  | 'manage'
  | 'list'
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'verify'
  | 'revoke'
  | 'restore'
  | 'updateRole'
  | 'linkEmployee';

export interface EmployeeSubject {
  userId: string;
}

export interface DocumentSubject {
  recipientId: string;
}

export interface UserSubject {
  id: string;
  roles?: string[];
}

export interface PayrollSnapshotSubject {
  employeeId: string;
}

export type AppSubjectName =
  | 'all'
  | 'Employee'
  | 'AcademicPeriod'
  | 'AvecCatalog'
  | 'InstitutionSettings'
  | 'PayrollImport'
  | 'PayrollSnapshot'
  | 'Document'
  | 'User'
  | 'Seed';

export type AppSubject =
  | AppSubjectName
  | (ForcedSubject<'Employee'> & EmployeeSubject)
  | (ForcedSubject<'PayrollSnapshot'> & PayrollSnapshotSubject)
  | (ForcedSubject<'Document'> & DocumentSubject)
  | (ForcedSubject<'User'> & UserSubject);

export type AppAbility = MongoAbility<[AppAction, AppSubject]>;

type PolicyContextUser = Pick<User, 'id' | 'roles'> & { isActive?: boolean };

/**
 * Single source of truth for RBAC + ABAC authorization rules across Backend and Frontend.
 */
@Injectable()
export class CaslAbilityFactory {
  createForUser(user?: PolicyContextUser | null): AppAbility {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(
      createMongoAbility,
    );

    if (!user) {
      return build();
    }

    const roles = user.roles ?? [];

    // ── Reglas base para cualquier usuario autenticado (empleado estándar) ───
    can('read', 'AcademicPeriod');
    can('read', 'Employee', { userId: user.id });
    can('read', 'PayrollSnapshot', { employeeId: user.id });
    can(['read', 'create', 'revoke'], 'Document', { recipientId: user.id });
    can(['read', 'update'], 'User', { id: user.id });
    if (!isSuperAdminRoleList(roles)) {
      can('linkEmployee', 'User', { id: user.id });
    }

    // ── Privilegios administrativos (admin y super-admin por herencia) ────────
    if (isAdminRoleList(roles)) {
      can('manage', [
        'Employee',
        'AcademicPeriod',
        'AvecCatalog',
        'InstitutionSettings',
        'PayrollImport',
        'PayrollSnapshot',
        'Document',
        'Seed',
      ]);
      can(['create', 'read', 'update', 'updateRole'], 'User');

      // Ningún usuario (incluido admin) puede degradar sus propios roles por HTTP
      cannot('updateRole', 'User', { id: user.id });

      // Protección del Administrador del Sistema frente a otros administradores
      if (!isSuperAdminRoleList(roles)) {
        cannot(['update', 'delete', 'updateRole'], 'User', {
          roles: { $in: [ValidRoles.superAdmin] },
        });
      } else {
        // El super-admin tampoco puede tener ficha laboral vinculada ni perder su rol por HTTP
        cannot('updateRole', 'User', {
          roles: { $in: [ValidRoles.superAdmin] },
        });
        cannot('linkEmployee', 'User');
        cannot('create', 'Employee', { userId: user.id });
      }
    }

    return build();
  }

  /**
   * Serializes the authenticated user's evaluated rules for client-side UI hydration.
   */
  packRulesForUser(
    user?: PolicyContextUser | null,
  ): PackRule<AppAbility['rules'][number]>[] {
    const ability = this.createForUser(user);
    return packRules(ability.rules);
  }
}
