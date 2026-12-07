// Server-side: resolves vehicle recognition results against the global vehicle
// catalog and auto-creates entries that don't exist yet.
//
// Backend constraints this works around:
// - Create endpoints do NOT return the new id → the catalog is re-fetched after
//   each create and the id is found by name.
// - Brand and model cannot be created in one call → brand first, then model.
//
// Call budget: 1 initial fetch + at most 2 create/re-fetch rounds:
//   Round 1: brand, type, color (independent → parallel) → re-fetch
//   Round 2: model (needs the brand id)                   → re-fetch

import { GetContentData, PostContentData } from "./apiFunctions";
import { cleanCatalogName, matchCatalogEntry } from "../helpers/catalogMatching";
import { CarBrand, DropdownOption } from "../types";
import {
  CatalogField,
  CatalogFieldResolution,
  CatalogResolveRequest,
  VehicleCatalog,
} from "../types/vehicleCatalog";

/** Minimum recognition confidence (0–1) to auto-create without confirmation */
export const AUTO_CREATE_CONFIDENCE: Record<
  Exclude<CatalogField, "color">,
  number
> = {
  brand: 0.85,
  model: 0.75,
  type: 0.75,
};

const ENDPOINTS = {
  dropdownData: "Get Vehicle Dropdown Data",
  brandsAndModels: "Create Or Update Brands And Models",
  types: "Create Or Update Vehicle Types",
  colors: "Create Or Update Vehicle Colors",
} as const;

const isOkStatus = (status: unknown) => String(status) === "200";

// ─── Backend access ──────────────────────────────────────────────

export const fetchVehicleCatalog = async (): Promise<VehicleCatalog | null> => {
  const response = (await GetContentData(
    ENDPOINTS.dropdownData
  )) as unknown as {
    status?: string | number;
    data?: Partial<VehicleCatalog>;
  };

  if (!isOkStatus(response?.status) || !response?.data) return null;

  return {
    carBrands: response.data.carBrands || [],
    vehicleTypes: response.data.vehicleTypes || [],
    vehicleColors: response.data.vehicleColors || [],
  };
};

const postCreate = async (
  endpointName: string,
  body: unknown
): Promise<boolean> => {
  const response = await PostContentData(
    endpointName,
    body as Record<string, unknown>
  );
  return isOkStatus(response?.status);
};

const createBrand = (name: string) =>
  postCreate(ENDPOINTS.brandsAndModels, [{ id: 0, name, isActive: true }]);

const createModel = (brand: DropdownOption, name: string) =>
  postCreate(ENDPOINTS.brandsAndModels, [
    {
      id: brand.id,
      name: brand.name,
      isActive: true,
      models: [{ id: 0, name, isActive: true }],
    },
  ]);

const createType = (name: string) =>
  postCreate(ENDPOINTS.types, { id: 0, name, isActive: true });

const createColor = (name: string) =>
  postCreate(ENDPOINTS.colors, { id: 0, name, isActive: true });

// ─── Resolution helpers ──────────────────────────────────────────

const matched = (entry: DropdownOption): CatalogFieldResolution => ({
  status: "matched",
  id: Number(entry.id),
  name: entry.name,
});

const unresolved = (
  status: CatalogFieldResolution["status"],
  name: string
): CatalogFieldResolution => ({ status, id: null, name });

/** After a create + re-fetch, look the entry up by name to get its id */
const afterCreate = (
  created: boolean,
  name: string,
  entries: DropdownOption[] | undefined
): CatalogFieldResolution => {
  const entry = created ? matchCatalogEntry(name, entries) : null;
  return entry
    ? { status: "created", id: Number(entry.id), name: entry.name }
    : unresolved("failed", name);
};

const canAutoCreate = (
  field: CatalogField,
  request: CatalogResolveRequest
): boolean => {
  if (request.confirmedFields?.includes(field)) return true;

  switch (field) {
    case "brand":
      return (
        !request.brandUncertain &&
        (request.confidence.brand ?? 0) >= AUTO_CREATE_CONFIDENCE.brand
      );
    case "model":
      return (request.confidence.model ?? 0) >= AUTO_CREATE_CONFIDENCE.model;
    case "type":
      return (request.confidence.type ?? 0) >= AUTO_CREATE_CONFIDENCE.type;
    case "color":
      // Recognition returns colors from a fixed vocabulary without a confidence score
      return true;
  }
};

const findBrand = (catalog: VehicleCatalog, name: string): CarBrand | null =>
  matchCatalogEntry(name, catalog.carBrands);

// ─── Main flow ───────────────────────────────────────────────────

export const resolveVehicleCatalog = async (
  request: CatalogResolveRequest
): Promise<{
  resolutions: Record<CatalogField, CatalogFieldResolution>;
  catalog: VehicleCatalog | null;
}> => {
  const names: Record<CatalogField, string> = {
    brand: cleanCatalogName(request.detected.brand),
    model: cleanCatalogName(request.detected.model),
    type: cleanCatalogName(request.detected.type),
    color: cleanCatalogName(request.detected.color),
  };

  const resolutions: Record<CatalogField, CatalogFieldResolution> = {
    brand: unresolved("notDetected", names.brand),
    model: unresolved("notDetected", names.model),
    type: unresolved("notDetected", names.type),
    color: unresolved("notDetected", names.color),
  };

  let catalog = await fetchVehicleCatalog();
  if (!catalog) {
    (Object.keys(resolutions) as CatalogField[]).forEach((f) => {
      if (names[f]) resolutions[f] = unresolved("failed", names[f]);
    });
    return { resolutions, catalog: null };
  }

  // ── Match what already exists ──
  const existingBrand = names.brand ? findBrand(catalog, names.brand) : null;
  const existingType = names.type
    ? matchCatalogEntry(names.type, catalog.vehicleTypes)
    : null;
  const existingColor = names.color
    ? matchCatalogEntry(names.color, catalog.vehicleColors)
    : null;

  if (existingBrand) resolutions.brand = matched(existingBrand);
  if (existingType) resolutions.type = matched(existingType);
  if (existingColor) resolutions.color = matched(existingColor);

  // ── Round 1: brand, type, color (independent of each other) ──
  const shouldCreate = (field: CatalogField, exists: boolean) => {
    if (!names[field] || exists) return false;
    if (canAutoCreate(field, request)) return true;
    resolutions[field] = unresolved("needsConfirmation", names[field]);
    return false;
  };

  const createBrandNow = shouldCreate("brand", !!existingBrand);
  const createTypeNow = shouldCreate("type", !!existingType);
  const createColorNow = shouldCreate("color", !!existingColor);

  if (createBrandNow || createTypeNow || createColorNow) {
    const [brandOk, typeOk, colorOk] = await Promise.all([
      createBrandNow ? createBrand(names.brand) : Promise.resolve(false),
      createTypeNow ? createType(names.type) : Promise.resolve(false),
      createColorNow ? createColor(names.color) : Promise.resolve(false),
    ]);

    catalog = (await fetchVehicleCatalog()) ?? catalog;

    if (createBrandNow)
      resolutions.brand = afterCreate(brandOk, names.brand, catalog.carBrands);
    if (createTypeNow)
      resolutions.type = afterCreate(typeOk, names.type, catalog.vehicleTypes);
    if (createColorNow)
      resolutions.color = afterCreate(colorOk, names.color, catalog.vehicleColors);
  }

  // ── Round 2: model (requires a resolved brand) ──
  const brand =
    resolutions.brand.id !== null
      ? catalog.carBrands.find((b) => Number(b.id) === resolutions.brand.id) ??
        null
      : null;

  if (names.model && brand) {
    const existingModel = matchCatalogEntry(names.model, brand.models);

    if (existingModel) {
      resolutions.model = matched(existingModel);
    } else if (shouldCreate("model", false)) {
      const modelOk = await createModel(brand, names.model);
      catalog = (await fetchVehicleCatalog()) ?? catalog;

      const refreshedBrand = catalog.carBrands.find(
        (b) => Number(b.id) === Number(brand.id)
      );
      resolutions.model = afterCreate(
        modelOk,
        names.model,
        refreshedBrand?.models
      );
    }
  } else if (names.model) {
    // A model can't exist without its brand — it follows the brand's outcome
    resolutions.model = unresolved(
      resolutions.brand.status === "needsConfirmation"
        ? "needsConfirmation"
        : "failed",
      names.model
    );
  }

  return { resolutions, catalog };
};
