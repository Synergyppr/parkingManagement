import type { UserForm } from "../types";

// The Login response carries no role (only token + properties), so the
// logged-in account's role is looked up in the property's user list
// (GetAllAppUsersByPropertyId), matching by userName. Returns null when the
// account can't be found or the request fails.
export async function resolveUserRole(
  propertyId: string,
  userName: string
): Promise<string | null> {
  try {
    const res = await fetch("/api/users/getUsersByProperty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId }),
    });
    const data = await res.json();
    const users = (data?.result?.data as UserForm[] | undefined) ?? [];
    const target = userName.trim().toLowerCase();
    const match = users.find((user) => user.userName?.trim().toLowerCase() === target);
    return match?.role !== undefined && match?.role !== null ? String(match.role) : null;
  } catch (error) {
    console.error("Error resolving user role:", error);
    return null;
  }
}
