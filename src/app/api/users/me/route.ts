/**
 * GET /api/users/me
 *   Returns the caller's profile, creating the `users` row on first use.
 *   Response: { id, username, display_name, first_name, last_name }
 *
 * PATCH /api/users/me
 *   Updates the caller's first_name, last_name and/or username.
 *   Body: at least one of { first_name, last_name, username }
 *   200 -> same shape as GET; 400 -> { error, fields? }; 401; 409 (username taken)
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { errorResponse, HttpError, readJsonObject } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { applyProfileUpdate, validateProfileUpdate } from "@/lib/user-profile-logic";
import { ensureUser } from "@/lib/users";

type ProfileRecord = {
  id: number;
  username: string | null;
  display_name: string;
  first_name: string | null;
  last_name: string | null;
};

function toResponseBody(user: ProfileRecord) {
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    first_name: user.first_name,
    last_name: user.last_name,
  };
}

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function GET(request: Request) {
  try {
    const authUser = await requireAuth(request);
    const user = await ensureUser(authUser);
    return Response.json({
      ...toResponseBody(user),
      is_admin: authUser.groups.includes("admin"),
      is_producer: authUser.groups.includes("producer"),
    });
  } catch (err) {
    return fail(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const authUser = await requireAuth(request);
    const body = await readJsonObject(request);

    const result = validateProfileUpdate(body);
    if (!result.ok) {
      const message = result.bodyError
        ? `Invalid request body: ${result.bodyError}.`
        : "Invalid profile fields.";
      return Response.json({ error: message, fields: result.fieldErrors }, { status: 400 });
    }

    const existing = await ensureUser(authUser);
    const { data } = result;

    if (data.username !== undefined && data.username !== existing.username) {
      const taken = await prisma.user.findFirst({
        where: { username: data.username, id: { not: existing.id } },
        select: { id: true },
      });
      if (taken) throw new HttpError(409, "Username is already taken.");
    }

    const next = applyProfileUpdate(
      {
        first_name: existing.first_name,
        last_name: existing.last_name,
        username: existing.username,
        display_name: existing.display_name,
      },
      data,
    );

    try {
      const updated = await prisma.user.update({
        where: { id: existing.id },
        data: {
          first_name: next.first_name,
          last_name: next.last_name,
          username: next.username,
          display_name: next.display_name,
        },
      });
      return Response.json(toResponseBody(updated));
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new HttpError(409, "Username is already taken.");
      }
      throw err;
    }
  } catch (err) {
    return fail(err);
  }
}
