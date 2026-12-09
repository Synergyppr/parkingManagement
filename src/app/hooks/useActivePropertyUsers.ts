"use client";

import { useEffect, useState } from "react";
import type { PropertyUserOption, UserForm } from "../types";
import { formatEmployeeName, isSystemAccount } from "../helpers/userHelpers";

// Loads the active users of a property (GetAllAppUsersByPropertyId) as
// dropdown options sorted by name. Only fetches while `enabled` is true, so
// callers can gate it by role.
export function useActivePropertyUsers(propertyId: string | null | undefined, enabled: boolean) {
  const [users, setUsers] = useState<PropertyUserOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !propertyId) {
      setUsers([]);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetch("/api/users/getUsersByProperty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const list = (data?.result?.data as UserForm[] | undefined) ?? [];
        setUsers(
          list
            .filter((user) => user.id && user.isActive && !isSystemAccount(user))
            .map((user) => ({ id: user.id as string, name: formatEmployeeName(user) }))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      })
      .catch((error) => {
        console.error("Error fetching property users:", error);
        if (!cancelled) setUsers([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [propertyId, enabled]);

  return { users, loading };
}
