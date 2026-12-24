/**
 * GET /api/plays/[id]/can-edit
 *   Whether the caller may edit this play and its poster (admin, or verified
 *   producer of the play). Response: { can_edit: boolean }. Never 401/403, so
 *   the UI can call it for any visitor; 404 if the play does not exist.
 */
import { AuthError } from "@/lib/auth";
import { errorResponse, parseId } from "@/lib/api";
import { requirePlayEditor } from "@/lib/production-access";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    try {
      await requirePlayEditor(request, id);
      return Response.json({ can_edit: true });
    } catch (err) {
      if (err instanceof AuthError) return Response.json({ can_edit: false });
      throw err;
    }
  } catch (err) {
    return errorResponse(err);
  }
}
