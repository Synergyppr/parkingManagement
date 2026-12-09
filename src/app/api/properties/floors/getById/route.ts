import { NextResponse } from "next/server";
import { PostContentData, PARKING_FLOOR_ENDPOINTS } from "../../../../lib/apiFunctions";
import { badRequest, isNonEmptyString, readJsonBody } from "../../../../helpers/apiRouteHelpers";

// /api/ValetParking/properties/floors/get-by-id
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body || !isNonEmptyString(body.propertyId) || !isNonEmptyString(body.id)) {
    return badRequest("propertyId and id are required.");
  }

  const result = await PostContentData(PARKING_FLOOR_ENDPOINTS.FLOORS_GET_BY_ID, {
    propertyId: body.propertyId,
    id: body.id,
  });

  return NextResponse.json({ result });
}
