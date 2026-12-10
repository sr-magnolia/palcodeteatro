"use client";

/**
 * Client-side provider that calls configureAmplify() once at the app root.
 * Wrap your root layout's children with this component.
 */

import { useEffect } from "react";
import { configureAmplify } from "@/lib/amplify";

export function AmplifyProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    configureAmplify();
  }, []);

  return <>{children}</>;
}
