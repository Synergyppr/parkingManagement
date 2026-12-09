import { NextResponse } from "next/server";

// Shared input validation for API routes. Responses keep the `{ result }`
// envelope the client already reads (`result.result.status`).

export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

export const isNonNegativeInteger = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0;

export const badRequest = (message: string) =>
  NextResponse.json({ result: { status: "400", message } }, { status: 400 });

// Parses a JSON body, returning null instead of throwing on malformed input.
export const readJsonBody = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
