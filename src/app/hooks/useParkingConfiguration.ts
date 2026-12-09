"use client";

import { useEffect, useState } from "react";
import type { ApiEnvelope, ParkingFloor, PropertyParkingConfiguration } from "../types";

const CONFIGURATION_ROUTE = "/api/properties/configuration/get";

// Reads whether the property is multi-level and its active floors (sorted by
// displayOrder) in one call. Single-level properties — or any failure,
// e.g. the endpoint not deployed in the current environment — resolve to
// `isMultiLevelParking: false`, so the check-in flow stays unchanged.
export function useParkingConfiguration(propertyId: string | null | undefined) {
  const [isMultiLevelParking, setIsMultiLevelParking] = useState(false);
  const [activeFloors, setActiveFloors] = useState<ParkingFloor[]>([]);

  useEffect(() => {
    setIsMultiLevelParking(false);
    setActiveFloors([]);
    if (!propertyId) return;

    let cancelled = false;

    fetch(CONFIGURATION_ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ propertyId }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const result = (json?.result ?? {}) as ApiEnvelope<PropertyParkingConfiguration>;
        const config = String(result.status) === "200" ? result.data : undefined;
        if (!config?.isMultiLevelParking) return;

        setIsMultiLevelParking(true);
        setActiveFloors(
          (config.parkingFloors ?? [])
            .filter((floor) => floor.isActive)
            .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
        );
      })
      .catch((error) => console.error("Error loading parking configuration:", error));

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  return { isMultiLevelParking, activeFloors };
}
