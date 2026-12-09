import { NextResponse } from "next/server";
import { PostContentData, PARKING_FLOOR_ENDPOINTS } from "../../../../lib/apiFunctions";
import {
  badRequest,
  isNonEmptyString,
  isNonNegativeInteger,
  readJsonBody,
} from "../../../../helpers/apiRouteHelpers";

// /api/ValetParking/properties/floors/create
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body || !isNonEmptyString(body.propertyId)) {
    return badRequest("propertyId is required.");
  }
  if (!isNonEmptyString(body.name)) {
    return badRequest("Floor name is required.");
  }
  if (!isNonNegativeInteger(body.displayOrder)) {
    return badRequest("displayOrder must be a whole number of 0 or more.");
  }

  const result = await PostContentData(PARKING_FLOOR_ENDPOINTS.FLOORS_CREATE, {
    propertyId: body.propertyId,
    name: body.name.trim(),
    displayOrder: body.displayOrder,
  });

  return NextResponse.json({ result });
}
