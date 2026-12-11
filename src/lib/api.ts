/**
 * Small helpers shared by API Route handlers: error responses and
 * input validation at the request boundary.
 */

export class HttpError extends Error {
  constructor(
    public readonly status: 400 | 404 | 409 | 422 | 502,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  throw err;
}

/** Parses a positive integer path/query value; throws 400 if invalid. */
export function parseId(value: string | null | undefined, name = "id"): number {
  if (!value || !/^\d{1,9}$/.test(value)) {
    throw new HttpError(400, `Invalid ${name}.`);
  }
  const n = Number(value);
  if (n < 1) throw new HttpError(400, `Invalid ${name}.`);
  return n;
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  return body as Record<string, unknown>;
}

export function rejectUnknownKeys(body: Record<string, unknown>, allowed: readonly string[]) {
  const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
  if (unknown.length > 0) {
    throw new HttpError(400, `Unknown field(s): ${unknown.join(", ")}.`);
  }
}

export function str(
  body: Record<string, unknown>,
  key: string,
  opts: { required?: boolean; max: number; nullable?: boolean },
): string | null | undefined {
  const v = body[key];
  if (v === undefined) {
    if (opts.required) throw new HttpError(400, `"${key}" is required.`);
    return undefined;
  }
  if (v === null) {
    if (opts.nullable) return null;
    throw new HttpError(400, `"${key}" cannot be null.`);
  }
  if (typeof v !== "string") throw new HttpError(400, `"${key}" must be a string.`);
  const t = v.trim();
  if (t.length === 0) {
    if (opts.nullable && !opts.required) return null;
    throw new HttpError(400, `"${key}" cannot be empty.`);
  }
  if (t.length > opts.max) throw new HttpError(400, `"${key}" must be at most ${opts.max} characters.`);
  return t;
}

export function int(
  body: Record<string, unknown>,
  key: string,
  opts: { required?: boolean; min: number; max: number; nullable?: boolean },
): number | null | undefined {
  const v = body[key];
  if (v === undefined) {
    if (opts.required) throw new HttpError(400, `"${key}" is required.`);
    return undefined;
  }
  if (v === null) {
    if (opts.nullable) return null;
    throw new HttpError(400, `"${key}" cannot be null.`);
  }
  if (typeof v !== "number" || !Number.isInteger(v) || v < opts.min || v > opts.max) {
    throw new HttpError(400, `"${key}" must be an integer between ${opts.min} and ${opts.max}.`);
  }
  return v;
}

export function date(
  body: Record<string, unknown>,
  key: string,
): Date | null | undefined {
  const v = body[key];
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/.test(v)) {
    throw new HttpError(400, `"${key}" must be an ISO 8601 date (YYYY-MM-DD).`);
  }
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `"${key}" is not a valid date.`);
  return d;
}

/** Removes keys whose value is `undefined` so Prisma treats them as "unchanged". */
export function definedOnly<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
