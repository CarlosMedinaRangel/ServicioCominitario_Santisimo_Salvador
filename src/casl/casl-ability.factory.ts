import { Injectable } from '@nestjs/common';
import {
  AbilityBuilder,
  ForcedSubject,
  MongoAbility,
  createMongoAbility,
} from '@casl/ability';
import { PackRule, packRules } from '@casl/ability/extra';
import { User } from '../auth/entities/auth.entity';
import {
  ValidRoles,
  hasAdminAccess,
  isSuperUserRole,
} from '../auth/interfaces/valid-roles';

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
  | 'updateRole';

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

export type AppSubjectName =
  | 'all'
  | 'Employee'
  | 'AcademicPeriod'
  | 'Document'
  | 'User'
  | 'Seed';

export type AppSubject =
  | AppSubjectName
  | (ForcedSubject<'Employee'> & EmployeeSubject)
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
    can(['read', 'create', 'revoke'], 'Document', { recipientId: user.id });
    can(['read', 'update'], 'User', { id: user.id });

    // ── Privilegios administrativos (admin y super-user por herencia) ────────
    if (hasAdminAccess(roles)) {
      can('manage', ['Employee', 'AcademicPeriod', 'Document', 'Seed']);
      can(['create', 'read', 'update', 'updateRole'], 'User');

      // Ningún usuario (incluido admin) puede degradar sus propios roles por HTTP
      cannot('updateRole', 'User', { id: user.id });

      // Protección del Administrador del Sistema frente a otros administradores
      if (!isSuperUserRole(roles)) {
        cannot(['update', 'delete', 'updateRole'], 'User', {
          roles: { $in: [ValidRoles.superUser] },
        });
      } else {
        // El super-user tampoco puede tener ficha laboral vinculada ni perder su rol por HTTP
        cannot('updateRole', 'User', {
          roles: { $in: [ValidRoles.superUser] },
        });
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
