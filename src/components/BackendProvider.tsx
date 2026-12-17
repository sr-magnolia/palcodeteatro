"use client";

/**
 * Creates the Amplify Gen 3 backend client once at the app root, so a redirect
 * back from the backend (an emailed link) is picked up on any page.
 */
import { useEffect } from "react";
import { backend } from "@/lib/backend-client";

export function BackendProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void backend().auth.getSession();
  }, []);

  return <>{children}</>;
}
