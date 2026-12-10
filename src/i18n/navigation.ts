import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Locale-aware replacements for Next.js router primitives.
// Use these throughout the app instead of the built-in Link/useRouter.
export const { Link, redirect, usePathname, useRouter } =
  createNavigation(routing);
