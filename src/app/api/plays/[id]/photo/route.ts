/**
 * POST /api/plays/[id]/photo   multipart/form-data, field "file"
 *   Admin, or a verified producer of the play. Uploads the play poster
 *   (JPEG/PNG/WebP, max 5 MB) to S3 and stores its key on the play, replacing
 *   the previous one. Response 201: { photo_url } (pre-signed).
 *
 * DELETE /api/plays/[id]/photo
 *   Same access. Removes the poster. Response: 204.
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { requirePlayEditor } from "@/lib/production-access";
import { prisma } from "@/lib/prisma";
import { PHOTO_MAX_BYTES, deleteMediaObject, uploadPlayPhoto } from "@/lib/storage";
import { playPhotoUrl } from "@/lib/play-photo";

type Ctx = { params: Promise<{ id: string }> };

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const id = parseId((await ctx.params).id);
    const { play } = await requirePlayEditor(request, id);

    // Reject oversized bodies before buffering them (multipart overhead allowance).
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > PHOTO_MAX_BYTES + 64 * 1024) {
      throw new HttpError(400, "Photo is too large.");
    }
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new HttpError(400, "Request body must be multipart/form-data.");
    }
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, `"file" is required.`);

    const key = await uploadPlayPhoto(id, new Uint8Array(await file.arrayBuffer()), file.type);
    await prisma.play.update({ where: { id }, data: { photo_key: key } });
    if (play.photo_key) {
      await deleteMediaObject(play.photo_key).catch((e) =>
        console.error("Could not delete previous play photo", e),
      );
    }
    return Response.json({ photo_url: await playPhotoUrl(key) }, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const id = parseId((await ctx.params).id);
    const { play } = await requirePlayEditor(request, id);
    if (play.photo_key) {
      await prisma.play.update({ where: { id }, data: { photo_key: null } });
      await deleteMediaObject(play.photo_key).catch((e) =>
        console.error("Could not delete play photo", e),
      );
    }
    return new Response(null, { status: 204 });
  } catch (err) {
    return fail(err);
  }
}
