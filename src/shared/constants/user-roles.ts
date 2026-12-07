export const USER_ROLES = ['user', 'partner', 'manager', 'admin', 'superadmin'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_PANEL_ROLES: UserRole[] = ['manager', 'admin', 'superadmin'];
export const ECOMMERCE_ADMIN_ROLES: UserRole[] = ['admin', 'superadmin'];
export const PARTNER_CABINET_ROLES: UserRole[] = ['partner', 'admin', 'superadmin'];
export const SUPER_ADMIN_ROLE: UserRole = 'superadmin';

export function isUserRole(value: string | undefined): value is UserRole {
  return USER_ROLES.includes(value as UserRole);
}
