/**
 * Play poster upload and play editing by producers. Real route handlers and
 * auth code run; Prisma (fake on globalThis), the JWKS fetch and S3 are stubbed.
 *
 * Rules under test:
 *   - admin: may edit any play
 *   - verified producer: only plays with a production they created or that
 *     belongs to one of their companies
 *   - anyone else: 401 / 403
 */
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { NextRequest } from "next/server";
import { installFakePrisma, setupTestAuth } from "./test-support";

type Handler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;

const PLAY_ID = 7;
const ctx = (id: number | string = PLAY_ID) => ({ params: Promise.resolve({ id: String(id) }) });
const s3 = mockClient(S3Client);

// Play row and the producer's relationship to it, mutated per test.
let photoKey: string | null = null;
let producerLinked = true;
let lastProductionQuery: unknown;
let lastPlayUpdate: { where: unknown; data: Record<string, unknown> } | null = null;

const fakePrisma = {
  user: {
    findUnique: async () => ({ id: 42, username: "producer" }),
  },
  play: {
    findUnique: async ({ where }: { where: { id: number } }) =>
      where.id === PLAY_ID ? { id: PLAY_ID, photo_key: photoKey } : null,
    update: async (args: { where: unknown; data: Record<string, unknown> }) => {
      lastPlayUpdate = args;
      if ("photo_key" in args.data) photoKey = args.data.photo_key as string | null;
      return { id: PLAY_ID, title_es: "Obra", photo_key: photoKey, ...args.data };
    },
  },
  production: {
    findFirst: async (args: unknown) => {
      lastProductionQuery = args;
      return producerLinked ? { id: 1 } : null;
    },
  },
};

let playById: { PUT: Handler };
let photo: { POST: Handler; DELETE: Handler };
let canEdit: { GET: Handler };
let mintToken: (o?: { sub?: string; groups?: string[] }) => Promise<string>;

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);

function req(url: string, o: { method?: string; token?: string; body?: BodyInit; json?: unknown } = {}) {
  return new NextRequest(`http://localhost${url}`, {
    method: o.method ?? "GET",
    headers: {
      ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}),
      ...(o.json !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: o.json !== undefined ? JSON.stringify(o.json) : o.body,
  });
}

function upload(token: string | undefined, bytes: Uint8Array = PNG, type = "image/png") {
  const form = new FormData();
  form.set("file", new File([bytes as BlobPart], "poster", { type }));
  return req(`/api/plays/${PLAY_ID}/photo`, { method: "POST", token, body: form });
}

before(async () => {
  process.env.BUCKET_NAME = "test-bucket";
  process.env.BUCKET_REGION = "us-west-2";
  process.env.AWS_ACCESS_KEY_ID = "test";
  process.env.AWS_SECRET_ACCESS_KEY = "test";
  installFakePrisma(fakePrisma);
  ({ mintToken } = await setupTestAuth());
  playById = (await import("@/app/api/plays/[id]/route")) as never;
  photo = (await import("@/app/api/plays/[id]/photo/route")) as never;
  canEdit = (await import("@/app/api/plays/[id]/can-edit/route")) as never;
});

beforeEach(() => {
  s3.reset();
  s3.on(PutObjectCommand).resolves({});
  s3.on(DeleteObjectCommand).resolves({});
  photoKey = null;
  producerLinked = true;
  lastProductionQuery = undefined;
  lastPlayUpdate = null;
});

test("upload without a token is 401, as a spectator 403", async () => {
  assert.equal((await photo.POST(upload(undefined), ctx())).status, 401);
  const spectator = await mintToken({ sub: "s1", groups: ["spectator"] });
  assert.equal((await photo.POST(upload(spectator), ctx())).status, 403);
  assert.equal(s3.commandCalls(PutObjectCommand).length, 0);
});

test("a producer not linked to the play cannot upload or edit it", async () => {
  producerLinked = false;
  const token = await mintToken({ sub: "p1", groups: ["producer"] });
  assert.equal((await photo.POST(upload(token), ctx())).status, 403);
  const put = await playById.PUT(
    req(`/api/plays/${PLAY_ID}`, { method: "PUT", token, json: { genre: "Drama" } }),
    ctx(),
  );
  assert.equal(put.status, 403);
  assert.equal(lastPlayUpdate, null);
  assert.equal(s3.commandCalls(PutObjectCommand).length, 0);
});

test("a linked producer uploads a poster, stores its key and gets a pre-signed URL", async () => {
  const token = await mintToken({ sub: "p1", groups: ["producer"] });
  const res = await photo.POST(upload(token), ctx());
  assert.equal(res.status, 201);
  const { photo_url } = (await res.json()) as { photo_url: string };
  assert.match(photo_url, /^https:\/\/test-bucket\.s3\.us-west-2\.amazonaws\.com\/plays\/7\//);
  const put = s3.commandCalls(PutObjectCommand)[0]?.args[0].input;
  assert.match(put?.Key ?? "", /^plays\/7\/.+\.png$/);
  assert.equal(put?.ContentType, "image/png");
  assert.equal(photoKey, put?.Key);
  // The ownership check asks for the caller's own or their company's production.
  assert.deepEqual(
    (lastProductionQuery as { where: { play_id: number } }).where.play_id,
    PLAY_ID,
  );
});

test("replacing a poster deletes the previous object", async () => {
  photoKey = "plays/7/old.png";
  const token = await mintToken({ sub: "p1", groups: ["producer"] });
  assert.equal((await photo.POST(upload(token), ctx())).status, 201);
  const deleted = s3.commandCalls(DeleteObjectCommand)[0]?.args[0].input;
  assert.equal(deleted?.Key, "plays/7/old.png");
});

test("rejects non-images, spoofed content types and oversized files with 400", async () => {
  const token = await mintToken({ sub: "a1", groups: ["admin"] });
  const gif = await photo.POST(upload(token, new Uint8Array([0x47, 0x49, 0x46]), "image/gif"), ctx());
  assert.equal(gif.status, 400);
  const spoof = await photo.POST(upload(token, new Uint8Array([1, 2, 3, 4]), "image/png"), ctx());
  assert.equal(spoof.status, 400);
  const big = new Uint8Array(5 * 1024 * 1024 + 1);
  big.set(PNG);
  assert.equal((await photo.POST(upload(token, big), ctx())).status, 400);
  assert.equal(s3.commandCalls(PutObjectCommand).length, 0);
});

test("admin can upload to a play with no production of their own; unknown play is 404", async () => {
  producerLinked = false;
  const token = await mintToken({ sub: "a1", groups: ["admin"] });
  assert.equal((await photo.POST(upload(token), ctx())).status, 201);
  assert.equal((await photo.POST(upload(token), ctx(999))).status, 404);
});

test("DELETE removes the poster key and the object", async () => {
  photoKey = "plays/7/old.png";
  const token = await mintToken({ sub: "p1", groups: ["producer"] });
  const res = await photo.DELETE(req(`/api/plays/${PLAY_ID}/photo`, { method: "DELETE", token }), ctx());
  assert.equal(res.status, 204);
  assert.equal(photoKey, null);
  assert.equal(s3.commandCalls(DeleteObjectCommand)[0]?.args[0].input.Key, "plays/7/old.png");
});

test("a linked producer edits play data; the response never exposes photo_key", async () => {
  photoKey = "plays/7/p.png";
  const token = await mintToken({ sub: "p1", groups: ["producer"] });
  const res = await playById.PUT(
    req(`/api/plays/${PLAY_ID}`, {
      method: "PUT",
      token,
      json: { title_es: "Nuevo título", premiere_year: 2020 },
    }),
    ctx(),
  );
  assert.equal(res.status, 200);
  assert.deepEqual(lastPlayUpdate?.data, { title_es: "Nuevo título", premiere_year: 2020 });
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.title_es, "Nuevo título");
  assert.equal("photo_key" in body, false);
  assert.match(String(body.photo_url), /plays\/7\/p\.png/);
});

test("PUT cannot set photo_key directly and rejects empty bodies", async () => {
  const token = await mintToken({ sub: "p1", groups: ["producer"] });
  const injected = await playById.PUT(
    req(`/api/plays/${PLAY_ID}`, { method: "PUT", token, json: { photo_key: "evil" } }),
    ctx(),
  );
  assert.equal(injected.status, 400);
  const empty = await playById.PUT(req(`/api/plays/${PLAY_ID}`, { method: "PUT", token, json: {} }), ctx());
  assert.equal(empty.status, 400);
});

test("can-edit reports true for a linked producer, false for visitors and spectators", async () => {
  const get = async (token?: string) =>
    (await (await canEdit.GET(req(`/api/plays/${PLAY_ID}/can-edit`, { token }), ctx())).json()) as {
      can_edit: boolean;
    };
  assert.equal((await get(await mintToken({ sub: "p1", groups: ["producer"] }))).can_edit, true);
  assert.equal((await get()).can_edit, false);
  assert.equal((await get(await mintToken({ sub: "s1", groups: ["spectator"] }))).can_edit, false);
  producerLinked = false;
  assert.equal((await get(await mintToken({ sub: "p1", groups: ["producer"] }))).can_edit, false);
});
