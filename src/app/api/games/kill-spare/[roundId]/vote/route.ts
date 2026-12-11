/**
 * POST /api/games/kill-spare/[roundId]/vote
 *
 * Body: { kill: productionId, spare: [productionId, productionId, productionId] }
 * Exactly 1 kill and 3 spare votes covering the 4 productions of the round.
 * A round can be voted only once, and only by the user it was generated for.
 * Response 201: { tables: KillSpareTables }
 * 400 invalid ballot or id, 404 round not found (or not the caller's),
 * 409 round already voted.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject, rejectUnknownKeys } from "@/lib/api";
import { buildTables } from "@/lib/kill-spare";
import { checkBallot } from "@/lib/kill-spare-logic";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export async function POST(request: Request, ctx: { params: Promise<{ roundId: string }> }) {
  try {
    const caller = await requireAuth(request);
    const roundId = parseId((await ctx.params).roundId, "roundId");
    const body = await readJsonObject(request);
    rejectUnknownKeys(body, ["kill", "spare"]);

    const user = await ensureUser(caller);
    const round = await prisma.killSpareRound.findFirst({
      where: { id: roundId, user_id: user.id },
      select: { production_ids: true, _count: { select: { votes: true } } },
    });
    if (!round) throw new HttpError(404, "Round not found.");
    if (round._count.votes > 0) throw new HttpError(409, "This round was already voted.");

    const ballot = checkBallot(round.production_ids, body.kill, body.spare);
    if (!ballot.ok) throw new HttpError(400, ballot.error);

    try {
      // Concurrent double submissions collide on the (round_id, production_id) key.
      await prisma.killSpareVote.createMany({
        data: ballot.votes.map((v) => ({ round_id: roundId, ...v })),
      });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new HttpError(409, "This round was already voted.");
      }
      throw err;
    }

    return Response.json({ tables: await buildTables() }, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
