import { NextResponse } from "next/server";
import { PostContentData, PARKING_FLOOR_ENDPOINTS } from "../../../../lib/apiFunctions";
import {
  badRequest,
  isNonEmptyString,
  isNonNegativeInteger,
  readJsonBody,
} from "../../../../helpers/apiRouteHelpers";

// /api/ValetParking/properties/floors/update
export async function POST(req: Request) {
  const body = await readJsonBody(req);
  if (!body || !isNonEmptyString(body.propertyId) || !isNonEmptyString(body.id)) {
    return badRequest("propertyId and id are required.");
  }
  if (!isNonEmptyString(body.name)) {
    return badRequest("Floor name is required.");
  }
  if (!isNonNegativeInteger(body.displayOrder)) {
    return badRequest("displayOrder must be a whole number of 0 or more.");
  }
  if (typeof body.isActive !== "boolean") {
    return badRequest("isActive must be a boolean.");
  }

  const result = await PostContentData(PARKING_FLOOR_ENDPOINTS.FLOORS_UPDATE, {
    propertyId: body.propertyId,
    id: body.id,
    name: body.name.trim(),
    displayOrder: body.displayOrder,
    isActive: body.isActive,
  });

  return NextResponse.json({ result });
}
