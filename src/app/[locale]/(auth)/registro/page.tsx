"use client";

/**
 * Registro page — email + password sign-up against the Amplify Gen 3 backend.
 *
 * Flow:
 * 1. User fills in name, optional username, email and password → `signUp.email()`.
 *    With email verification off (the backend default) this signs the user in.
 * 2. The profile fields are saved through PATCH /api/users/me, which also creates
 *    the `users` row. Every signed-in user is a `spectator` (src/lib/auth.ts).
 * 3. The user is redirected to `/onboarding/idioma`.
 */

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { backend } from "@/lib/backend-client";
import { authFetch } from "@/lib/client-auth";
import {
  normalizeUsername,
  validateName,
} from "@/lib/user-profile-logic";


type RegisterForm = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
};

type Status = "idle" | "loading" | "error";
type UsernameCheck = "idle" | "available" | "taken";

/** Returns true/false, or null when the check could not be performed. */
async function fetchUsernameAvailable(username: string): Promise<boolean | null> {
  try {
    const res = await fetch(
      `/api/users/username-available?u=${encodeURIComponent(username)}`,
    );
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (
      typeof data === "object" &&
      data !== null &&
      typeof (data as { available?: unknown }).available === "boolean"
    ) {
      return (data as { available: boolean }).available;
    }
    return null;
  } catch {
    return null;
  }
}

// Inner component that uses useSearchParams — must be wrapped in Suspense
function RegistroForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialEmail = searchParams.get("email") ?? "";

  const [form, setForm] = useState<RegisterForm>({
    firstName: "",
    lastName: "",
    username: "",
    email: initialEmail,
    password: "",
    confirmPassword: "",
  });
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheck>("idle");

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.name === "username") setUsernameCheck("idle");
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleUsernameBlur() {
    const normalized = normalizeUsername(form.username);
    if (!normalized) {
      setUsernameCheck("idle");
      return;
    }
    const available = await fetchUsernameAvailable(normalized);
    if (available === null) setUsernameCheck("idle");
    else setUsernameCheck(available ? "available" : "taken");
  }

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

    for (const raw of [form.firstName, form.lastName]) {
      const result = validateName(raw);
      if (!result.ok) {
        setErrorMsg(
          result.error === "empty" ? t("errors.nameRequired") : t("errors.nameTooLong"),
        );
        setStatus("error");
        return;
      }
    }

    if (form.username.trim() !== "") {
      const normalized = normalizeUsername(form.username);
      if (!normalized) {
        setErrorMsg(t("errors.usernameInvalid"));
        setStatus("error");
        return;
      }
      const available = await fetchUsernameAvailable(normalized);
      if (available === false) {
        setUsernameCheck("taken");
        setErrorMsg(t("usernameTaken"));
        setStatus("error");
        return;
      }
    }

    if (form.password !== form.confirmPassword) {
      setErrorMsg("Las contraseñas no coinciden.");
      setStatus("error");
      return;
    }

    if (form.password.length < 8) {
      setErrorMsg("La contraseña debe tener al menos 8 caracteres.");
      setStatus("error");
      return;
    }

    const { error } = await backend().auth.signUp.email({
      email: form.email.trim(),
      password: form.password,
      name: `${form.firstName.trim()} ${form.lastName.trim()}`,
    });
    if (error) {
      setStatus("error");
      if (error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        setErrorMsg("Ya existe una cuenta con este correo. ¿Quieres iniciar sesión?");
      } else if (error.code === "PASSWORD_TOO_SHORT") {
        setErrorMsg("La contraseña debe tener al menos 8 caracteres.");
      } else if (error.status === 0) {
        setErrorMsg("No se pudo conectar con el servidor. Inténtalo de nuevo.");
      } else {
        setErrorMsg(error.message || "Error desconocido. Inténtalo de nuevo.");
      }
      return;
    }
    // Save the profile fields (creates the users row). A failure here is not fatal:
    // the user can complete them later from the profile page.
    const profile: Record<string, string> = {
      first_name: form.firstName.trim(),
      last_name: form.lastName.trim(),
    };
    const username = normalizeUsername(form.username);
    if (username) profile.username = username;
    try {
      await authFetch("/api/users/me", { method: "PATCH", body: JSON.stringify(profile) });
    } catch {
      // ignore: see above
    }
    window.dispatchEvent(new Event("palco:auth-changed"));
    router.push("/onboarding/idioma");
  }
  return (
    <div className="w-full max-w-sm rounded-lg border border-gray-800 bg-palco-dark-2 p-8 shadow-xl">
          <h2 className="mb-6 text-center font-serif text-2xl font-bold text-white">
            Crear cuenta
          </h2>

          <form onSubmit={handleRegister} noValidate className="flex flex-col gap-4">
            <div>
              <label htmlFor="firstName" className="mb-1 block text-sm text-gray-300">
                {t("firstNameLabel")}
              </label>
              <input
                id="firstName"
                name="firstName"
                type="text"
                autoComplete="given-name"
                required
                value={form.firstName}
                onChange={handleChange}
                placeholder={t("firstNamePlaceholder")}
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />            </div>

            <div>
              <label htmlFor="lastName" className="mb-1 block text-sm text-gray-300">
                {t("lastNameLabel")}
              </label>
              <input
                id="lastName"
                name="lastName"
                type="text"
                autoComplete="family-name"
                required
                value={form.lastName}
                onChange={handleChange}
                placeholder={t("lastNamePlaceholder")}
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />            </div>

            <div>
              <label htmlFor="username" className="mb-1 block text-sm text-gray-300">
                {t("usernameLabel")}
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                onBlur={handleUsernameBlur}
                aria-describedby="username-hint"
                value={form.username}
                onChange={handleChange}
                placeholder={t("usernamePlaceholder")}
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />              <p id="username-hint" className="mt-1 text-xs text-gray-500">
                {t("usernameHint")}
              </p>
              {usernameCheck === "available" && (
                <p className="mt-1 text-xs text-green-400">{t("usernameAvailable")}</p>
              )}
              {usernameCheck === "taken" && (
                <p className="mt-1 text-xs text-red-300">{t("usernameTaken")}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="mb-1 block text-sm text-gray-300">
                Correo electrónico
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={handleChange}
                placeholder="tu@ejemplo.com"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1 block text-sm text-gray-300">
                Contraseña
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                value={form.password}
                onChange={handleChange}
                placeholder="Mínimo 8 caracteres"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="mb-1 block text-sm text-gray-300">
                Confirmar contraseña
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Repite la contraseña"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />
            </div>

            {status === "error" && (
              <p role="alert" className="rounded-md bg-palco-crimson/20 px-3 py-2 text-sm text-red-300">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "loading"}
              className="mt-2 rounded-md bg-palco-gold px-4 py-2.5 font-semibold text-palco-dark transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "loading" ? "Creando cuenta…" : "Registrarme"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-400">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-palco-gold hover:underline">
              Inicia sesión
            </Link>
          </p>
    </div>
  );
}

// Wrap the form in Suspense so useSearchParams() doesn't block static prerendering
export default function RegistroPage() {
  return (
    <Suspense>
      <RegistroForm />
    </Suspense>
  );
}
