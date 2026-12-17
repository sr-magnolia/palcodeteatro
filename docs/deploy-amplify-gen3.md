# Deploy to AWS Amplify (Gen 3)

Hosting moves to Amplify Gen 3. The Gen 2 backend (`amplify/`) stays and is deployed from GitHub Actions
(`.github/workflows/deploy.yml`). Source: https://docs.aws.amazon.com/amplify/latest/userguide/migrate-app.html

Repo files: `amplify.jsonc` (build settings), `scripts/amplify-build.sh` (service-side build),
`.github/workflows/deploy.yml` (test, migrate, backend, app). `amplify.yml` is kept until cutover
because the old Amplify Hosting app still uses it. Do not delete the old Hosting app: the Gen 2 backend
stays linked to its app ID and branch.

## Region
The app runs in **us-west-2**. Set the GitHub variable `AWS_REGION=us-west-2`, run every `aws amplifygen3` and `ampx` command with `--region us-west-2` (or `AWS_REGION=us-west-2`), and deploy the Gen 2 backend in that region: its CloudFormation stack must exist there, or `ampx generate outputs` fails with `StackDoesNotExistError`. `scripts/amplify-build.sh` defaults `AWS_REGION` to us-west-2. `COGNITO_REGION` and the `LEGACY_*` IDs must match the region of the Legacy_User_Pool, which stays where it is unless you recreate it.
## One-time setup (run by you)

1. AWS CLI v2 up to date (`aws amplifygen3 help` works); `aws login` or `aws sso login`.
2. Export current Hosting settings (app ID in `<hosting-app-id>`):
   ```bash
   aws amplify get-app --app-id <hosting-app-id> > amplify-hosting-app.json
   aws amplify list-branches --app-id <hosting-app-id> > amplify-hosting-branches.json
   aws amplify list-domain-associations --app-id <hosting-app-id> > amplify-hosting-domains.json
   ```
3. Create the app (writes `amplify.jsonc`; if it differs from the committed one, keep the committed `deploy` block):
   ```bash
   aws amplifygen3 create --name palcodeteatro --git .
   ```
4. Set variables per environment (`production` and `preview`). Backend link:
   ```bash
   aws amplifygen3 var set AMPLIFY_APP_ID <gen2-app-id> --env production
   aws amplifygen3 var set AMPLIFY_BRANCH main --env production
   ```
   Runtime variables (same names as the old console): `DATABASE_URL --secret`, `DATABASE_POOL_MAX`,
   `S3_CARDS_PUBLIC_URL`, any `APP_*`. Cognito and S3 values are generated from the backend outputs.
5. Grant the environment's IAM role read access to the backend deployment (needed by `ampx generate outputs`).
6. GitHub: create environments `production` and `preview`. Variables: `AWS_DEPLOY_ROLE_ARN`, `AWS_REGION`,
   `AMPLIFY_APP_ID`, `AMPLIFY_BRANCH`, `RUN_MIGRATIONS`, `COGNITO_REGION`, `PALCO_AWS_ACCOUNT_ID`,
   `PRODUCTION_ORIGIN`, and all `LEGACY_*` listed in `docs/deploy-amplify.md`. Secrets: `DATABASE_URL`
   (and optionally `DIRECT_URL`). The deploy role needs `AmplifyBackendDeployFullAccess` plus
   permission for `aws amplifygen3 deploy`, and a GitHub OIDC trust.
7. Deploy `preview` (workflow_dispatch), verify, then push to `main` for `production`.
8. Move the custom domain (`aws amplifygen3 domain add`). Expect a short outage.

## Differences from Amplify Hosting

- Build runs on Node 24. Variables `AWS_APP_ID` and `AWS_BRANCH` do not exist; use `AMPLIFY_APP_ID` / `AMPLIFY_BRANCH`.
- Tests, migrations and the backend deploy run in CI, not in the Amplify build.
- The backend build still reads `AWS_ACCOUNT_ID`. The workflow sets it from the GitHub variable `PALCO_AWS_ACCOUNT_ID`, because GitHub does not allow variable names starting with `GITHUB_` and the `AWS_` prefix is easy to collide with.
