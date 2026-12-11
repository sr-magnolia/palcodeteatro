/**
 * Role verification requests (Requirement 9.5): validation and serialisation.
 */

import { HttpError, rejectUnknownKeys, str } from "@/lib/api";

export const REQUESTABLE_ROLES = ["actor", "producer"] as const;
export type RequestableRole = (typeof REQUESTABLE_ROLES)[number];

export const REQUEST_STATUSES = ["pending", "approved", "rejected"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type RoleRequestDto = {
  id: number;
  role: RequestableRole;
  status: RequestStatus;
  message: string | null;
  created_at: string;
  reviewed_at: string | null;
};

export type AdminRoleRequestDto = RoleRequestDto & {
  user: { username: string | null; display_name: string; email: string };
};

export function isRequestableRole(v: unknown): v is RequestableRole {
  return typeof v === "string" && (REQUESTABLE_ROLES as readonly string[]).includes(v);
}

/** Validates the POST /api/role-requests body: { role, message? }. */
export function validateRoleRequest(body: Record<string, unknown>): {
  role: RequestableRole;
  message: string | null;
} {
  rejectUnknownKeys(body, ["role", "message"]);
  if (!isRequestableRole(body.role)) {
    throw new HttpError(400, `"role" must be one of: ${REQUESTABLE_ROLES.join(", ")}.`);
  }
  const message = str(body, "message", { max: 1000, nullable: true }) ?? null;
  return { role: body.role, message };
}

/** Validates the POST /api/admin/verify-role body: { request_id, decision }. */
export function validateDecision(body: Record<string, unknown>): {
  request_id: number;
  decision: "approve" | "reject";
} {
  rejectUnknownKeys(body, ["request_id", "decision"]);
  const id = body.request_id;
  if (typeof id !== "number" || !Number.isInteger(id) || id < 1) {
    throw new HttpError(400, `"request_id" must be a positive integer.`);
  }
  if (body.decision !== "approve" && body.decision !== "reject") {
    throw new HttpError(400, `"decision" must be "approve" or "reject".`);
  }
  return { request_id: id, decision: body.decision };
}

type RoleRequestRow = {
  id: number;
  role: string;
  status: string;
  message: string | null;
  created_at: Date;
  reviewed_at: Date | null;
};

export function toRoleRequestDto(r: RoleRequestRow): RoleRequestDto {
  return {
    id: r.id,
    role: r.role as RequestableRole,
    status: r.status as RequestStatus,
    message: r.message,
    created_at: r.created_at.toISOString(),
    reviewed_at: r.reviewed_at?.toISOString() ?? null,
  };
}
