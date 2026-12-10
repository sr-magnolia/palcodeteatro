/**
 * GET /api/travel?destination=<city or country> (auth optional)
 *
 * Productions now running outside the caller's origin country. With
 * `destination`, only productions in that city/country are returned.
 * Response: TravelData (see lib/travel.ts)
 */
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { MAX_DESTINATION_LENGTH, getTravelBillboard } from "@/lib/travel";
import { ensureUser } from "@/lib/users";

export async function GET(request: NextRequest) {
  try {
    const destination = request.nextUrl.searchParams.get("destination");
    if (destination !== null && destination.length > MAX_DESTINATION_LENGTH) {
      throw new HttpError(400, `"destination" must be at most ${MAX_DESTINATION_LENGTH} characters.`);
    }
    const cognito = await getCurrentUser(request);
    const user = cognito ? await ensureUser(cognito) : null;
    return Response.json(await getTravelBillboard(user?.origin_country ?? null, destination));
  } catch (err) {
    return errorResponse(err);
  }
}
