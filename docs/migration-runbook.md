# Amplify Gen 2 migration runbook

This runbook moves production Authentication and Storage from the hand-built resources (Legacy_User_Pool, Legacy_Buckets) to the Amplify Gen 2 backend in `amplify/`. Aurora, Prisma and Amplify Hosting do not change.

Strategy (from `.kiro/specs/amplify-gen2-migration/design.md`):

- The backend uses `referenceAuth` against the Legacy_User_Pool. Users, `sub` values, passwords and groups are not migrated.
- A new identity pool and IAM roles are created, because Palco has none.
- `defineStorage` creates a new bucket. Objects are copied from the Legacy_Buckets with the same keys, so `productions.photo_key` values stay valid.
- The Compute_Role is an IAM role attached by hand to the Hosting SSR compute.

All commands below are run by an operator. Nothing in the repository runs them for you.

## Terms

| Term | Meaning |
|---|---|
| Legacy_User_Pool | The existing Cognito user pool. It stays the production pool after the Cutover. |
| Legacy_Buckets | The existing media and cards S3 buckets. |
| Legacy_Config | The environment variable values that point the app at the Legacy_User_Pool and Legacy_Buckets. |
| Compute_Role | The IAM role attached to the Hosting SSR compute. |
| Cutover | The moment production starts using the new bucket and the Amplify-managed wiring. |

## WARNING: Cognito UpdateUserPool resets settings you do not pass

> **Read this before the first deploy.**
>
> Cognito `UpdateUserPool` (used by the `AwsCustomResource` in `amplify/backend.ts` to attach the Post Confirmation trigger) resets any user pool setting not passed in the call to its default. The custom resource only passes `UserPoolId` and `LambdaConfig.PostConfirmation`. Every other mutable setting on the Legacy_User_Pool can therefore silently revert to its default when the backend deploys.
>
> Before the first deploy, the operator must:
>
> 1. Run `aws cognito-idp describe-user-pool` on the Legacy_User_Pool and save the output.
> 2. Compare these settings against Cognito defaults: password policy, MFA configuration, email and SMS configuration, other Lambda triggers, verification settings and account-recovery settings.
> 3. Add every non-default value to the custom resource `parameters` in `amplify/backend.ts`, **or** take a saved snapshot to restore from on rollback.

### Step W1: Snapshot the pool (always do this)

```bash
aws cognito-idp describe-user-pool \
  --region <region> \
  --user-pool-id <legacy-user-pool-id> \
  --output json > legacy-user-pool-snapshot-$(date +%Y%m%d).json
```

Store the file outside the repository (it contains account identifiers). The snapshot is the reference for the comparison in W2 and the source of values for a rollback restore.

### Step W2: Compare against defaults

Open the snapshot and check each area below. For each one, note whether the value differs from the Cognito default.

| Area | Snapshot path | What to look for |
|---|---|---|
| Password policy | `UserPool.Policies.PasswordPolicy` | Palco expects a minimum length of 8 with letters and numbers (Requirement 2.5). A reset would change length and character requirements. |
| MFA | `UserPool.MfaConfiguration` | `OFF`, `OPTIONAL` or `ON`. Also software-token and SMS MFA settings. |
| Email configuration | `UserPool.EmailConfiguration` | Custom SES sender, `From` address, reply-to. A reset returns to the Cognito default sender. |
| SMS configuration | `UserPool.SmsConfiguration`, `SmsVerificationMessage`, `SmsAuthenticationMessage` | SNS role and external ID, message templates. |
| Other Lambda triggers | `UserPool.LambdaConfig` | Any trigger other than `PostConfirmation` (Pre sign-up, Custom message, and so on). A reset removes triggers not passed. |
| Verification | `UserPool.AutoVerifiedAttributes`, `VerificationMessageTemplate`, `EmailVerificationMessage`, `EmailVerificationSubject` | Palco uses email code confirmation. |
| Account recovery | `UserPool.AccountRecoverySetting` | Recovery mechanism order. |

Also review `AdminCreateUserConfig`, `UserAttributeUpdateSettings`, `DeviceConfiguration`, `UserPoolAddOns` and `UserPoolTags` if you have changed them.

### Step W3: Carry non-default values into the custom resource

For each non-default value from W2, add it to `parameters` of the `AttachPostConfirmation` custom resource in `amplify/backend.ts`, next to `UserPoolId` and `LambdaConfig`. Use the `UpdateUserPool` request shape (PascalCase keys). Examples:

```ts
parameters: {
  UserPoolId: userPoolId,
  // Keep every trigger that exists today, not only PostConfirmation.
  LambdaConfig: { PostConfirmation: fn.functionArn /* , CustomMessage: '<arn>' */ },
  Policies: { PasswordPolicy: { MinimumLength: 8, RequireLowercase: true, /* ... */ } },
  MfaConfiguration: 'OFF',
  AutoVerifiedAttributes: ['email'],
  AccountRecoverySetting: { RecoveryMechanisms: [{ Priority: 1, Name: 'verified_email' }] },
  EmailConfiguration: { /* copy from the snapshot */ },
  // SmsConfiguration, VerificationMessageTemplate, ...
},
```

Notes:

- `LambdaConfig` must list **all** triggers the pool uses today. Passing only `PostConfirmation` removes the others.
- If an existing pool setting cannot be expressed in `UpdateUserPool` parameters, do not deploy until you have decided how to handle it. Ask before proceeding.
- Do not skip W1 even when W3 is done. The snapshot is your restore point.

### Step W4: Verify after the first deploy

Run `describe-user-pool` again and diff against the snapshot:

```bash
aws cognito-idp describe-user-pool --region <region> --user-pool-id <legacy-user-pool-id> --output json > after.json
diff <(jq 'del(.UserPool.LastModifiedDate, .UserPool.LambdaConfig.PostConfirmation)' legacy-user-pool-snapshot-*.json) \
     <(jq 'del(.UserPool.LastModifiedDate, .UserPool.LambdaConfig.PostConfirmation)' after.json)
```

The only expected difference is `LambdaConfig.PostConfirmation`, which is excluded above. Any other difference means a setting was reset. Restore it with `aws cognito-idp update-user-pool`, passing **all** settings you want to keep, and fix `backend.ts`.

## Principles

- The Legacy_User_Pool and Legacy_Buckets stay unchanged and fully operational until the Cutover is declared complete. The Cutover only changes which bucket and wiring the app uses. The one exception is the `UpdateUserPool` call above, which is why the warning section comes first.
- While the object copy is incomplete, the app keeps using the Legacy_Buckets.
- Nothing is deleted. The Legacy_User_Pool and Legacy_Buckets are retained for at least 14 days after the Cutover.
- With `referenceAuth`, the user pool does not change, so tokens issued before the Cutover remain valid. Users do not have to sign in again.

## Prerequisites

- AWS CLI v2 configured for the target account, with permission to manage Cognito, IAM and S3.
- Node and the repository dependencies installed (`npm ci`).
- The WARNING section above is complete (W1 to W3).
- Values at hand: Legacy_User_Pool ID and app client ID, Legacy media and cards bucket names, region, production domain.

## Cutover steps

Run the steps in order. Do not start a step until the previous one passes.

### 1. Bootstrap the identity pool

One per Branch_Deployment (production uses `main`) and one per developer Sandbox.

```bash
scripts/migration/bootstrap-identity-pool.sh --branch main \
  --user-pool-id <legacy-user-pool-id> --client-id <legacy-client-id> --dry-run
# Review the printed commands, then run again without --dry-run.
```

Record the printed `LEGACY_*` values and set them in the Amplify console (App settings, Environment variables): `LEGACY_USER_POOL_ID`, `LEGACY_USER_POOL_CLIENT_ID`, `LEGACY_IDENTITY_POOL_ID`, `LEGACY_AUTH_ROLE_ARN`, `LEGACY_UNAUTH_ROLE_ARN` and the four `LEGACY_*_GROUP_ROLE_ARN` values. Also set `COGNITO_REGION`, `AWS_ACCOUNT_ID` and `PRODUCTION_ORIGIN`, which `amplify/backend.ts` requires.

### 2. Deploy the backend

1. Complete W1 to W3 from the warning section.
2. Merge the migration branch to `main` with the app still pointing at Legacy_Config (see step 4 for the variables). The `backend` phase in `amplify.yml` runs `npx ampx pipeline-deploy`.
3. Run W4 and confirm no setting other than the Post Confirmation trigger changed.
4. Confirm the new bucket exists and note its name and region.

If the backend deploy fails, CloudFormation rolls back and the previous frontend keeps running. Fix the error and redeploy.

### 3. Copy the data and run the delta sync

```bash
scripts/migration/copy-s3-objects.sh \
  --source-media-bucket <legacy-media> --source-cards-bucket <legacy-cards> \
  --dest-bucket <new-bucket> --region <region> --dry-run
# Review, then run without --dry-run.

scripts/migration/verify-s3-copy.sh \
  --source-media-bucket <legacy-media> --source-cards-bucket <legacy-cards> \
  --dest-bucket <new-bucket> --region <region>
```

The copy preserves keys, content type and cache-control, and never deletes from the source. While it is incomplete, the app keeps using the Legacy_Buckets.

Objects written to the Legacy_Buckets between the first copy and the Cutover (new photos and cards) are picked up by repeating the same copy command. Run the delta sync again immediately before step 4, then run the verify script. It must exit 0 (matching object count and total size for `productions/` and `cards/`).

### 4. Attach the Compute_Role and switch the variables

1. Create the Compute_Role from `docs/iam/compute-role-policy.json`, filling in the new bucket name and the user pool ARN, and attach it to the Hosting app (see `docs/deploy-amplify.md`). Amplify Gen 2 does not grant backend access to Hosting SSR compute automatically.
2. Save the current Legacy_Config values somewhere safe (a note in the change ticket is enough): `S3_MEDIA_BUCKET`, `S3_MEDIA_REGION`, `S3_CARDS_BUCKET`, `S3_CARDS_REGION`, `S3_CARDS_PUBLIC_URL` if set, and the Cognito variables. You need them for rollback.
3. In the Amplify console, point the S3 variables at the new bucket. The Cognito variables keep the same user pool ID and client ID, because the pool is referenced, not replaced.

### 5. Deploy the application

Trigger a build of `main` (redeploy). The pipeline runs tests, deploys the backend, writes `.env.production` and builds. Wait until the deployment is live.

### 6. Verify

Run the checklist below. When every item passes, declare the Cutover complete and write down the date. That date starts the 14-day retention.

## Verification checklist

Run against production after step 5.

- [ ] Sign in with an existing user's email and password. No password reset is required.
- [ ] Sign up a new user and confirm the email code. The user lands in the `spectator` group (check in Cognito or from the ID token's `cognito:groups`).
- [ ] Call a protected API Route without a token. Response is 401.
- [ ] Call a role-protected API Route with a valid token that lacks the role. Response is 403.
- [ ] As admin, approve a role request. The group is added in Cognito and appears in the user's ID token after the session refresh, without signing out.
- [ ] Upload a 5 MB production photo as admin. It succeeds and is stored in the new bucket under `productions/<id>/`.
- [ ] Upload a photo larger than 5 MB. Response is 400.
- [ ] Open an existing production photo. The pre-signed URL (15-minute expiry) loads the image.
- [ ] Open a card URL with no credentials (for example in a private browser window or with `curl`). It returns the image.
- [ ] Confirm anonymous access to a `productions/*` object is denied (403).
- [ ] Run `describe-user-pool` and diff against the snapshot (W4). Only the Post Confirmation trigger differs.

## Rollback

Use rollback when the verification checklist fails or users report problems and the cause cannot be fixed quickly.

1. In the Amplify console, restore the Legacy_Config values saved in step 4 (`S3_MEDIA_*`, `S3_CARDS_*`, `S3_CARDS_PUBLIC_URL`). The Cognito variables already point at the Legacy_User_Pool and do not change.
2. Make sure the Compute_Role (or the role it replaces) allows the required S3 actions on the Legacy_Buckets and `cognito-idp:AdminAddUserToGroup` on the Legacy_User_Pool.
3. Redeploy the previous application build from the Amplify console (select the last good build and redeploy it). The app then serves all requests from the Legacy_User_Pool and the Legacy_Buckets.
4. If settings on the Legacy_User_Pool were reset by `UpdateUserPool`, restore them from the snapshot taken in W1 with `aws cognito-idp update-user-pool`. Pass every setting you want to keep, because the call resets anything omitted. `describe-user-pool` output is not directly accepted as input, so map the fields by hand.
5. Decide whether the Post Confirmation trigger stays. It remains attached to the Legacy_User_Pool after a rollback, and the Lambda behind it is owned by the Amplify backend. If you plan to delete the backend stack, first detach the trigger (pass a `LambdaConfig` without `PostConfirmation`, plus all other settings) or new sign-ups will fail to invoke a missing function. If you keep the stack, the trigger keeps adding new users to `spectator`.
6. Re-run the verification checklist items for sign-in, 401/403, upload and photo read against the legacy configuration.

### What happens to data created after the Cutover

| Data | After rollback |
|---|---|
| New users | **Kept.** The Legacy_User_Pool is the production pool before and after the Cutover, so sign-ups made after the Cutover exist in it. Nothing is lost. |
| Group changes | **Kept.** Role approvals call `AdminAddUserToGroup` on the Legacy_User_Pool, which is shared, so groups added after the Cutover persist through a rollback. Nothing needs to be copied back. |
| New production photos | **Lost from the Legacy_Buckets unless copied back.** They exist only in the new bucket. Their keys are already stored in Postgres, so pages show broken images until the objects are copied back. |
| New cards | Same as photos. Cards are regenerated on demand, but copy them back to keep existing shared URLs working. |

Copy new objects back by running the copy script with source and destination swapped, then run the verify script with the same swap:

```bash
scripts/migration/copy-s3-objects.sh \
  --source-media-bucket <new-bucket> --source-cards-bucket <new-bucket> \
  --dest-bucket <legacy-media> --dest-cards-bucket <legacy-cards> \
  --region <region> --dry-run
```

Review the dry run, then run it without `--dry-run`. When the legacy media and cards buckets are separate, the new single bucket holds both prefixes, so use the printed plan to check that each prefix lands in the right legacy bucket. The sync only adds or updates objects and never deletes.

Because the pool is not replaced, tokens issued before and after the Cutover stay valid through a rollback. Users do not have to sign in again.

## After the Cutover

- Keep the Legacy_User_Pool and Legacy_Buckets running, unchanged and, for the buckets, read-only in practice, for **at least 14 days** after the date you declared the Cutover complete.
- The Legacy_User_Pool is the production pool and is not a deletion candidate while `referenceAuth` points at it. Do not delete it. Only the Legacy_Buckets are retired by the cleanup script.
- After 14 days, run the guarded cleanup script. It defaults to a dry run:

```bash
scripts/migration/delete-legacy-resources.sh --cutover-date YYYY-MM-DD
# Review the listed resources. To delete, add --confirm (the script refuses unless the date is 14+ days ago).
```

Before running it with `--confirm`, check that the listed resources do not include the Legacy_User_Pool. If the script would list the pool, stop and ask. Deleting it would remove every user that the migrated app still authenticates against.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Password policy, MFA, email sender or other triggers changed after deploy | `UpdateUserPool` reset settings not passed. Restore from the snapshot and update `backend.ts` (see W3, W4). |
| Deploy fails with "identity pool not found" | Step 1 was not run for this branch, or the `LEGACY_*` values are wrong. |
| New sign-ups are not in `spectator` | The trigger is not attached or lacks invoke permission. Check `LambdaConfig` on the pool and the CloudWatch logs of the `post-confirmation` function. |
| `AccessDenied` on upload or pre-signed read | The Compute_Role is missing or its policy references the wrong bucket. |
| Broken card images | The `cards/*` bucket policy is missing, or `S3_CARDS_PUBLIC_URL` points at the wrong bucket. |
