"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CompanyTagInput, type CompanyTag } from "@/components/producer/CompanyTagInput";
import { Pagination } from "@/components/ui/Pagination";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import { CANONICAL_COUNTRY, FILTER_COUNTRY_KEYS, filterCountryOf } from "@/lib/catalog";
import { totalPagesFor } from "@/lib/pagination";

const PAGE_SIZES = [10, 20, 50] as const;

export type Entity = "plays" | "productions" | "theaters" | "companies" | "persons";
const ENTITIES: Entity[] = ["plays", "productions", "theaters", "companies", "persons"];

type Row = Record<string, unknown> & { id: number };
type Field = {
  key: string;
  type: "text" | "textarea" | "number" | "checkbox" | "date" | "select" | "ref" | "multiref" | "country";
  required?: boolean;
  options?: string[];
  ref?: Entity;
};

const FIELDS: Record<Entity, Field[]> = {
  plays: [
    { key: "title_es", type: "text", required: true },
    { key: "title_en", type: "text", required: true },
    { key: "genre", type: "text", required: true },
    { key: "origin_country", type: "text", required: true },
    { key: "premiere_year", type: "number" },
    { key: "synopsis_es", type: "textarea" },
    { key: "synopsis_en", type: "textarea" },
  ],
  productions: [
    { key: "play_id", type: "ref", ref: "plays", required: true },
    { key: "company_ids", type: "multiref", ref: "companies" },
    { key: "theater_id", type: "ref", ref: "theaters" },
    { key: "country", type: "country", required: true },
    { key: "city", type: "text", required: true },
    { key: "language", type: "text", required: true },
    { key: "start_date", type: "date" },
    { key: "end_date", type: "date" },
    { key: "approval_status", type: "select", options: ["approved", "pending", "rejected"] },
    { key: "status", type: "select", options: ["scheduled", "cancelled"] },
    { key: "tour_id", type: "number" },
    { key: "tour_order", type: "number" },
    { key: "ticket_url", type: "text" },
    { key: "price_min", type: "number" },
    { key: "price_max", type: "number" },
    { key: "currency", type: "text" },
  ],
  theaters: [
    { key: "name", type: "text", required: true },
    { key: "city", type: "text", required: true },
    { key: "country", type: "country", required: true },
    { key: "is_alternative_venue", type: "checkbox" },
    { key: "timezone", type: "text" },
  ],
  companies: [
    { key: "name", type: "text", required: true },
    { key: "country", type: "text", required: true },
    { key: "focus", type: "text" },
    { key: "base_city", type: "text" },
    { key: "verified", type: "checkbox" },
  ],
  persons: [
    { key: "name", type: "text", required: true },
    { key: "role", type: "select", required: true, options: ["actor", "director", "playwright", "designer"] },
  ],
};

type FormValues = Record<string, string | boolean | CompanyTag[]>;

function emptyForm(entity: Entity): FormValues {
  const values: FormValues = {};
  for (const f of FIELDS[entity]) {
    if (f.type === "checkbox") values[f.key] = false;
    else if (f.type === "multiref") values[f.key] = [];
    else if (f.key === "approval_status") values[f.key] = "approved";
    else if (f.key === "status") values[f.key] = "scheduled";
    else if (f.key === "role") values[f.key] = "actor";
    else if (f.key === "language") values[f.key] = "es";
    else values[f.key] = "";
  }
  return values;
}

function rowToForm(entity: Entity, row: Row): FormValues {
  const values: FormValues = {};
  for (const f of FIELDS[entity]) {
    const v = row[f.key];
    if (f.type === "checkbox") values[f.key] = Boolean(v);
    else if (f.type === "multiref") {
      // The API returns the linked companies as { id, name }.
      values[f.key] = ((row.companies ?? []) as CompanyTag[]).map(({ id, name }) => ({ id, name }));
    } else if (f.type === "country") {
      const key = typeof v === "string" ? filterCountryOf(v) : null;
      values[f.key] = key ? CANONICAL_COUNTRY[key] : v === null || v === undefined ? "" : String(v);
    } else if (f.type === "date") values[f.key] = typeof v === "string" ? v.slice(0, 10) : "";
    else values[f.key] = v === null || v === undefined ? "" : String(v);
  }
  return values;
}

function formToBody(entity: Entity, values: FormValues) {
  const body: Record<string, unknown> = {};
  for (const f of FIELDS[entity]) {
    const v = values[f.key];
    if (f.type === "checkbox") body[f.key] = v === true;
    else if (f.type === "multiref") body[f.key] = (v as CompanyTag[]).map((c) => c.id);
    else if (v === "" || v === undefined) {
      if (!f.required) body[f.key] = f.key === "approval_status" || f.key === "status" ? undefined : null;
    } else if (f.type === "number" || f.type === "ref") body[f.key] = Number(v);
    else body[f.key] = v;
  }
  return body;
}

function rowLabel(entity: Entity, row: Row): string {
  const play = row.play as { title_es: string } | undefined;
  switch (entity) {
    case "plays":
      return `${row.title_es} / ${row.title_en}`;
    case "productions":
      return `${play?.title_es ?? `#${row.play_id}`} — ${row.city}, ${row.country}`;
    default:
      return String(row.name);
  }
}

type Access = "loading" | "anonymous" | "forbidden" | "ok";
type Refs = Partial<Record<Entity, Row[]>>;

export function AdminCatalog({ initialEntity = "plays" }: { initialEntity?: Entity }) {
  const t = useTranslations("adminCatalog");
  const tc = useTranslations("common");
  const [access, setAccess] = useState<Access>("loading");
  const [entity, setEntity] = useState<Entity>(initialEntity);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState<{ entity: Entity; rows: Row[] }>({ entity: initialEntity, rows: [] });
  // Rows of a previous tab must not render under the new tab while it loads.
  const rows = loaded.entity === entity ? loaded.rows : [];
  const [refs, setRefs] = useState<Refs>({});
  const [theaterOptions, setTheaterOptions] = useState<Row[]>([]);
  const [form, setForm] = useState<FormValues>(emptyForm(initialEntity));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!(await getIdToken())) return setAccess("anonymous");
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (q.trim()) params.set("q", q.trim());
    if (entity === "productions" && status) params.set("status", status);
    if (entity === "theaters" || entity === "companies") {
      if (country.trim()) params.set("country", country.trim());
      if (city.trim()) params.set("city", city.trim());
    }
    try {
      const res = await authFetch(`/api/admin/catalog/${entity}?${params}`);
      if (res.status === 401) return setAccess("anonymous");
      if (res.status === 403) return setAccess("forbidden");
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { data: Row[]; total: number };
      // The page no longer exists (e.g. after a delete or a new filter): go to the last one.
      const lastPage = totalPagesFor(json.total, pageSize);
      if (page > lastPage) return setPage(lastPage);
      setLoaded({ entity, rows: json.data });
      setTotal(json.total);
      setAccess("ok");
    } catch {
      setMessage({ kind: "error", text: t("loadError") });
      setAccess("ok");
    }
  }, [entity, q, status, country, city, page, pageSize, t]);

  // Reference lists (plays, companies, theaters) for the production form.
  const loadRefs = useCallback(async () => {
    const next: Refs = {};
    for (const ref of ["plays"] as Entity[]) {
      const res = await authFetch(`/api/admin/catalog/${ref}?pageSize=100`);
      if (res.ok) next[ref] = ((await res.json()) as { data: Row[] }).data;
    }
    setRefs(next);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (access === "ok" && entity === "productions") void loadRefs();
  }, [access, entity, loadRefs]);

  // Theaters of the production's country, so the theater list only offers where it can play.
  const productionCountryKey =
    entity === "productions" ? filterCountryOf(String(form.country ?? "")) : null;
  useEffect(() => {
    if (access !== "ok" || !productionCountryKey) {
      setTheaterOptions([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      const all: Row[] = [];
      for (let p = 1; p <= 20; p++) {
        const res = await authFetch(
          `/api/admin/catalog/theaters?country=${productionCountryKey}&pageSize=100&page=${p}`,
        );
        if (!res.ok) break;
        const json = (await res.json()) as { data: Row[]; total: number };
        all.push(...json.data);
        if (all.length >= json.total || json.data.length === 0) break;
      }
      all.sort((a, b) => String(a.name).localeCompare(String(b.name)));
      if (!cancelled) setTheaterOptions(all);
    })();
    return () => {
      cancelled = true;
    };
  }, [access, productionCountryKey]);

  function selectEntity(next: Entity) {
    setEntity(next);
    setStatus("");
    setQ("");
    setCountry("");
    setCity("");
    setPage(1);
    setEditingId(null);
    setForm(emptyForm(next));
    setMessage(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const url = `/api/admin/catalog/${entity}${editingId ? `/${editingId}` : ""}`;
      const res = await authFetch(url, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(formToBody(entity, form)),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error ?? String(res.status));
      }
      setMessage({ kind: "ok", text: editingId ? t("saved") : t("created") });
      setEditingId(null);
      setForm(emptyForm(entity));
      await load();
    } catch (err) {
      setMessage({ kind: "error", text: `${t("saveError")} ${(err as Error).message}` });
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(t("confirmDelete"))) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await authFetch(`/api/admin/catalog/${entity}/${row.id}`, { method: "DELETE" });
      if (res.status === 409) throw new Error(t("inUse"));
      if (!res.ok) throw new Error(String(res.status));
      setMessage({ kind: "ok", text: t("deleted") });
      await load();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function decide(row: Row, approval_status: "approved" | "rejected") {
    setBusy(true);
    setMessage(null);
    try {
      const res = await authFetch(`/api/admin/catalog/productions/${row.id}`, {
        method: "PUT",
        body: JSON.stringify({ approval_status }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setMessage({ kind: "ok", text: t(approval_status === "approved" ? "approvedMsg" : "rejectedMsg") });
      await load();
    } catch {
      setMessage({ kind: "error", text: t("saveError") });
    } finally {
      setBusy(false);
    }
  }

  if (access === "loading") return <p className="text-gray-400">{tc("loading")}</p>;
  if (access === "anonymous") {
    return (
      <p className="text-gray-400">
        {t("loginRequired")}{" "}
        <Link href="/login" className="text-palco-gold hover:underline">
          {t("login")}
        </Link>
      </p>
    );
  }
  if (access === "forbidden") {
    return (
      <p role="alert" className="text-red-400">
        {t("forbidden")}
      </p>
    );
  }

  const inputClass =
    "h-10 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 text-sm text-white";

  function renderField(f: Field) {
    const id = `catalog-${f.key}`;
    const value = form[f.key];
    const set = (v: string | boolean | CompanyTag[]) => setForm((prev) => ({ ...prev, [f.key]: v }));
    const label = t(`field_${f.key}` as Parameters<typeof t>[0]);
    if (f.type === "checkbox") {
      return (
        <label key={f.key} htmlFor={id} className="flex items-center gap-2 text-sm text-gray-300">
          <input id={id} type="checkbox" checked={value === true} onChange={(e) => set(e.target.checked)} />
          {label}
        </label>
      );
    }
    let control;
    if (f.type === "multiref") {
      control = <CompanyTagInput id={id} value={value as CompanyTag[]} onChange={set} />;
    } else if (f.type === "textarea") {
      control = (
        <textarea
          id={id}
          rows={3}
          value={String(value)}
          onChange={(e) => set(e.target.value)}
          className={`${inputClass} h-auto py-2`}
        />
      );
    } else if (f.type === "country") {
      const current = String(value);
      const listed = filterCountryOf(current) !== null;
      control = (
        <select
          id={id}
          value={current}
          required={f.required}
          onChange={(e) =>
            // A theater belongs to one country, so changing the country clears it.
            setForm((prev) => ({ ...prev, country: e.target.value, theater_id: "" }))
          }
          className={inputClass}
        >
          <option value="">—</option>
          {/* A stored spelling outside the list is kept so editing does not lose it. */}
          {current && !listed && <option value={current}>{current}</option>}
          {FILTER_COUNTRY_KEYS.map((k) => (
            <option key={k} value={CANONICAL_COUNTRY[k]}>
              {t(`country_${k}` as Parameters<typeof t>[0])}
            </option>
          ))}
        </select>
      );
    } else if (f.key === "theater_id") {
      control = (
        <select
          id={id}
          value={String(value)}
          disabled={!productionCountryKey}
          onChange={(e) => set(e.target.value)}
          className={inputClass}
        >
          <option value="">{productionCountryKey ? "—" : t("chooseCountryFirst")}</option>
          {theaterOptions.map((r) => (
            <option key={r.id} value={String(r.id)}>
              {String(r.name)} · {String(r.city)}
            </option>
          ))}
        </select>
      );
    } else if (f.type === "select" || f.type === "ref") {
      const options =
        f.type === "select"
          ? (f.options ?? []).map((o) => ({
              value: o,
              text:
                f.key === "approval_status" || f.key === "status"
                  ? t(`status_${o}` as Parameters<typeof t>[0])
                  : o,
            }))
          : (refs[f.ref!] ?? []).map((r) => ({
              value: String(r.id),
              text: rowLabel(f.ref!, r),
            }));
      control = (
        <select
          id={id}
          value={String(value)}
          required={f.required}
          onChange={(e) => set(e.target.value)}
          className={inputClass}
        >
          {!f.required && <option value="">—</option>}
          {f.required && f.type === "ref" && <option value="">—</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.text}
            </option>
          ))}
        </select>
      );
    } else {
      control = (
        <input
          id={id}
          type={f.type}
          step={f.key.startsWith("price_") ? "0.01" : undefined}
          value={String(value)}
          required={f.required}
          onChange={(e) => set(e.target.value)}
          className={inputClass}
        />
      );
    }
    return (
      <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
        <label htmlFor={id} className="mb-1 block text-xs text-gray-400">
          {label}
          {f.required ? " *" : ""}
        </label>
        {control}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div role="tablist" className="flex flex-wrap gap-2">
        {ENTITIES.map((e) => (
          <Button
            key={e}
            role="tab"
            aria-selected={e === entity}
            size="sm"
            variant={e === entity ? "primary" : "secondary"}
            onClick={() => selectEntity(e)}
          >
            {t(`tab_${e}` as Parameters<typeof t>[0])}
          </Button>
        ))}
      </div>

      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-sm text-red-400" : "text-sm text-green-400"}>
          {message.text}
        </p>
      )}

      <Card>
        <h2 className="mb-4 font-serif text-xl text-white">
          {editingId ? t("editTitle") : t("createTitle")}
        </h2>
        <form onSubmit={(e) => void submit(e)} className="grid gap-4 sm:grid-cols-2">
          {FIELDS[entity].map(renderField)}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" loading={busy}>
              {editingId ? t("save") : t("create")}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm(entity));
                }}
              >
                {t("cancel")}
              </Button>
            )}
          </div>
        </form>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={t("search")}
          aria-label={t("search")}
          className={`${inputClass} max-w-xs`}
        />
        {(entity === "theaters" || entity === "companies") && (
          <>
            <select
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setPage(1);
              }}
              aria-label={t("filterCountry")}
              className={`${inputClass} max-w-[12rem]`}
            >
              <option value="">{t("allCountries")}</option>
              {FILTER_COUNTRY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {t(`country_${k}` as Parameters<typeof t>[0])}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(1);
              }}
              placeholder={t("filterCity")}
              aria-label={t("filterCity")}
              className={`${inputClass} max-w-[12rem]`}
            />
          </>
        )}
        {entity === "productions" && (
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label={t("field_approval_status")}
            className={`${inputClass} max-w-[14rem]`}
          >
            <option value="">{t("allStatuses")}</option>
            <option value="pending">{t("status_pending")}</option>
            <option value="approved">{t("status_approved")}</option>
            <option value="rejected">{t("status_rejected")}</option>
          </select>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-gray-400">{t("empty")}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-white">{rowLabel(entity, row)}</p>
                  {entity === "productions" && (
                    <p className="text-xs text-gray-400">
                      {t(`status_${String(row.approval_status)}` as Parameters<typeof t>[0])}
                      {row.submitted_by_producer === true ? ` · ${t("byProducer")}` : ""}
                    </p>
                  )}
                  {entity === "persons" && <p className="text-xs text-gray-400">{String(row.role)}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {entity === "productions" && row.approval_status === "pending" && (
                    <>
                      <Button size="sm" disabled={busy} onClick={() => void decide(row, "approved")}>
                        {t("approve")}
                      </Button>
                      <Button size="sm" variant="destructive" disabled={busy} onClick={() => void decide(row, "rejected")}>
                        {t("reject")}
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingId(row.id);
                      setForm(rowToForm(entity, row));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    {t("edit")}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => void remove(row)}>
                    {t("delete")}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {total > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          pageSizeOptions={PAGE_SIZES}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      )}
    </div>
  );
}
