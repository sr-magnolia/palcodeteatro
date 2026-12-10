import { headers } from "next/headers";

/**
 * Fetches one of this app's own JSON API routes from a Server Component.
 * Returns null on 404 and throws on any other failure.
 */
export async function fetchApi<T>(path: string): Promise<T | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) throw new Error("Cannot resolve host for internal API call.");
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  const res = await fetch(`${proto}://${host}${path}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} responded ${res.status}`);
  return (await res.json()) as T;
}
