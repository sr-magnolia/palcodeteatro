# Deploy to AWS Amplify (Gen 3)

Everything runs on Amplify Gen 3 in **us-west-2**, app `palcodeteatro`, environments `preview` and `production`:

| Piece | Where it lives |
|---|---|
| Site (Next.js SSR) | `amplify.jsonc` `deploy`, built by `scripts/amplify-build.sh` |
| Database (Postgres) | the environment's Gen 3 backend; schema in `migrations/`, applied by every deploy |
| Sign-in (email + password) | the same backend; settings in `amplify.jsonc` `backend.auth` |
| Roles (spectator, actor, producer, admin) | table `user_roles`; every signed-in user is a spectator |
| Files (production photos, share cards) | S3 bucket per environment, connected as an integration |

There is no Gen 2 backend, no Cognito user pool and no `DATABASE_URL`.

## How the code connects

- **Browser sign-in:** `src/lib/backend-client.ts` (`createClient` with `AMPLIFY_BACKEND_URL` and
  `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, inlined at build by `next.config.ts`). `src/lib/client-auth.ts`
  sends the session JWT as `Authorization: Bearer` to the API routes.
- **API routes:** `src/lib/auth.ts` verifies that JWT against `<AMPLIFY_BACKEND_URL>/auth/jwks` and reads
  the user's roles from `user_roles`. The JWT `sub` is stored in `users.cognito_sub` (legacy column name).
- **Database:** `src/lib/prisma.ts` connects Prisma through `@aws-amplifygen3/db-js` (short-lived token,
  no password). This is the admin role, which RLS does not filter; the browser never uses the Data API,
  so the tables have RLS on and no grants (`migrations/20260101000000_server_only_access.sql`).
- **S3:** `src/lib/storage.ts` and `src/lib/cards.ts` read `BUCKET_NAME` / `BUCKET_REGION` from the
  integration. `productions/*` is private (pre-signed URLs); `cards/*` is public-read by bucket policy.

## AWS resources

| Resource | preview | production |
|---|---|---|
| S3 bucket | `palcodeteatro-media-preview-411156015027` | `palcodeteatro-media-production-411156015027` |
| Integration | `palco_media_preview` | `palco_media_production` |

Each bucket: SSE-S3, `BucketOwnerEnforced`, public ACLs blocked, a policy that allows public `GET` on
`cards/*` only and denies non-TLS requests, and CORS `GET`/`HEAD`.

## Deploy

```bash
aws amplifygen3 deploy --env preview      # default; check it before production
aws amplifygen3 deploy --env production
```

The GitHub workflow (`.github/workflows/deploy.yml`) runs the tests, then the same deploy.

## Schema changes

Add a new file, never edit an applied one:

```bash
aws amplifygen3 local migration create --description "add something"   # writes migrations/<timestamp>_add_something.sql
```

Keep `prisma/schema.prisma` in step (it generates the client); Prisma can write the SQL with
`prisma migrate diff`, but never run `prisma migrate dev` or `prisma db push`.

## Granting the first admin

Roles are rows in `user_roles`. After the person signs up and opens the site once (which creates their
`users` row), run against the environment:

```bash
aws amplifygen3 db query --env production \
  "insert into user_roles (user_id, role, verified_at) select id, 'admin', now() from users where email = '<email>' on conflict (user_id, role) do update set verified_at = now()"
```

`db query` runs psql in Docker (or pass `--psql <path>` to a psql 16+). In `preview`, each git branch has
its own database: add `--branch-arn` (the command lists them). Later approvals of actor and producer go
through the admin screen (`/api/admin/verify-role`).

## Local development

`aws amplifygen3 local run` (needs Docker) starts the backend, applies `migrations/` and starts `next dev`
with the backend variables. For S3, `aws amplifygen3 var download .env.local -e preview`.
