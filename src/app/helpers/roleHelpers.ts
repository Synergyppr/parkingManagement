// Role values the backend may return for admin-level accounts
// ("Admin" by name, 1 by numeric id, plus SuperAdmin).
const ADMIN_ROLES = ["admin", "1", "superadmin"] as const;

export const isAdminRole = (role?: string | number | null): boolean =>
  role !== null &&
  role !== undefined &&
  (ADMIN_ROLES as readonly string[]).includes(String(role).trim().toLowerCase());
