import { backend } from "@/lib/backend-client";

/** JWT of the signed-in user, or null (client-side only). Renewed by the SDK when it expires. */
export async function getIdToken(): Promise<string | null> {
  try {
    const { data } = await backend().auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** fetch() with the Bearer token attached when the user is signed in. */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = await getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  // FormData sets its own multipart Content-Type (with boundary).
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(input, { ...init, headers });
}
