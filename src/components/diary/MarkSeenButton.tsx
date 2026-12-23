"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";

type Props = {
  productionId: number;
  country: string;
  city: string;
  /** Theater of the production; when missing the user must give a seat section. */
  theaterId: number | null;
};

const FIELD =
  "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold";

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Production-page control: register that the user saw this production.
 * Rating and review are not needed here; they can be added later from the
 * reviews section of the same page.
 */
export function MarkSeenButton({ productionId, country, city, theaterId }: Props) {
  const t = useTranslations("diary");
  const [auth, setAuth] = useState<"loading" | "anonymous" | "ready">("loading");
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState("");
  const [seat, setSeat] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getIdToken().then((token) => {
      if (!cancelled) setAuth(token ? "ready" : "anonymous");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (auth === "loading") return null;
  if (auth === "anonymous") {
    return (
      <Link href="/login" className="text-sm text-palco-gold hover:underline">
        {t("loginToMark")}
      </Link>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      const body: Record<string, unknown> = {
        production_id: productionId,
        seen_at: seenAt || today(),
        seen_country: country,
        seen_city: city,
      };
      if (theaterId != null) body.theater_id = theaterId;
      if (seat.trim()) body.seat_section = seat.trim();
      if (note.trim()) body.private_note = note.trim();
      const res = await authFetch("/api/diary", { method: "POST", body: JSON.stringify(body) });
      if (!res.ok) throw new Error(String(res.status));
      setSaved(true);
      setOpen(false);
      setSeat("");
      setNote("");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {!open && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setSeenAt(today());
            setSaved(false);
            setOpen(true);
          }}
        >
          {t("markSeen")}
        </Button>
      )}
      {saved && (
        <p role="status" className="text-sm text-palco-gold">
          {t("saved")}{" "}
          <a href="#reviews" className="underline">
            {t("reviewLater")}
          </a>
        </p>
      )}
      {open && (
        <form
          onSubmit={submit}
          className="w-full max-w-sm space-y-3 rounded-lg border border-palco-border bg-palco-surface p-4"
        >
          <label className="block text-xs text-gray-400">
            {t("seenDate")}
            <input
              type="date"
              required
              max={today()}
              value={seenAt}
              onChange={(e) => setSeenAt(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <label className="block text-xs text-gray-400">
            {t("seatSection")}
            {theaterId == null ? "" : ` ${t("optional")}`}
            <input
              required={theaterId == null}
              maxLength={50}
              value={seat}
              onChange={(e) => setSeat(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <label className="block text-xs text-gray-400">
            {t("privateNote")} {t("noteOptional")}
            <textarea
              rows={3}
              maxLength={5000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <p className="text-xs text-gray-500">{t("rateLaterHint")}</p>
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {t("errorSave")}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={busy}>
              {busy ? t("saving") : t("save")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
