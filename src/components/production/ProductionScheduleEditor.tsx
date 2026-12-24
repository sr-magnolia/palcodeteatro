"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { PerformanceItem, PerformanceStatus } from "@/lib/catalog";
import { formatPerformance } from "@/lib/format";

type Props = {
  productionId: number;
  playId: number;
  /** IANA time zone of the production's theater, if it has one. */
  timeZone: string | null;
  tourId: number | null;
  tourOrder: number | null;
  cancelled: boolean;
  /** Current run dates (ISO strings) of this production. */
  startDate: string | null;
  endDate: string | null;
};

type TourOption = { id: number; name: string };

const FIELD =
  "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold";

const STATUS_KEY: Record<PerformanceStatus, "statusAvailable" | "statusSoldOut" | "statusCancelled"> = {
  available: "statusAvailable",
  sold_out: "statusSoldOut",
  cancelled: "statusCancelled",
};

async function apiError(res: Response): Promise<string | null> {
  try {
    return ((await res.json()) as { error?: string }).error ?? null;
  } catch {
    return null;
  }
}

/**
 * Producer/admin panel on the production page: add, cancel and delete performances,
 * assign the run to a tour, and cancel or reactivate the run. It renders nothing for
 * anyone else; the API enforces who may edit which production.
 */
export function ProductionScheduleEditor({
  productionId,
  playId,
  timeZone,
  tourId,
  tourOrder,
  cancelled,
  startDate,
  endDate,
}: Props) {
  const t = useTranslations("scheduleEditor");
  const locale = useLocale();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [performances, setPerformances] = useState<PerformanceItem[]>([]);
  const [tours, setTours] = useState<TourOption[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [hall, setHall] = useState("");
  const [tour, setTour] = useState(tourId === null ? "" : String(tourId));
  const [order, setOrder] = useState(tourOrder === null ? "" : String(tourOrder));
  const [newTour, setNewTour] = useState("");
  const [runStart, setRunStart] = useState(startDate ? startDate.slice(0, 10) : "");
  const [runEnd, setRunEnd] = useState(endDate ? endDate.slice(0, 10) : "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const [perfRes, tourRes] = await Promise.all([
      authFetch(`/api/productions/${productionId}/performances`),
      authFetch(`/api/tours?play_id=${playId}`),
    ]);
    if (perfRes.ok) setPerformances(((await perfRes.json()) as { data: PerformanceItem[] }).data);
    if (tourRes.ok) setTours(((await tourRes.json()) as { data: TourOption[] }).data);
  }, [productionId, playId]);

  useEffect(() => {
    let cancelledEffect = false;
    void (async () => {
      if (!(await getIdToken())) return;
      const res = await authFetch("/api/auth/me");
      if (!res.ok) return;
      const { groups } = (await res.json()) as { groups: string[] };
      if (cancelledEffect || !(groups.includes("admin") || groups.includes("producer"))) return;
      setAllowed(true);
      await load();
    })();
    return () => {
      cancelledEffect = true;
    };
  }, [load]);

  if (!allowed) return null;

  /** Runs a write, shows the outcome and refreshes both this panel and the server-rendered page. */
  async function run(request: () => Promise<Response>) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await request();
      if (!res.ok) {
        setMessage({ kind: "error", text: (await apiError(res)) ?? t("error") });
        return false;
      }
      setMessage({ kind: "ok", text: t("saved") });
      await load();
      router.refresh();
      return true;
    } catch {
      setMessage({ kind: "error", text: t("error") });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addPerformance(e: FormEvent) {
    e.preventDefault();
    const ok = await run(() =>
      authFetch(`/api/productions/${productionId}/performances`, {
        method: "POST",
        // A bare date-time is read by the API in the theater's time zone.
        body: JSON.stringify({ starts_at: startsAt, ...(hall.trim() ? { hall: hall.trim() } : {}) }),
      }),
    );
    if (ok) {
      setStartsAt("");
      setHall("");
    }
  }

  const putProduction = (body: Record<string, unknown>) =>
    authFetch(`/api/productions/${productionId}`, { method: "PUT", body: JSON.stringify(body) });

  async function saveTour(e: FormEvent) {
    e.preventDefault();
    await run(() =>
      putProduction({
        tour_id: tour === "" ? null : Number(tour),
        tour_order: tour === "" || order === "" ? null : Number(order),
      }),
    );
  }

  async function saveDates(e: FormEvent) {
    e.preventDefault();
    await run(() =>
      putProduction({ start_date: runStart === "" ? null : runStart, end_date: runEnd === "" ? null : runEnd }),
    );
  }
  async function deleteProduction() {
    if (!window.confirm(t("confirmDeleteProduction"))) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await authFetch(`/api/productions/${productionId}`, { method: "DELETE" });
      if (res.status === 409) {
        setMessage({ kind: "error", text: t("deleteBlocked") });
        return;
      }
      if (!res.ok) {
        setMessage({ kind: "error", text: (await apiError(res)) ?? t("error") });
        return;
      }
      router.push(`/catalogo/${playId}`);
    } catch {
      setMessage({ kind: "error", text: t("error") });
    } finally {
      setBusy(false);
    }
  }
  async function createTour() {
    const name = newTour.trim();
    if (!name) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await authFetch("/api/tours", {
        method: "POST",
        body: JSON.stringify({ play_id: playId, name }),
      });
      if (!res.ok) {
        setMessage({ kind: "error", text: (await apiError(res)) ?? t("error") });
        return;
      }
      const created = (await res.json()) as { id: number };
      const assigned = await putProduction({
        tour_id: created.id,
        tour_order: order === "" ? null : Number(order),
      });
      if (!assigned.ok) {
        setMessage({ kind: "error", text: (await apiError(assigned)) ?? t("error") });
        return;
      }
      setNewTour("");
      setTour(String(created.id));
      setMessage({ kind: "ok", text: t("saved") });
      await load();
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: t("error") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10" aria-labelledby="schedule-editor-title">
      <Card>
        <h2 id="schedule-editor-title" className="font-serif text-xl font-semibold text-white">
          {t("title")}
        </h2>

        {message && (
          <p
            role={message.kind === "error" ? "alert" : "status"}
            className={`mt-3 text-sm ${message.kind === "error" ? "text-red-400" : "text-green-400"}`}
          >
            {message.text}
          </p>
        )}

        <h3 className="mt-5 text-sm font-medium uppercase tracking-wide text-gray-500">
          {t("performances")}
        </h3>
        {performances.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">{t("noPerformances")}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {performances.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm text-gray-200">
                <span className="min-w-0 flex-1">
                  {formatPerformance(p.starts_at, locale, timeZone)}
                  {p.hall ? ` · ${p.hall}` : ""}
                </span>
                <select
                  aria-label={t("performances")}
                  value={p.status}
                  disabled={busy}
                  onChange={(e) =>
                    void run(() =>
                      authFetch(`/api/performances/${p.id}`, {
                        method: "PUT",
                        body: JSON.stringify({ status: e.target.value }),
                      }),
                    )
                  }
                  className={`${FIELD} w-auto`}
                >
                  {(Object.keys(STATUS_KEY) as PerformanceStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {t(STATUS_KEY[s])}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(t("confirmDelete"))) return;
                    void run(() => authFetch(`/api/performances/${p.id}`, { method: "DELETE" }));
                  }}
                >
                  {t("delete")}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={addPerformance} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-sm text-gray-300">
            {t("startsAt")}
            <input
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <label className="text-sm text-gray-300">
            {t("hall")}
            <input
              type="text"
              maxLength={120}
              value={hall}
              onChange={(e) => setHall(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <Button type="submit" loading={busy}>
            {t("add")}
          </Button>
        </form>
        <p className="mt-2 text-xs text-gray-500">
          {timeZone ? t("localTimeHint", { tz: timeZone }) : t("noTimezoneHint")}
        </p>

        <h3 className="mt-6 text-sm font-medium uppercase tracking-wide text-gray-500">
          {t("runDates")}
        </h3>
        <form onSubmit={saveDates} className="mt-2 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-sm text-gray-300">
            {t("runStart")}
            <input
              type="date"
              value={runStart}
              max={runEnd || undefined}
              onChange={(e) => setRunStart(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <label className="text-sm text-gray-300">
            {t("runEnd")}
            <input
              type="date"
              value={runEnd}
              min={runStart || undefined}
              onChange={(e) => setRunEnd(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <Button type="submit" variant="secondary" loading={busy}>
            {t("saveDates")}
          </Button>
        </form>
        <h3 className="mt-6 text-sm font-medium uppercase tracking-wide text-gray-500">
          {t("tourTitle")}
        </h3>
        <form onSubmit={saveTour} className="mt-2 grid gap-3 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
          <select
            aria-label={t("tourTitle")}
            value={tour}
            onChange={(e) => setTour(e.target.value)}
            className={FIELD}
          >
            <option value="">{t("noTour")}</option>
            {tours.map((o) => (
              <option key={o.id} value={String(o.id)}>
                {o.name}
              </option>
            ))}
          </select>
          <label className="text-sm text-gray-300">
            {t("tourOrder")}
            <input
              type="number"
              min={1}
              max={1000}
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          <Button type="submit" variant="secondary" loading={busy}>
            {t("saveTour")}
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-3">
          <input
            type="text"
            maxLength={200}
            placeholder={t("newTour")}
            aria-label={t("newTour")}
            value={newTour}
            onChange={(e) => setNewTour(e.target.value)}
            className={`${FIELD} sm:max-w-xs`}
          />
          <Button type="button" variant="secondary" disabled={busy || !newTour.trim()} onClick={() => void createTour()}>
            {t("createTour")}
          </Button>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            variant={cancelled ? "secondary" : "destructive"}
            disabled={busy}
            onClick={() => void run(() => putProduction({ status: cancelled ? "scheduled" : "cancelled" }))}
          >
            {cancelled ? t("reactivateProduction") : t("cancelProduction")}
          </Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void deleteProduction()}>
            {t("deleteProduction")}
          </Button>
        </div>
      </Card>
    </section>
  );
}
