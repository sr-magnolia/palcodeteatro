"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { authFetch, getIdToken } from "@/lib/client-auth";

type VoteState = { my_vote: "like" | "dislike" | null; like_count: number; dislike_count: number };

/** Thumbs up / down on a review. Own reviews are read-only; anonymous visitors are asked to sign in. */
export function VoteButtons({
  review,
}: {
  review: {
    id: number;
    is_mine?: boolean;
    my_vote?: "like" | "dislike" | null;
    like_count?: number;
    dislike_count?: number;
  };
}) {
  const t = useTranslations("review");
  const [state, setState] = useState<VoteState>({
    my_vote: review.my_vote ?? null,
    like_count: review.like_count ?? 0,
    dislike_count: review.dislike_count ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const own = review.is_mine === true;

  async function vote(kind: "like" | "dislike") {
    if (own || busy) return;
    setMessage(null);
    if (!(await getIdToken())) return setMessage(t("loginToVote"));
    setBusy(true);
    try {
      const res = await authFetch(`/api/reviews/${review.id}/${kind}`, { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      setState((await res.json()) as VoteState);
    } catch {
      setMessage(t("errorVote"));
    } finally {
      setBusy(false);
    }
  }

  const base =
    "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold disabled:cursor-not-allowed disabled:opacity-60";
  const on = "border-palco-gold bg-palco-gold/10 text-palco-gold";
  const off = "border-palco-border text-gray-400 hover:text-white";
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={state.my_vote === "like"}
        aria-label={t("like")}
        title={own ? t("ownReview") : t("like")}
        disabled={own || busy}
        onClick={() => void vote("like")}
        className={`${base} ${state.my_vote === "like" ? on : off}`}
      >
        <span aria-hidden>👍</span> {state.like_count}
      </button>
      <button
        type="button"
        aria-pressed={state.my_vote === "dislike"}
        aria-label={t("dislike")}
        title={own ? t("ownReview") : t("dislike")}
        disabled={own || busy}
        onClick={() => void vote("dislike")}
        className={`${base} ${state.my_vote === "dislike" ? on : off}`}
      >
        <span aria-hidden>👎</span> {state.dislike_count}
      </button>
      {message && (
        <span role="status" className="text-xs text-gray-500">
          {message}
        </span>
      )}
    </div>
  );
}
