/**
 * Followed companies and their active-season progress (Requirement 6.4).
 */
import { prisma } from "@/lib/prisma";
import { seasonPlayIds, seasonProgress, type SeasonProgress } from "@/lib/season-logic";

export type CompanySeasonProgress = SeasonProgress & { company_id: number; company_name: string };

/** One entry per company the user follows: plays of its active season and how many were seen. */
export async function getSeasonProgress(
  userId: number,
  userSub: string,
  now = new Date(),
): Promise<CompanySeasonProgress[]> {
  const follows = await prisma.companyFollow.findMany({
    where: { user_id: userId },
    orderBy: { created_at: "asc" },
    include: {
      company: {
        include: {
          production_links: {
            where: { production: { approval_status: "approved" } },
            select: { production: { select: { play_id: true, start_date: true, end_date: true } } },
          },
        },
      },
    },
  });
  if (follows.length === 0) return [];

  const seasons = follows.map((f) => seasonPlayIds(f.company.production_links.map((l) => l.production), now));
  const allPlayIds = [...new Set(seasons.flat())];
  const seen =
    allPlayIds.length === 0
      ? []
      : await prisma.diaryEntry.findMany({
          where: { user_sub: userSub, production: { play_id: { in: allPlayIds } } },
          select: { production: { select: { play_id: true } } },
        });
  const seenPlays = seen.map((e) => e.production.play_id);

  return follows.map((f, i) => ({
    company_id: f.company_id,
    company_name: f.company.name,
    ...seasonProgress(seasons[i], seenPlays),
  }));
}
