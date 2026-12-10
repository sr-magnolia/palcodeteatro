"use client";

/**
 * Login page — email + password authentication via Amazon Cognito / Amplify v6.
 */

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "@aws-amplify/auth";

type FormState = {
  email: string;
  password: string;
};

type Status = "idle" | "loading" | "error";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>({ email: "", password: "" });
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");

    try {
      const { isSignedIn, nextStep } = await signIn({
        username: form.email,
        password: form.password,
      });

      if (isSignedIn) {
        router.push("/");
        return;
      }

      if (nextStep.signInStep === "CONFIRM_SIGN_UP") {
        router.push(`/registro?email=${encodeURIComponent(form.email)}&confirm=1`);
        return;
      }

      setErrorMsg("Se requiere un paso adicional. Por favor, contacta soporte.");
      setStatus("error");
    } catch (err: unknown) {
      setStatus("error");
      if (err instanceof Error) {
        if (err.name === "UserAlreadyAuthenticatedException") {
          // A session is already active: nothing to sign in, go home.
          router.push("/");
          return;
        }
        if (
          err.name === "NotAuthorizedException" ||
          err.name === "UserNotFoundException"
        ) {
          setErrorMsg("Correo electrónico o contraseña incorrectos.");
        } else if (err.name === "UserNotConfirmedException") {
          router.push(`/registro?email=${encodeURIComponent(form.email)}&confirm=1`);
          return;
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg("Error desconocido. Inténtalo de nuevo.");
      }
    }
  }

  return (
    <div className="w-full max-w-sm rounded-lg border border-gray-800 bg-palco-dark-2 p-8 shadow-xl">
      <div className="mb-6 text-center">
        <p className="text-sm text-gray-400">Red social para amantes del teatro</p>
      </div>
      <h2 className="mb-6 text-center font-serif text-2xl font-bold text-white">
        Iniciar sesión
      </h2>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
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
            autoComplete="current-password"
            required
            value={form.password}
            onChange={handleChange}
            placeholder="••••••••"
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
          {status === "loading" ? "Iniciando sesión…" : "Entrar"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-400">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="text-palco-gold hover:underline">
          Regístrate
        </Link>
      </p>
    </div>
  );
}
