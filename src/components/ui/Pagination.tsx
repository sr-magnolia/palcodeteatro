"use client";

import { useTranslations } from "next-intl";
import { pageItems, totalPagesFor } from "@/lib/pagination";

const INPUT =
  "h-8 rounded-md border border-palco-border bg-palco-surface-2 px-2 text-xs text-white";
const PAGE_BTN =
  "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50";

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  pageSizeOptions: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

/** Page-size selector, "showing X–Y of N" summary and numbered page buttons. */
export function Pagination({
  page,
  pageSize,
  total,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const t = useTranslations("pagination");
  const totalPages = totalPagesFor(total, pageSize);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label={t("label")}
      className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400"
    >
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          {t("perPage")}
          <select
            className={INPUT}
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <span aria-live="polite">{t("showing", { from, to, total })}</span>
      </div>

      <ul className="flex flex-wrap items-center gap-1">
        <li>
          <button
            type="button"
            className={`${PAGE_BTN} border-palco-border text-gray-300 hover:bg-palco-surface-2`}
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            {t("previous")}
          </button>
        </li>
        {pageItems(page, totalPages).map((item, i) =>
          item === "gap" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1">
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                aria-label={t("goToPage", { page: item })}
                aria-current={item === page ? "page" : undefined}
                className={`${PAGE_BTN} ${
                  item === page
                    ? "border-palco-gold bg-palco-gold font-semibold text-palco-dark"
                    : "border-palco-border text-gray-300 hover:bg-palco-surface-2"
                }`}
                onClick={() => onPageChange(item)}
              >
                {item}
              </button>
            </li>
          ),
        )}
        <li>
          <button
            type="button"
            className={`${PAGE_BTN} border-palco-border text-gray-300 hover:bg-palco-surface-2`}
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            {t("next")}
          </button>
        </li>
      </ul>
    </nav>
  );
}
