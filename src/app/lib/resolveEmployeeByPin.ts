import { PostContentData } from "./apiFunctions";
import type { UserForm } from "../types";
import { formatEmployeeName } from "../helpers/userHelpers";

// Resolves the employee who entered a PIN at a property. The logged-in account
// (e.g. "cocadmin") only opens the session; the PIN identifies who actually
// performed the action. Returns null when the PIN can't be matched.
//
// The users-by-property list omits PINs, so each active user's detail
// (GetAppUserById, which includes the PIN) is fetched in parallel to match it.
export async function resolveEmployeeNameByPin(
  propertyId: string | undefined,
  pin: string | undefined
): Promise<string | null> {
  if (!propertyId || !pin) return null;

  try {
    const listResponse = await PostContentData("Get All App Users By Property", { propertyId });
    const users = ((listResponse?.data as UserForm[] | undefined) ?? []).filter(
      (user) => user.id && user.isActive !== false
    );

    const details = await Promise.all(
      users.map(async (user) => {
        try {
          const detail = await PostContentData("Get App User By ID", { id: user.id });
          return (detail?.data as UserForm | undefined) ?? null;
        } catch {
          return null;
        }
      })
    );

    const match = details.find((user) => user && String(user.pin) === String(pin));
    return match ? formatEmployeeName(match) : null;
  } catch (error) {
    console.error("Error resolving employee by PIN:", error);
    return null;
  }
}
