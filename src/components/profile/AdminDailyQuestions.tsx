"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Pagination } from "@/components/ui/Pagination";
import { authFetch } from "@/lib/client-auth";
import type { AdminDailyQuestionDto } from "@/lib/daily-admin";
import { DEFAULT_QUESTION_PAGE_SIZE, QUESTION_PAGE_SIZES, totalPagesFor } from "@/lib/pagination";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;
const INPUT =
  "h-10 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 text-sm text-white";

type Language = "es" | "en";
type OptionDraft = { key: string | null; label: string };

const EMPTY_OPTIONS: OptionDraft[] = [
  { key: null, label: "" },
  { key: null, label: "" },
];

/**
 * Daily-question pool tools: lists the questions one page at a time and lets the
 * user add one or edit the ones they uploaded. Rendered on /perfil/preguntas-del-dia
 * for admins and verified producers.
 */
export function AdminDailyQuestions() {
  const t = useTranslations("adminDailyQuestion");
  const locale = useLocale();
  const [items, setItems] = useState<AdminDailyQuestionDto[] | null>(null);
  const [loadError, setLoadError] = useState<"none" | "forbidden" | "failed">("none");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_QUESTION_PAGE_SIZE);
  const [total, setTotal] = useState(0);

  // Form state. `editingId === null` means a new question.
  const [editingId, setEditingId] = useState<number | null>(null);
  const [language, setLanguage] = useState<Language>(locale === "en" ? "en" : "es");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<OptionDraft[]>(EMPTY_OPTIONS);
  const [correct, setCorrect] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`/api/admin/daily-question?page=${page}&pageSize=${pageSize}`);
      if (res.status === 401 || res.status === 403) {
        setLoadError("forbidden");
        return;
      }
      if (!res.ok) throw new Error("load");
      const body = (await res.json()) as { data: AdminDailyQuestionDto[]; total: number };
      // The page no longer exists (e.g. a bigger page size was chosen): go to the last one.
      const lastPage = totalPagesFor(body.total, pageSize);
      if (page > lastPage) {
        setPage(lastPage);
        return;
      }
      setItems(body.data);
      setTotal(body.total);
      setLoadError("none");
    } catch {
      setLoadError("failed");
    }
  }, [page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setQuestion("");
    setOptions(EMPTY_OPTIONS);
    setCorrect(null);
  }

  function startEdit(q: AdminDailyQuestionDto) {
    setEditingId(q.id);
    setLanguage(q.language);
    setQuestion(q.question);
    setOptions(q.options.map((o) => ({ key: o.key, label: o.label })));
    const idx = q.options.findIndex((o) => o.key === q.correct_answer);
    setCorrect(idx === -1 ? null : idx);
    setMessage(null);
  }

  function setLabel(i: number, label: string) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? { ...o, label } : o)));
  }

  function removeOption(i: number) {
    setOptions((prev) => prev.filter((_, idx) => idx !== i));
    setCorrect((c) => (c === null || c === i ? null : c > i ? c - 1 : c));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const content = { question, options, correct_index: correct };
    try {
      const res =
        editingId === null
          ? await authFetch("/api/admin/daily-question", {
              method: "POST",
              body: JSON.stringify({ language, ...content }),
            })
          : await authFetch(`/api/admin/daily-question/${editingId}`, {
              method: "PATCH",
              body: JSON.stringify(content),
            });
      if (res.status === 409) {
        setMessage({ kind: "error", text: t("optionHasAnswers") });
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setMessage({ kind: "error", text: body?.error ?? t("error") });
        return;
      }
      setMessage({ kind: "ok", text: t("saved") });
      resetForm();
      await load();
    } catch {
      setMessage({ kind: "error", text: t("error") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-label={t("title")}>
      <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">{t("title")}</h3>
      <p className="mt-1 text-xs text-gray-500">{t("randomHint")}</p>

      <form onSubmit={submit} className="mt-3 space-y-3">
        <p className="text-sm font-medium text-white">
          {editingId === null ? t("newQuestion") : t("editing", { id: editingId })}
        </p>
        <label className="block text-sm text-gray-300">
          {t("language")}
          <select
            className={`${INPUT} mt-1`}
            value={language}
            disabled={editingId !== null}
            onChange={(e) => setLanguage(e.target.value === "en" ? "en" : "es")}
          >
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="block text-sm text-gray-300">
          {t("question")}
          <input
            type="text"
            required
            maxLength={300}
            className={`${INPUT} mt-1`}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <fieldset className="space-y-2">
          <legend className="text-sm text-gray-300">{t("options")}</legend>
          <p className="text-xs text-gray-500">{t("correctHint")}</p>
          {options.map((o, i) => (
            <div key={o.key ?? `new-${i}`} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct"
                aria-label={t("markCorrect", { n: i + 1 })}
                checked={correct === i}
                onChange={() => setCorrect(i)}
              />
              <input
                type="text"
                required
                maxLength={120}
                aria-label={t("optionLabel", { n: i + 1 })}
                className={INPUT}
                value={o.label}
                onChange={(e) => setLabel(i, e.target.value)}
              />
              {options.length > MIN_OPTIONS && (
                <Button type="button" variant="ghost" size="sm" onClick={() => removeOption(i)}>
                  {t("remove")}
                </Button>
              )}
            </div>
          ))}
          <div className="flex items-center gap-2">
            {options.length < MAX_OPTIONS && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setOptions((prev) => [...prev, { key: null, label: "" }])}
              >
                {t("addOption")}
              </Button>
            )}
            {correct !== null && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setCorrect(null)}>
                {t("noCorrect")}
              </Button>
            )}
          </div>
        </fieldset>
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" loading={busy}>
            {editingId === null ? t("submit") : t("saveChanges")}
          </Button>
          {editingId !== null && (
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              {t("cancel")}
            </Button>
          )}
        </div>
        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={`text-xs ${message.kind === "error" ? "text-red-400" : "text-green-400"}`}
          >
            {message.text}
          </p>
        )}
      </form>

      <h4 className="mt-6 text-sm font-medium text-white">{t("existing")}</h4>
      {loadError !== "none" && (
        <p role="alert" className="mt-2 text-xs text-red-400">
          {loadError === "forbidden" ? t("noAccess") : t("loadError")}
        </p>
      )}
      {items && items.length === 0 && <p className="mt-2 text-sm text-gray-400">{t("empty")}</p>}
      {items && items.length > 0 && (
        <ul className="mt-2 space-y-2">
          {items.map((q) => (
            <li
              key={q.id}
              className="flex items-start gap-3 rounded-md border border-palco-border p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white">{q.question}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <Badge variant="outline">{q.language.toUpperCase()}</Badge>
                  <span>{q.date_creation}</span>
                  <span>{t("answers", { count: q.answer_count })}</span>
                </p>
              </div>
              {q.can_edit && (
                <Button type="button" variant="secondary" size="sm" onClick={() => startEdit(q)}>
                  {t("edit")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {items && total > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          pageSizeOptions={QUESTION_PAGE_SIZES}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      )}
    </Card>
  );
}
