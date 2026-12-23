/**
 * Social activity feed (Requirement 4): recent activity of the users the
 * caller follows. Three kinds: viewed performances (diary entries), new
 * reviews and created lists. Only public fields are exposed (never diary
 * notes, seats, emails or Cognito subs). Wishlists are not feed material.
 *
 * Pagination is keyset-based on `created_at` (`before` = ISO timestamp).
 */

import { prisma } from "@/lib/prisma";
import { getVoteCounts, voteKindOf, type VoteKind } from "@/lib/review-votes";

export const FEED_MAX_PAGE_SIZE = 50;
export const FEED_DEFAULT_PAGE_SIZE = 20;
const REVIEW_EXCERPT_MAX = 280;

export type FeedActor = { username: string | null; display_name: string };

export type FeedProduction = {
  id: number;
  play_id: number;
  title_es: string;
  title_en: string;
  city: string;
  country: string;
};

type Base = { id: string; created_at: string; actor: FeedActor };

export type FeedItem =
  | (Base & { type: "diary"; seen_at: string; production: FeedProduction })
  | (Base & {
      type: "review";
      review_id: number;
      overall_score: number | null;
      excerpt: string | null;
      has_spoiler: boolean;
      like_count: number;
      dislike_count: number;
      /** The caller's own vote on this review. */
      my_vote: VoteKind | null;
      production: FeedProduction;
    })
  | (Base & { type: "list"; list_id: number; name: string; item_count: number });

export type FeedPage = { data: FeedItem[]; next_before: string | null };

const productionSelect = {
  id: true,
  play_id: true,
  city: true,
  country: true,
  play: { select: { title_es: true, title_en: true } },
} as const;

function toProduction(p: {
  id: number;
  play_id: number;
  city: string;
  country: string;
  play: { title_es: string; title_en: string };
}): FeedProduction {
  return {
    id: p.id,
    play_id: p.play_id,
    title_es: p.play.title_es,
    title_en: p.play.title_en,
    city: p.city,
    country: p.country,
  };
}

function excerpt(text: string | null): string | null {
  const t = text?.trim();
  if (!t) return null;
  return t.length > REVIEW_EXCERPT_MAX ? `${t.slice(0, REVIEW_EXCERPT_MAX - 1)}…` : t;
}

/** Recent activity of everyone `followerId` follows, newest first. */
export async function getFeed(
  followerId: number,
  opts: {
    limit: number;
    before?: Date;
    /** Cognito sub of the caller, to report their own votes. */
    viewerSub?: string;
  },
): Promise<FeedPage> {
  const follows = await prisma.follow.findMany({
    where: { follower_id: followerId },
    select: { followee: { select: { id: true, cognito_sub: true, username: true, display_name: true } } },
  });
  if (follows.length === 0) return { data: [], next_before: null };

  const bySub = new Map<string, FeedActor>();
  const byId = new Map<number, FeedActor>();
  for (const { followee } of follows) {
    const actor = { username: followee.username, display_name: followee.display_name };
    bySub.set(followee.cognito_sub, actor);
    byId.set(followee.id, actor);
  }

  const { limit, before } = opts;
  const createdAt = before ? { lt: before } : undefined;
  const take = limit + 1;
  const order = [{ created_at: "desc" as const }, { id: "desc" as const }];

  const [diary, reviews, lists] = await Promise.all([
    prisma.diaryEntry.findMany({
      where: { user_sub: { in: [...bySub.keys()] }, created_at: createdAt },
      orderBy: order,
      take,
      select: {
        id: true,
        user_sub: true,
        seen_at: true,
        created_at: true,
        production: { select: productionSelect },
      },
    }),
    prisma.review.findMany({
      where: { user_sub: { in: [...bySub.keys()] }, is_hidden: false, created_at: createdAt },
      orderBy: order,
      take,
      select: {
        id: true,
        user_sub: true,
        overall_score: true,
        review_text: true,
        has_spoiler: true,
        created_at: true,
        production: { select: productionSelect },
      },
    }),
    prisma.list.findMany({
      where: { user_id: { in: [...byId.keys()] }, is_wishlist: false, created_at: createdAt },
      orderBy: order,
      take,
      select: {
        id: true,
        user_id: true,
        name: true,
        created_at: true,
        _count: { select: { items: true } },
      },
    }),
  ]);

  const reviewIds = reviews.map((r) => r.id);
  const [counts, mine] = await Promise.all([
    getVoteCounts(reviewIds),
    opts.viewerSub && reviewIds.length > 0
      ? prisma.reviewLike.findMany({
          where: { user_sub: opts.viewerSub, review_id: { in: reviewIds } },
          select: { review_id: true, value: true },
        })
      : Promise.resolve([] as { review_id: number; value: number }[]),
  ]);
  const myVotes = new Map(mine.map((v) => [v.review_id, voteKindOf(v.value)]));

  const items: FeedItem[] = [
    ...diary.map(
      (e): FeedItem => ({
        type: "diary",
        id: `diary-${e.id}`,
        created_at: e.created_at.toISOString(),
        actor: bySub.get(e.user_sub)!,
        seen_at: e.seen_at.toISOString(),
        production: toProduction(e.production),
      }),
    ),
    ...reviews.map(
      (r): FeedItem => ({
        type: "review",
        id: `review-${r.id}`,
        created_at: r.created_at.toISOString(),
        actor: bySub.get(r.user_sub)!,
        review_id: r.id,
        overall_score: r.overall_score == null ? null : Number(r.overall_score),
        // Spoiler reviews never leak their text through the feed.
        excerpt: r.has_spoiler ? null : excerpt(r.review_text),
        has_spoiler: r.has_spoiler,
        like_count: counts.get(r.id)?.like_count ?? 0,
        dislike_count: counts.get(r.id)?.dislike_count ?? 0,
        my_vote: myVotes.get(r.id) ?? null,
        production: toProduction(r.production),
      }),
    ),
    ...lists.map(
      (l): FeedItem => ({
        type: "list",
        id: `list-${l.id}`,
        created_at: l.created_at.toISOString(),
        actor: byId.get(l.user_id)!,
        list_id: l.id,
        name: l.name,
        item_count: l._count.items,
      }),
    ),
  ].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : a.id < b.id ? 1 : -1));

  const data = items.slice(0, limit);
  const hasMore = items.length > limit;
  return { data, next_before: hasMore ? data[data.length - 1].created_at : null };
}
