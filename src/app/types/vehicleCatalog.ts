import { CarBrand, DropdownOption } from "./index";

// Vehicle catalog (brands/models/types/colors) — global across all properties.

export type CatalogField = "brand" | "model" | "type" | "color";

/**
 * - matched:           already existed in the catalog
 * - created:           did not exist and was auto-created
 * - needsConfirmation: did not exist, recognition confidence too low to auto-create
 * - notDetected:       recognition returned nothing for this field
 * - failed:            creation was attempted but the backend rejected it
 */
export type CatalogResolutionStatus =
  | "matched"
  | "created"
  | "needsConfirmation"
  | "notDetected"
  | "failed";

export interface CatalogFieldResolution {
  status: CatalogResolutionStatus;
  id: number | null;
  /** Catalog name (existing or newly created) or the cleaned detected name */
  name: string;
}

export interface VehicleCatalog {
  carBrands: CarBrand[];
  vehicleTypes: DropdownOption[];
  vehicleColors: DropdownOption[];
}

export interface CatalogResolveRequest {
  detected: Record<CatalogField, string>;
  confidence: {
    brand: number | null;
    model: number | null;
    type: number | null;
  };
  brandUncertain: boolean;
  /** Fields the employee explicitly confirmed — created regardless of confidence */
  confirmedFields?: CatalogField[];
}

export interface CatalogResolveResponse {
  status: "200" | "400" | "500";
  message?: string;
  resolutions?: Record<CatalogField, CatalogFieldResolution>;
  /** Fresh catalog after any creations — null when it could not be fetched */
  catalog?: VehicleCatalog | null;
}
