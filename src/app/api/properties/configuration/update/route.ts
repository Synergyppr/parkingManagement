import { NextResponse } from "next/server";
import { PostContentData, PARKING_FLOOR_ENDPOINTS } from "../../../../lib/apiFunctions";
import { badRequest, isNonEmptyString, readJsonBody } from "../../../../helpers/apiRouteHelpers";

// /api/ValetParking/properties/configuration/update
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body || !isNonEmptyString(body.propertyId)) {
    return badRequest("propertyId is required.");
  }
  if (typeof body.isMultiLevelParking !== "boolean") {
    return badRequest("isMultiLevelParking must be a boolean.");
  }

  const result = await PostContentData(PARKING_FLOOR_ENDPOINTS.CONFIGURATION_UPDATE, {
    propertyId: body.propertyId,
    isMultiLevelParking: body.isMultiLevelParking,
  });

  return NextResponse.json({ result });
}
