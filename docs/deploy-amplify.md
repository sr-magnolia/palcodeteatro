# Deploy to AWS Amplify Hosting

The repo ships an `amplify.yml` build spec and an Amplify Gen 2 backend under `amplify/` (Cognito references, Post Confirmation trigger, S3 storage). These steps are manual, in the AWS console.

## 1. Connect the repository
1. Amplify console > **Create new app** > **Host web app** > **GitHub**.
2. Authorize the Amplify GitHub app and pick this repository and the `main` branch.
3. Amplify detects Next.js (SSR). Keep the `amplify.yml` found in the repo. Set the platform to **Web compute** (SSR) and Node 20+.

## 2. Environment variables
In **Hosting > Environment variables**, add (names and meanings in `.env.example`).

### Variables you set in the console

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Aurora Serverless v2, task 38) |
| `RUN_MIGRATIONS` | Leave unset until the database exists. Set to `true` to run `prisma migrate deploy` on `main` builds. |
| `S3_CARDS_PUBLIC_URL` | Optional |
| `COGNITO_REGION` | Region of the Legacy_User_Pool. Also read by `amplify/backend.ts` at build time to build the user pool ARN. |

### Build-time variables read by `amplify/`
These are read only while the backend is built or deployed. The running application does not use them.

| Variable | Notes |
| --- | --- |
| `LEGACY_USER_POOL_ID` | ID of the existing Legacy_User_Pool |
| `LEGACY_USER_POOL_CLIENT_ID` | App client of that pool |
| `LEGACY_IDENTITY_POOL_ID` | Identity pool created by `scripts/migration/bootstrap-identity-pool.sh` |
| `LEGACY_AUTH_ROLE_ARN`, `LEGACY_UNAUTH_ROLE_ARN` | Identity pool authenticated and unauthenticated roles |
| `LEGACY_SPECTATOR_GROUP_ROLE_ARN`, `LEGACY_ACTOR_GROUP_ROLE_ARN`, `LEGACY_PRODUCER_GROUP_ROLE_ARN`, `LEGACY_ADMIN_GROUP_ROLE_ARN` | One role per Cognito group |
| `COGNITO_REGION` | See above |
| `AWS_ACCOUNT_ID` | Account that owns the user pool. Used with `COGNITO_REGION` and `LEGACY_USER_POOL_ID` to build the user pool ARN. |
| `PRODUCTION_ORIGIN` | Production domain (for example `https://example.com`) allowed by the S3 CORS rules for `GET` and `HEAD`. `http://localhost:3000` is always allowed. |

The build fails with an error naming the variable if any of these is missing.

> **Reserved prefix.** Amplify reserves the `AWS_` prefix for its own variables, so the console may refuse to save `AWS_ACCOUNT_ID`. If it does, choose a different name (for example `PALCO_AWS_ACCOUNT_ID`), set that in the console, and change the `requireEnv('AWS_ACCOUNT_ID')` call in `amplify/backend.ts` and the entry in `.env.example` to match.

### Per-branch handling
- The `LEGACY_*` variables, `COGNITO_REGION` and `AWS_ACCOUNT_ID` are identical on every branch, because every branch references the same Legacy_User_Pool and identity pool roles. Set them once for **All branches**.
- `PRODUCTION_ORIGIN` can be overridden per branch if a branch has its own domain.
- Each branch gets its own S3 bucket, created by the `backend` phase. Its name and region are not set by hand. The `backend` phase writes them (together with the pool and client IDs) into `.env.production` from `amplify_outputs.json`.

`amplify.yml` copies `DATABASE_URL`, `NEXT_PUBLIC_*`, `COGNITO_*`, `S3_MEDIA_*` and `S3_CARDS_*` into `.env.production` so the SSR runtime sees them.

## 3. Backend build phase
`amplify.yml` has a `backend` phase that runs after the tests and before the frontend build:

```
npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID
```

In the frontend `preBuild`, after the backend deploy, the build then:
1. runs `npx ampx generate outputs` to create `amplify_outputs.json`;
2. runs `node scripts/write-env-from-outputs.mjs .env.production` to write the Cognito and S3 variables;
3. runs `bash scripts/check-required-env.sh`, which fails the build and names any missing variable.

## 4. Sandbox workflow (local development)
A Sandbox is a personal backend deployment for local work. It needs the same build-time variables in your shell or `.env`.

```
npx ampx sandbox
node scripts/write-env-from-outputs.mjs .env.local
```

Run the second command once the Sandbox has deployed and written `amplify_outputs.json`. It fills `.env.local` with the generated variables and keeps values already in the file. `amplify_outputs.json` and `.amplify/` are git-ignored.

## 5. AWS credentials and the Compute_Role
Do not add access keys as variables (the `AWS_` prefix is reserved). Amplify Gen 2 does not grant the backend resources to Hosting SSR compute automatically, so the server code has no S3 or Cognito Admin access until you attach a policy.

1. Open `docs/iam/compute-role-policy.json` and replace the placeholders: the media bucket name, the cards bucket name and the user pool ARN. Use the bucket names from `amplify_outputs.json` of the branch you are configuring.
2. In **App settings > IAM roles**, open the compute role for the branch (create one if needed).
3. Add the edited document as an inline or customer-managed policy on that role.

The policy allows `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on `productions/*` in the media bucket, `s3:PutObject` on `cards/*` in the cards bucket, and `cognito-idp:AdminAddUserToGroup` on the user pool. It grants no `s3:ListBucket` and no other buckets. Repeat for each branch, because each branch has its own buckets.

## 6. Database access
`prisma migrate deploy` runs in the Amplify build container, so the database must be reachable from it (public endpoint with restricted security group, or a VPC-connected build). Resolve this in task 38 before enabling `RUN_MIGRATIONS`.

## 7. Verify
1. Save and deploy. The build should run `npm ci`, `prisma generate`, the tests, the backend deploy, and `next build` without manual steps.
2. Open the Amplify URL and check the home page and `/login`.
3. Sign in, upload a production photo, and confirm it displays. This checks the Compute_Role policy.
4. Push a trivial commit to `main` and confirm a new build starts automatically and the app updates.

For the production switch from the legacy resources, follow `docs/migration-runbook.md`.
