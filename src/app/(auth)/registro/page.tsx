"use client";

/**
 * Registro page — email + password sign-up via Amazon Cognito / Amplify v6.
 *
 * Flow:
 * 1. User fills in email, password, confirm-password → `signUp()` is called.
 * 2. Cognito sends a verification code to the email.
 * 3. The page shows a code-entry form → `confirmSignUp()` is called.
 * 4. On success, the user is redirected to `/onboarding/idioma`.
 *
 * Post-confirmation group assignment:
 * -------------------------------------------------
 * New users must be added to the `spectator` Cognito group automatically.
 * This should be done via a **Post Confirmation Lambda trigger** in the
 * Cognito User Pool that calls `AdminAddUserToGroup` with group = "spectator".
 * See `docs/cognito-setup.md` for the setup instructions.
 * -------------------------------------------------
 */

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signUp, confirmSignUp } from "@aws-amplify/auth";

type Step = "register" | "confirm";

type RegisterForm = {
  email: string;
  password: string;
  confirmPassword: string;
};

type Status = "idle" | "loading" | "error";

export default function RegistroPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Support being redirected here from login with a pre-filled email and
  // the confirmation step already active (e.g. user registered but didn't confirm).
  const initialEmail = searchParams.get("email") ?? "";
  const startAtConfirm = searchParams.get("confirm") === "1";

  const [step, setStep] = useState<Step>(startAtConfirm ? "confirm" : "register");
  const [form, setForm] = useState<RegisterForm>({
    email: initialEmail,
    password: "",
    confirmPassword: "",
  });
  const [pendingEmail, setPendingEmail] = useState<string>(initialEmail);
  const [code, setCode] = useState<string>("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  // ── Step 1: Register ──────────────────────────────────────────────────────

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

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

    try {
      const { nextStep } = await signUp({
        username: form.email,
        password: form.password,
        options: {
          userAttributes: {
            email: form.email,
          },
          // autoSignIn enables automatic sign-in after confirmation
          autoSignIn: true,
        },
      });

      if (nextStep.signUpStep === "CONFIRM_SIGN_UP") {
        setPendingEmail(form.email);
        setStep("confirm");
        setStatus("idle");
      } else if (nextStep.signUpStep === "COMPLETE_AUTO_SIGN_IN") {
        router.push("/onboarding/idioma");
      }
    } catch (err: unknown) {
      setStatus("error");
      if (err instanceof Error) {
        if (err.name === "UsernameExistsException") {
          setErrorMsg(
            "Ya existe una cuenta con este correo. ¿Quieres iniciar sesión?",
          );
        } else if (err.name === "InvalidPasswordException") {
          setErrorMsg(
            "La contraseña no cumple los requisitos de seguridad (mínimo 8 caracteres, letras y números).",
          );
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg("Error desconocido. Inténtalo de nuevo.");
      }
    }
  }

  // ── Step 2: Confirm email ─────────────────────────────────────────────────

  async function handleConfirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

    try {
      const { isSignUpComplete, nextStep } = await confirmSignUp({
        username: pendingEmail,
        confirmationCode: code,
      });

      if (isSignUpComplete) {
        router.push("/onboarding/idioma");
        return;
      }

      if (nextStep.signUpStep === "COMPLETE_AUTO_SIGN_IN") {
        router.push("/onboarding/idioma");
        return;
      }

      setErrorMsg("Paso inesperado en la confirmación. Contacta soporte.");
      setStatus("error");
    } catch (err: unknown) {
      setStatus("error");
      if (err instanceof Error) {
        if (err.name === "CodeMismatchException") {
          setErrorMsg("Código incorrecto. Verifica tu correo y vuelve a intentarlo.");
        } else if (err.name === "ExpiredCodeException") {
          setErrorMsg("El código ha expirado. Solicita uno nuevo.");
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg("Error desconocido. Inténtalo de nuevo.");
      }
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="w-full max-w-sm rounded-lg border border-gray-800 bg-palco-dark-2 p-8 shadow-xl">
      {step === "register" ? (
        <>
          <h2 className="mb-6 text-center font-serif text-2xl font-bold text-white">
            Crear cuenta
          </h2>

          <form onSubmit={handleRegister} noValidate className="flex flex-col gap-4">
            {/* Email */}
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

            {/* Password */}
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

            {/* Confirm password */}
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

            {/* Error */}
            {status === "error" && (
              <p role="alert" className="rounded-md bg-palco-crimson/20 px-3 py-2 text-sm text-red-300">
                {errorMsg}
              </p>
            )}

            {/* Submit */}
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
        </>
      ) : (
        <>
          <h2 className="mb-2 text-center font-serif text-2xl font-bold text-white">
            Verifica tu correo
          </h2>
          <p className="mb-6 text-center text-sm text-gray-400">
            Enviamos un código de 6 dígitos a{" "}
            <span className="text-palco-gold">{pendingEmail}</span>.
          </p>

          <form onSubmit={handleConfirm} noValidate className="flex flex-col gap-4">
            <div>
              <label htmlFor="code" className="mb-1 block text-sm text-gray-300">
                Código de verificación
              </label>
              <input
                id="code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-center text-xl tracking-widest text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
              />
            </div>

            {/* Error */}
            {status === "error" && (
              <p role="alert" className="rounded-md bg-palco-crimson/20 px-3 py-2 text-sm text-red-300">
                {errorMsg}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={status === "loading" || code.length !== 6}
              className="mt-2 rounded-md bg-palco-gold px-4 py-2.5 font-semibold text-palco-dark transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "loading" ? "Verificando…" : "Verificar cuenta"}
            </button>

            {/* Back link */}
            <button
              type="button"
              onClick={() => { setStep("register"); setStatus("idle"); setErrorMsg(""); }}
              className="text-sm text-gray-400 hover:text-gray-200"
            >
              ← Cambiar correo
            </button>
          </form>
        </>
      )}
    </div>
  );
}
