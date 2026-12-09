import { NextResponse } from "next/server";
import { PostContentData, PARKING_FLOOR_ENDPOINTS } from "../../../../lib/apiFunctions";
import { badRequest, isNonEmptyString, readJsonBody } from "../../../../helpers/apiRouteHelpers";

// /api/ValetParking/properties/floors/get-by-property
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body || !isNonEmptyString(body.propertyId)) {
    return badRequest("propertyId is required.");
  }

  const result = await PostContentData(PARKING_FLOOR_ENDPOINTS.FLOORS_GET_BY_PROPERTY, {
    propertyId: body.propertyId,
    includeInactive: body.includeInactive === true,
  });

  return NextResponse.json({ result });
}
