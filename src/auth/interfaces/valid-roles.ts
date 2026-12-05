export enum ValidRoles {
  admin = 'admin',
  superUser = 'super-user',
  user = 'user',
}

/** Checks whether roles grant administrative privileges (`admin` or `super-user`). */
export function hasAdminAccess(roles?: readonly string[] | null): boolean {
  if (!roles?.length) return false;
  return (
    roles.includes(ValidRoles.admin) || roles.includes(ValidRoles.superUser)
  );
}

/** Checks whether roles belong to the canonical System Admin (`super-user`). */
export function isSuperUserRole(roles?: readonly string[] | null): boolean {
  return Boolean(roles?.includes(ValidRoles.superUser));
}
