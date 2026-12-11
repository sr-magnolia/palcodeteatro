# Deploy to AWS Amplify Hosting

The repo ships an `amplify.yml` build spec. These steps are manual, in the AWS console.

## 1. Connect the repository
1. Amplify console > **Create new app** > **Host web app** > **GitHub**.
2. Authorize the Amplify GitHub app and pick this repository and the `main` branch.
3. Amplify detects Next.js (SSR). Keep the `amplify.yml` found in the repo. Set the platform to **Web compute** (SSR) and Node 20+.

## 2. Environment variables
In **Hosting > Environment variables**, add (names and meanings in `.env.example`):

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Aurora Serverless v2, task 38) |
| `NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID` | Required at build time |
| `COGNITO_REGION`, `COGNITO_USER_POOL_ID` | Server-side auth |
| `S3_CARDS_BUCKET`, `S3_CARDS_REGION` | Optional `S3_CARDS_PUBLIC_URL` |
| `RUN_MIGRATIONS` | Leave unset until the database exists. Set to `true` to run `prisma migrate deploy` on `main` builds. |

`amplify.yml` copies `DATABASE_URL`, `NEXT_PUBLIC_*`, `COGNITO_*` and `S3_CARDS_*` into `.env.production` so the SSR runtime sees them.

## 3. AWS credentials
Do not add access keys as variables (the `AWS_` prefix is reserved). Instead, in **App settings > IAM roles**, attach a compute role allowing `s3:PutObject`/`s3:GetObject` on the cards bucket and `cognito-idp:AdminAddUserToGroup` on the user pool.

## 4. Database access
`prisma migrate deploy` runs in the Amplify build container, so the database must be reachable from it (public endpoint with restricted security group, or a VPC-connected build). Resolve this in task 38 before enabling `RUN_MIGRATIONS`.

## 5. Verify
1. Save and deploy. The build should run `npm ci`, `prisma generate`, and `next build` without manual steps.
2. Open the Amplify URL and check the home page and `/login`.
3. Push a trivial commit to `main` and confirm a new build starts automatically and the app updates.
