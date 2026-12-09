import { NextResponse } from "next/server";
import { PostContentData, PARKING_FLOOR_ENDPOINTS } from "../../../../lib/apiFunctions";
import { badRequest, isNonEmptyString, readJsonBody } from "../../../../helpers/apiRouteHelpers";

// /api/ValetParking/properties/configuration/get
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body || !isNonEmptyString(body.propertyId)) {
    return badRequest("propertyId is required.");
  }

  const result = await PostContentData(PARKING_FLOOR_ENDPOINTS.CONFIGURATION_GET, {
    propertyId: body.propertyId,
  });

  return NextResponse.json({ result });
}
