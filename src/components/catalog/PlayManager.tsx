"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { authFetch, getIdToken } from "@/lib/client-auth";

const POSTER_MAX_BYTES = 5 * 1024 * 1024;
const POSTER_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type EditablePlay = {
  id: number;
  title_es: string;
  title_en: string;
  synopsis_es: string | null;
  synopsis_en: string | null;
  genre: string;
  origin_country: string;
  premiere_year: number | null;
  hasPoster: boolean;
};

type Notice = { kind: "ok" | "error"; text: string } | null;

const inputClass =
  "mt-1 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none";

/**
 * Poster upload and data editing for a play. Renders nothing unless the
 * signed-in user is an admin or a verified producer of the play
 * (GET /api/plays/[id]/can-edit); the API enforces the same rule.
 */
export function PlayManager({ play }: { play: EditablePlay }) {
  const t = useTranslations("catalog");
  const tc = useTranslations("common");
  const router = useRouter();
  const [canEdit, setCanEdit] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    title_es: play.title_es,
    title_en: play.title_en,
    synopsis_es: play.synopsis_es ?? "",
    synopsis_en: play.synopsis_en ?? "",
    genre: play.genre,
    origin_country: play.origin_country,
    premiere_year: play.premiere_year?.toString() ?? "",
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!(await getIdToken())) return;
      try {
        const res = await authFetch(`/api/plays/${play.id}/can-edit`);
        if (!res.ok) return;
        const json = (await res.json()) as { can_edit: boolean };
        if (!cancelled) setCanEdit(json.can_edit);
      } catch {
        /* stay hidden */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [play.id]);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!canEdit) return null;

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    setNotice(null);
    const picked = e.target.files?.[0] ?? null;
    if (picked && !POSTER_TYPES.includes(picked.type)) {
      setFile(null);
      return setNotice({ kind: "error", text: t("posterBadType") });
    }
    if (picked && picked.size > POSTER_MAX_BYTES) {
      setFile(null);
      return setNotice({ kind: "error", text: t("posterTooLarge") });
    }
    setFile(picked);
  }

  function clearFile() {
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function uploadPoster() {
    if (!file) return;
    setBusy(true);
    setNotice(null);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await authFetch(`/api/plays/${play.id}/photo`, { method: "POST", body });
      if (!res.ok) throw new Error(String(res.status));
      clearFile();
      setNotice({ kind: "ok", text: t("posterUploaded") });
      router.refresh();
    } catch {
      setNotice({ kind: "error", text: t("uploadError") });
    } finally {
      setBusy(false);
    }
  }

  async function removePoster() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await authFetch(`/api/plays/${play.id}/photo`, { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      setNotice({ kind: "ok", text: t("posterRemoved") });
      router.refresh();
    } catch {
      setNotice({ kind: "error", text: t("uploadError") });
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    const year = form.premiere_year.trim();
    const payload = {
      title_es: form.title_es.trim(),
      title_en: form.title_en.trim(),
      synopsis_es: form.synopsis_es.trim() || null,
      synopsis_en: form.synopsis_en.trim() || null,
      genre: form.genre.trim(),
      origin_country: form.origin_country.trim(),
      premiere_year: year ? Number(year) : null,
    };
    try {
      const res = await authFetch(`/api/plays/${play.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(String(res.status));
      setNotice({ kind: "ok", text: t("saved") });
      router.refresh();
    } catch {
      setNotice({ kind: "error", text: t("saveError") });
    } finally {
      setBusy(false);
    }
  }

  function field<K extends keyof typeof form>(key: K) {
    return {
      value: form[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value })),
    };
  }

  return (
    <section className="mt-8 rounded-lg border border-palco-border bg-palco-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold text-white">{t("manage")}</h2>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? tc("close") : tc("edit")}
        </Button>
      </div>

      {open && (
        <div className="mt-4 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-gray-300">{t("posterSection")}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <input
                ref={fileInput}
                type="file"
                accept={POSTER_TYPES.join(",")}
                aria-label={t("choosePoster")}
                onChange={pick}
                className="text-sm text-gray-300 file:mr-3 file:rounded-md file:border-0 file:bg-palco-surface-2 file:px-3 file:py-2 file:text-sm file:text-white"
              />
              <Button type="button" size="sm" disabled={!file || busy} onClick={uploadPoster}>
                {t("uploadPoster")}
              </Button>
              {play.hasPoster && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={removePoster}
                >
                  {t("removePoster")}
                </Button>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">{t("posterHint")}</p>
            {preview && (
              <img
                src={preview}
                alt=""
                className="mt-3 h-40 w-auto rounded-md border border-palco-border object-cover"
              />
            )}
          </div>

          <form onSubmit={save} className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-300">{t("editTitle")}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-gray-400">
                {t("titleEs")}
                <input className={inputClass} required maxLength={200} {...field("title_es")} />
              </label>
              <label className="block text-xs text-gray-400">
                {t("titleEn")}
                <input className={inputClass} required maxLength={200} {...field("title_en")} />
              </label>
              <label className="block text-xs text-gray-400">
                {t("genre")}
                <input className={inputClass} required maxLength={80} {...field("genre")} />
              </label>
              <label className="block text-xs text-gray-400">
                {t("originCountry")}
                <input
                  className={inputClass}
                  required
                  maxLength={80}
                  {...field("origin_country")}
                />
              </label>
              <label className="block text-xs text-gray-400">
                {t("premiereYear")}
                <input
                  className={inputClass}
                  type="number"
                  min={1000}
                  max={new Date().getFullYear() + 10}
                  {...field("premiere_year")}
                />
              </label>
            </div>
            <label className="block text-xs text-gray-400">
              {t("synopsisEs")}
              <textarea
                className={inputClass}
                rows={4}
                maxLength={10000}
                {...field("synopsis_es")}
              />
            </label>
            <label className="block text-xs text-gray-400">
              {t("synopsisEn")}
              <textarea
                className={inputClass}
                rows={4}
                maxLength={10000}
                {...field("synopsis_en")}
              />
            </label>
            <Button type="submit" loading={busy}>
              {t("saveChanges")}
            </Button>
          </form>
        </div>
      )}

      {notice && (
        <p
          role={notice.kind === "error" ? "alert" : "status"}
          className={`mt-3 text-sm ${notice.kind === "error" ? "text-red-300" : "text-green-300"}`}
        >
          {notice.text}
        </p>
      )}
    </section>
  );
}
