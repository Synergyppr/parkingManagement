import { NextResponse } from "next/server";
import { resolveVehicleCatalog } from "../../../lib/vehicleCatalogResolver";
import { MAX_CATALOG_NAME_LENGTH } from "../../../helpers/catalogMatching";
import {
  CatalogField,
  CatalogResolveRequest,
  CatalogResolveResponse,
} from "../../../types/vehicleCatalog";

const CATALOG_FIELDS: CatalogField[] = ["brand", "model", "type", "color"];

// Raw recognition output can be longer than a catalog name; it is cleaned/truncated later
const MAX_DETECTED_LENGTH = MAX_CATALOG_NAME_LENGTH * 2;

const toConfidence = (value: unknown): number | null =>
  typeof value === "number" && value >= 0 && value <= 1 ? value : null;

const parseRequest = (body: unknown): CatalogResolveRequest | null => {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const detected = b.detected as Record<string, unknown> | undefined;
  const confidence = (b.confidence ?? {}) as Record<string, unknown>;

  if (!detected || typeof detected !== "object") return null;

  const parsedDetected = {} as Record<CatalogField, string>;
  for (const field of CATALOG_FIELDS) {
    const value = detected[field] ?? "";
    if (typeof value !== "string" || value.length > MAX_DETECTED_LENGTH) {
      return null;
    }
    parsedDetected[field] = value;
  }

  const confirmedFields = Array.isArray(b.confirmedFields)
    ? (b.confirmedFields.filter((f) =>
        CATALOG_FIELDS.includes(f as CatalogField)
      ) as CatalogField[])
    : [];

  return {
    detected: parsedDetected,
    confidence: {
      brand: toConfidence(confidence.brand),
      model: toConfidence(confidence.model),
      type: toConfidence(confidence.type),
    },
    brandUncertain: b.brandUncertain === true,
    confirmedFields,
  };
};

// Resolves recognized brand/model/type/color against the vehicle catalog,
// auto-creating missing entries (see lib/vehicleCatalogResolver).
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }

  const request = parseRequest(body);
  if (!request) {
    return NextResponse.json<CatalogResolveResponse>(
      { status: "400", message: "Invalid recognition payload." },
      { status: 400 }
    );
  }

  try {
    const { resolutions, catalog } = await resolveVehicleCatalog(request);
    return NextResponse.json<CatalogResolveResponse>({
      status: "200",
      resolutions,
      catalog,
    });
  } catch (error) {
    console.error("[VehicleCatalog] Resolve failed:", error);
    return NextResponse.json<CatalogResolveResponse>(
      { status: "500", message: "Could not resolve the vehicle catalog." },
      { status: 500 }
    );
  }
}
