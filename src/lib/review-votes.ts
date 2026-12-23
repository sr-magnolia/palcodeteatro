/**
 * Like / dislike votes on reviews. One vote per user and review, stored in
 * `review_likes` (value 1 = like, -1 = dislike). Voting the same way again
 * removes the vote; voting the other way switches it.
 */
import { HttpError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export type VoteKind = "like" | "dislike";
export type VoteCounts = { like_count: number; dislike_count: number };

const VALUE: Record<VoteKind, number> = { like: 1, dislike: -1 };

export const NO_VOTES: VoteCounts = { like_count: 0, dislike_count: 0 };

export function voteKindOf(value: number | null | undefined): VoteKind | null {
  return value === 1 ? "like" : value === -1 ? "dislike" : null;
}

/** Like and dislike totals for each review id. */
export async function getVoteCounts(reviewIds: number[]): Promise<Map<number, VoteCounts>> {
  const out = new Map<number, VoteCounts>();
  if (reviewIds.length === 0) return out;
  const rows = await prisma.reviewLike.groupBy({
    by: ["review_id", "value"],
    where: { review_id: { in: reviewIds } },
    _count: { _all: true },
  });
  for (const r of rows) {
    const cur = out.get(r.review_id) ?? { like_count: 0, dislike_count: 0 };
    if (r.value === 1) cur.like_count = r._count._all;
    else if (r.value === -1) cur.dislike_count = r._count._all;
    out.set(r.review_id, cur);
  }
  return out;
}

/** Applies the caller's vote and returns the resulting state. */
export async function castVote(userSub: string, reviewId: number, kind: VoteKind) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: { user_sub: true },
  });
  if (!review) throw new HttpError(404, "Review not found.");
  if (review.user_sub === userSub) {
    throw new HttpError(422, "You cannot vote on your own review.");
  }
  const key = { user_sub_review_id: { user_sub: userSub, review_id: reviewId } };
  const value = VALUE[kind];
  const myVote = await prisma.$transaction(async (tx) => {
    const existing = await tx.reviewLike.findUnique({ where: key });
    if (existing && existing.value === value) {
      await tx.reviewLike.delete({ where: key });
      return null;
    }
    if (existing) {
      await tx.reviewLike.update({ where: key, data: { value } });
    } else {
      await tx.reviewLike.create({ data: { user_sub: userSub, review_id: reviewId, value } });
    }
    return kind;
  });
  const counts = (await getVoteCounts([reviewId])).get(reviewId) ?? NO_VOTES;
  return { my_vote: myVote, liked: myVote === "like", ...counts };
}
