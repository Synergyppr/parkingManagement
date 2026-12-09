"use client";

import { useCallback, useEffect, useState } from "react";
import type { ApiEnvelope, ParkingFloor, ParkingFloorInput } from "../types";

const FLOOR_ROUTES = {
  GET_BY_PROPERTY: "/api/properties/floors/getByProperty",
  CREATE: "/api/properties/floors/create",
  UPDATE: "/api/properties/floors/update",
  DELETE: "/api/properties/floors/delete",
} as const;

export interface FloorActionResult {
  ok: boolean;
  message?: string;
}

const isSuccess = (status: unknown) => String(status) === "200";

const sortFloors = (floors: ParkingFloor[]) =>
  [...floors].sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));

async function postFloorRoute<T>(route: string, body: Record<string, unknown>): Promise<ApiEnvelope<T>> {
  const res = await fetch(route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  return (json?.result ?? {}) as ApiEnvelope<T>;
}

// CRUD for the parking floors of a multi-level property. Inactive floors are
// included so admins can re-activate them.
export function useParkingFloors(propertyId: string | undefined | null) {
  const [floors, setFloors] = useState<ParkingFloor[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadFloors = useCallback(async () => {
    if (!propertyId) {
      setFloors([]);
      return;
    }
    setLoading(true);
    try {
      const result = await postFloorRoute<ParkingFloor[]>(FLOOR_ROUTES.GET_BY_PROPERTY, {
        propertyId,
        includeInactive: true,
      });
      setFloors(isSuccess(result.status) ? sortFloors(result.data ?? []) : []);
    } catch (error) {
      console.error("Error loading parking floors:", error);
      setFloors([]);
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    loadFloors();
  }, [loadFloors]);

  const runMutation = useCallback(
    async (route: string, body: Record<string, unknown>): Promise<FloorActionResult> => {
      if (!propertyId) return { ok: false, message: "Save the property before adding floors." };
      setSaving(true);
      try {
        const result = await postFloorRoute<unknown>(route, { propertyId, ...body });
        if (!isSuccess(result.status)) {
          return { ok: false, message: result.message || "The request could not be completed." };
        }
        await loadFloors();
        return { ok: true };
      } catch (error) {
        console.error("Parking floor request failed:", error);
        return { ok: false, message: "Something went wrong. Please try again." };
      } finally {
        setSaving(false);
      }
    },
    [propertyId, loadFloors]
  );

  const saveFloor = useCallback(
    (input: ParkingFloorInput) =>
      input.id
        ? runMutation(FLOOR_ROUTES.UPDATE, {
            id: input.id,
            name: input.name.trim(),
            displayOrder: input.displayOrder,
            isActive: input.isActive ?? true,
          })
        : runMutation(FLOOR_ROUTES.CREATE, {
            name: input.name.trim(),
            displayOrder: input.displayOrder,
          }),
    [runMutation]
  );

  const toggleFloorActive = useCallback(
    (floor: ParkingFloor) =>
      runMutation(FLOOR_ROUTES.UPDATE, {
        id: floor.id,
        name: floor.name,
        displayOrder: floor.displayOrder,
        isActive: !floor.isActive,
      }),
    [runMutation]
  );

  const deleteFloor = useCallback(
    (floorId: string) => runMutation(FLOOR_ROUTES.DELETE, { id: floorId }),
    [runMutation]
  );

  // Next free display order, so new floors land at the end by default
  const nextDisplayOrder = floors.length
    ? Math.max(...floors.map((floor) => floor.displayOrder)) + 1
    : 1;

  return {
    floors,
    loading,
    saving,
    nextDisplayOrder,
    saveFloor,
    toggleFloorActive,
    deleteFloor,
    reloadFloors: loadFloors,
  };
}
