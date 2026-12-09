import type { UserForm } from "../types";

// Human-readable name for an app user: fullName, then first + last, then userName.
export const formatEmployeeName = (user: UserForm): string => {
  const composed = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return user.fullName?.trim() || composed || user.userName;
};

// System/shared accounts (e.g. "250admin", "cocusers") are not real employees
// and must never be offered as the employee handling a vehicle.
const SYSTEM_ACCOUNT_TERMS = ["admin", "users"] as const;

export const isSystemAccount = (user: UserForm): boolean => {
  const haystack = [user.userName, formatEmployeeName(user)].join(" ").toLowerCase();
  return SYSTEM_ACCOUNT_TERMS.some((term) => haystack.includes(term));
};
