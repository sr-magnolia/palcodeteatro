"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { fetchAuthSession, updateUserAttributes } from "aws-amplify/auth";
import { Button } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import {
  buildCognitoProfileAttributes,
  hasProfileChanges,
  normalizeUsername,
  profileToFormValues,
  shouldCheckAvailability,
  validateProfileUpdate,
  type ProfileFieldError,
  type ProfileFormValues,
  type ProfileUpdate,
} from "@/lib/user-profile-logic";

type MeResponse = {
  id: number;
  username: string;
  display_name: string;
  first_name: string | null;
  last_name: string | null;
};

type LoadState = "loading" | "anonymous" | "error" | "ready";
type Availability = "idle" | "checking" | "free" | "taken" | "unknown";
type Feedback = "saved" | "syncFailed" | "usernameTaken" | "error" | null;
type FormErrors = { firstName?: ProfileFieldError; lastName?: ProfileFieldError; username?: ProfileFieldError };

const EMPTY: ProfileFormValues = { firstName: "", lastName: "", username: "" };

const INPUT_CLASS =
  "mt-1 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-palco-gold/60 focus:outline-none";

/** Returns true/false, or null when the check could not be performed. */
async function fetchUsernameAvailable(username: string): Promise<boolean | null> {
  try {
    const res = await fetch(`/api/users/username-available?u=${encodeURIComponent(username)}`);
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

function isMeResponse(data: unknown): data is MeResponse {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Record<string, unknown>;
  return typeof d.username === "string" && typeof d.display_name === "string";
}

/** Only the fields that differ from the initial values (names trimmed, username lowercased). */
function changedFields(initial: ProfileFormValues, current: ProfileFormValues): Record<string, string> {
  const body: Record<string, string> = {};
  if (current.firstName.trim() !== initial.firstName.trim()) body.first_name = current.firstName;
  if (current.lastName.trim() !== initial.lastName.trim()) body.last_name = current.lastName;
  if (current.username.trim().toLowerCase() !== initial.username.trim().toLowerCase()) {
    body.username = current.username;
  }
  return body;
}

export function EditProfileForm() {
  const t = useTranslations("editProfile");
  const router = useRouter();
  const [state, setState] = useState<LoadState>("loading");
  const [initial, setInitial] = useState<ProfileFormValues>(EMPTY);
  const [current, setCurrent] = useState<ProfileFormValues>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [availability, setAvailability] = useState<Availability>("idle");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const checkId = useRef(0);

  const load = useCallback(async () => {
    setState("loading");
    if (!(await getIdToken())) return setState("anonymous");
    try {
      const res = await authFetch("/api/users/me");
      if (res.status === 401) return setState("anonymous");
      if (!res.ok) throw new Error(String(res.status));
      const data: unknown = await res.json();
      if (!isMeResponse(data)) throw new Error("bad payload");
      const values = profileToFormValues(data);
      setInitial(values);
      setCurrent(values);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (state === "anonymous") router.replace("/login");
  }, [state, router]);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    if (name === "username") {
      checkId.current += 1;
      setAvailability("idle");
    }
    setCurrent((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setFeedback(null);
  }

  async function handleUsernameBlur() {
    if (!shouldCheckAvailability(initial.username, current.username)) return;
    const normalized = normalizeUsername(current.username);
    if (!normalized) return;
    const id = ++checkId.current;
    setAvailability("checking");
    const available = await fetchUsernameAvailable(normalized);
    if (id !== checkId.current) return;
    setAvailability(available === null ? "unknown" : available ? "free" : "taken");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !hasProfileChanges(initial, current)) return;
    setFeedback(null);

    const body = changedFields(initial, current);
    const validation = validateProfileUpdate(body);
    if (!validation.ok) {
      const fe = validation.fieldErrors;
      setErrors({
        firstName: fe.first_name,
        lastName: fe.last_name,
        username: fe.username,
      });
      if (validation.bodyError) setFeedback("error");
      return;
    }
    setErrors({});

    setBusy(true);
    try {
      const res = await authFetch("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify(validation.data satisfies ProfileUpdate),
      });
      if (res.status === 401) return setState("anonymous");
      if (res.status === 409) {
        setAvailability("taken");
        setFeedback("usernameTaken");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const data: unknown = await res.json();
      if (!isMeResponse(data)) throw new Error("bad payload");

      let synced = true;
      try {
        await updateUserAttributes({ userAttributes: buildCognitoProfileAttributes(data) });
        await fetchAuthSession({ forceRefresh: true });
      } catch {
        synced = false;
      }

      window.dispatchEvent(
        new CustomEvent("palco:profile-updated", {
          detail: { username: data.username, displayName: data.display_name },
        }),
      );

      const usernameChanged = data.username !== initial.username;
      const values = profileToFormValues(data);
      setInitial(values);
      setCurrent(values);
      setAvailability("idle");
      setFeedback(synced ? "saved" : "syncFailed");
      if (usernameChanged) router.push(`/perfil/${data.username}`);
    } catch {
      setFeedback("error");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "anonymous") {
    return <p className="text-gray-400">{t("loading")}</p>;
  }
  if (state === "error") {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-red-400">
          {t("loadError")}
        </p>
        <Button type="button" variant="secondary" onClick={() => void load()}>
          {t("retryButton")}
        </Button>
      </div>
    );
  }

  const fieldError = (code?: ProfileFieldError) =>
    code === undefined ? null : (
      <p role="alert" className="mt-1 text-xs text-red-300">
        {t(`errors.${code === "not_a_string" ? "empty" : code}`)}
      </p>
    );

  return (
    <section>
      <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("title")}</h2>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <label htmlFor="firstName" className="block text-sm text-gray-300">
            {t("firstNameLabel")}
          </label>
          <input
            id="firstName"
            name="firstName"
            type="text"
            autoComplete="given-name"
            value={current.firstName}
            onChange={handleChange}
            placeholder={t("firstNamePlaceholder")}
            aria-describedby="firstName-hint"
            aria-invalid={errors.firstName ? true : undefined}
            className={INPUT_CLASS}
          />
          <p id="firstName-hint" className="mt-1 text-xs text-gray-500">
            {t("firstNameHint")}
          </p>
          {fieldError(errors.firstName)}
        </div>

        <div>
          <label htmlFor="lastName" className="block text-sm text-gray-300">
            {t("lastNameLabel")}
          </label>
          <input
            id="lastName"
            name="lastName"
            type="text"
            autoComplete="family-name"
            value={current.lastName}
            onChange={handleChange}
            placeholder={t("lastNamePlaceholder")}
            aria-describedby="lastName-hint"
            aria-invalid={errors.lastName ? true : undefined}
            className={INPUT_CLASS}
          />
          <p id="lastName-hint" className="mt-1 text-xs text-gray-500">
            {t("lastNameHint")}
          </p>
          {fieldError(errors.lastName)}
        </div>

        <div>
          <label htmlFor="username" className="block text-sm text-gray-300">
            {t("usernameLabel")}
          </label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            value={current.username}
            onChange={handleChange}
            onBlur={() => void handleUsernameBlur()}
            placeholder={t("usernamePlaceholder")}
            aria-describedby="username-hint"
            aria-invalid={errors.username ? true : undefined}
            className={INPUT_CLASS}
          />
          <p id="username-hint" className="mt-1 text-xs text-gray-500">
            {t("usernameHint")}
          </p>
          {fieldError(errors.username)}
          {availability === "checking" && (
            <p className="mt-1 text-xs text-gray-400">{t("availability.checking")}</p>
          )}
          {availability === "free" && (
            <p className="mt-1 text-xs text-green-400">{t("availability.free")}</p>
          )}
          {availability === "taken" && (
            <p className="mt-1 text-xs text-red-300">{t("availability.taken")}</p>
          )}
          {availability === "unknown" && (
            <p className="mt-1 text-xs text-amber-400">{t("availability.unknown")}</p>
          )}
        </div>

        <Button type="submit" loading={busy} disabled={!hasProfileChanges(initial, current)}>
          {busy ? t("saving") : t("saveButton")}
        </Button>

        {feedback === "saved" && (
          <p role="status" className="text-sm text-green-400">
            {t("saved")}
          </p>
        )}
        {feedback === "syncFailed" && (
          <p role="alert" className="text-sm text-amber-400">
            {t("syncFailed")}
          </p>
        )}
        {feedback === "usernameTaken" && (
          <p role="alert" className="text-sm text-red-300">
            {t("usernameTaken")}
          </p>
        )}
        {feedback === "error" && (
          <p role="alert" className="text-sm text-red-400">
            {t("genericError")}
          </p>
        )}
      </form>
    </section>
  );
}
