/**
 * POST /api/admin/productions/[id]/photo   multipart/form-data, field "file"
 *   Admin only. Uploads a production photo (JPEG/PNG/WebP, max 5 MB) to S3 and
 *   stores its key on the production. Response: { photo_url } (pre-signed).
 *
 * DELETE /api/admin/productions/[id]/photo
 *   Admin only. Removes the photo. Response: 204.
 */
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import {
  PHOTO_MAX_BYTES,
  deleteMediaObject,
  presignedMediaUrl,
  uploadProductionPhoto,
} from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    await requireRole(request, "admin");
    const id = parseId((await ctx.params).id);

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

    const production = await prisma.production.findUnique({
      where: { id },
      select: { photo_key: true },
    });
    if (!production) throw new HttpError(404, "Production not found.");

    const key = await uploadProductionPhoto(id, new Uint8Array(await file.arrayBuffer()), file.type);
    await prisma.production.update({ where: { id }, data: { photo_key: key } });

    if (production.photo_key) {
      await deleteMediaObject(production.photo_key).catch((e) =>
        console.error("Could not delete previous production photo", e),
      );
    }
    return Response.json({ photo_url: await presignedMediaUrl(key) }, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    await requireRole(request, "admin");
    const id = parseId((await ctx.params).id);
    const production = await prisma.production.findUnique({
      where: { id },
      select: { photo_key: true },
    });
    if (!production) throw new HttpError(404, "Production not found.");
    if (production.photo_key) {
      await prisma.production.update({ where: { id }, data: { photo_key: null } });
      await deleteMediaObject(production.photo_key).catch((e) =>
        console.error("Could not delete production photo", e),
      );
    }
    return new Response(null, { status: 204 });
  } catch (err) {
    return fail(err);
  }
}
