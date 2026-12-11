"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { fetchAuthSession, signOut } from "aws-amplify/auth";
import { Hub } from "aws-amplify/utils";
import { Link, useRouter } from "@/i18n/navigation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

// ---------------------------------------------------------------------------
// Nav links — shared between desktop and mobile
// ---------------------------------------------------------------------------

type NavLink = { href: string; labelKey: string };

const NAV_LINKS: NavLink[] = [
  { href: "/", labelKey: "home" },
  { href: "/catalogo", labelKey: "catalog" },
  { href: "/cartelera", labelKey: "billboard" },
  { href: "/de-viaje", labelKey: "traveling" },
  { href: "/diario", labelKey: "diary" },
  { href: "/listas", labelKey: "lists" },
  { href: "/feed", labelKey: "feed" },
  { href: "/identidad", labelKey: "identity" },
];

// ---------------------------------------------------------------------------
// Search icon SVG (inlined to avoid extra dependencies)
// ---------------------------------------------------------------------------

function SearchIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
      />
    </svg>
  );
}

function UserIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

function MenuIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
      />
    </svg>
  );
}

function XIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Desktop Search Bar
// ---------------------------------------------------------------------------

function SearchBar() {
  const t = useTranslations("common");
  return (
    <div className="relative hidden max-w-xs flex-1 md:block">
      <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
      <input
        type="search"
        placeholder={t("search")}
        className="h-9 w-full rounded-full border border-palco-border bg-palco-surface-2 pl-9 pr-3 text-sm text-white placeholder-gray-500 transition-colors focus:border-palco-gold/60 focus:outline-none focus:ring-1 focus:ring-palco-gold/40"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Auth state
// ---------------------------------------------------------------------------

type AuthState =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "user"; username: string; displayName: string | null };

function useAuthState(): AuthState {
  const [state, setState] = useState<AuthState>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const session = await fetchAuthSession();
        const token = session.tokens?.idToken?.toString();
        if (!token) throw new Error("anonymous");
        const res = await fetch("/api/users/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { username: string; display_name: string | null };
        if (!cancelled) {
          setState({ kind: "user", username: data.username, displayName: data.display_name });
        }
      } catch {
        if (!cancelled) setState({ kind: "anonymous" });
      }
    }

    void load();
    const stop = Hub.listen("auth", ({ payload }) => {
      if (payload.event === "signedIn") void load();
      if (payload.event === "signedOut") setState({ kind: "anonymous" });
    });
    function onProfileUpdated(event: Event) {
      const detail = (event as CustomEvent<{ username?: string; displayName?: string | null }>)
        .detail;
      if (!detail || typeof detail.username !== "string") return;
      const { username, displayName } = detail;
      setState((prev) =>
        prev.kind === "user"
          ? { kind: "user", username, displayName: displayName ?? null }
          : prev,
      );
    }
    window.addEventListener("palco:profile-updated", onProfileUpdated);
    return () => {
      cancelled = true;
      stop();
      window.removeEventListener("palco:profile-updated", onProfileUpdated);
    };
  }, []);

  return state;
}

// ---------------------------------------------------------------------------
// Navbar
// ---------------------------------------------------------------------------

export function Navbar() {
  const t = useTranslations("nav");
  const [menuOpen, setMenuOpen] = useState(false);
  const auth = useAuthState();
  const router = useRouter();

  async function handleSignOut() {
    setMenuOpen(false);
    try {
      await signOut();
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  const profileHref = auth.kind === "user" ? `/perfil/${auth.username}` : "/login";
  const profileName =
    auth.kind === "user" ? (auth.displayName ?? auth.username) : t("profile");

  return (
    <header className="sticky top-0 z-50 border-b border-palco-border bg-palco-dark/95 backdrop-blur-sm">
      <nav className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          href="/"
          className="shrink-0 font-serif text-xl font-bold text-palco-gold transition-opacity hover:opacity-80"
        >
          Palco
        </Link>

        {/* Desktop nav links */}
        <div className="ml-4 hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-1.5 text-sm text-gray-400 transition-colors hover:bg-palco-surface-2 hover:text-white"
            >
              {t(link.labelKey as Parameters<typeof t>[0])}
            </Link>
          ))}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Desktop search */}
        <SearchBar />

        {/* Right actions */}
        <div className="flex items-center gap-2">
          <LanguageSwitcher />

          {/* Mobile search icon */}
          <button
            type="button"
            aria-label={t("search")}
            className="rounded-md p-2 text-gray-400 hover:bg-palco-surface-2 hover:text-white md:hidden"
          >
            <SearchIcon className="h-5 w-5" />
          </button>

          {/* User / Auth buttons */}
          {/* NOTE: We use static non-auth-aware buttons here.
              A fully authenticated UserMenu will be added in the auth task. */}
          {auth.kind === "anonymous" && (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-sm text-gray-300 transition-colors hover:bg-palco-surface-2 hover:text-white"
              >
                {t("login")}
              </Link>
              <Link
                href="/registro"
                className="rounded-md bg-palco-gold px-3 py-1.5 text-sm font-semibold text-palco-dark transition-opacity hover:opacity-90"
              >
                {t("register")}
              </Link>
            </div>
          )}
          {auth.kind === "user" && (
            <div className="hidden items-center gap-1 md:flex">
              <Link
                href={profileHref}
                className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-gray-200 transition-colors hover:bg-palco-surface-2 hover:text-white"
              >
                <UserIcon className="h-5 w-5" />
                <span className="max-w-[10rem] truncate">{profileName}</span>
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="rounded-md px-3 py-1.5 text-sm text-gray-400 transition-colors hover:bg-palco-surface-2 hover:text-white"
              >
                {t("logout")}
              </button>
            </div>
          )}

          {/* Mobile user icon */}
          <Link
            href={profileHref}
            aria-label={auth.kind === "user" ? t("profile") : t("login")}
            className="rounded-md p-2 text-gray-400 hover:bg-palco-surface-2 hover:text-white md:hidden"
          >
            <UserIcon className="h-5 w-5" />
          </Link>

          {/* Hamburger */}
          <button
            type="button"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-md p-2 text-gray-400 hover:bg-palco-surface-2 hover:text-white md:hidden"
          >
            {menuOpen ? (
              <XIcon className="h-5 w-5" />
            ) : (
              <MenuIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-palco-border bg-palco-dark md:hidden">
          <div className="flex flex-col px-4 py-3">
            {/* Mobile search */}
            <div className="relative mb-3">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input
                type="search"
                placeholder={t("search")}
                className="h-9 w-full rounded-full border border-palco-border bg-palco-surface-2 pl-9 pr-3 text-sm text-white placeholder-gray-500 focus:border-palco-gold/60 focus:outline-none"
              />
            </div>

            {/* Nav links */}
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-gray-300 transition-colors hover:bg-palco-surface-2 hover:text-white"
              >
                {t(link.labelKey as Parameters<typeof t>[0])}
              </Link>
            ))}

            {/* Auth buttons */}
            {auth.kind === "anonymous" && (
              <div className="mt-3 flex gap-2 border-t border-palco-border pt-3">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 rounded-md border border-palco-border py-2 text-center text-sm text-gray-300 hover:bg-palco-surface-2"
                >
                  {t("login")}
                </Link>
                <Link
                  href="/registro"
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 rounded-md bg-palco-gold py-2 text-center text-sm font-semibold text-palco-dark hover:opacity-90"
                >
                  {t("register")}
                </Link>
              </div>
            )}
            {auth.kind === "user" && (
              <div className="mt-3 flex gap-2 border-t border-palco-border pt-3">
                <Link
                  href={profileHref}
                  onClick={() => setMenuOpen(false)}
                  className="flex-1 truncate rounded-md border border-palco-border py-2 text-center text-sm text-gray-200 hover:bg-palco-surface-2"
                >
                  {profileName}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="flex-1 rounded-md py-2 text-center text-sm text-gray-400 hover:bg-palco-surface-2"
                >
                  {t("logout")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
