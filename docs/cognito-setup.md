# Cognito User Pool — Setup Guide

> **Source of truth: the Amplify Gen 2 backend under `amplify/`.**
> Authentication is now defined in code (`amplify/backend.ts`, `amplify/auth/resource.ts`, `amplify/auth/post-confirmation/`) and deployed per branch with `npx ampx pipeline-deploy` (CI) or `npx ampx sandbox` (local). The manual console steps in the **Legacy procedure** part of this guide describe how the existing pool was created. Follow them only to rebuild the pool by hand or to roll back. For the cutover and rollback steps, see `docs/migration-runbook.md`.

---

## Current setup (Amplify Gen 2)

### How the backend uses the pool

The backend uses `referenceAuth` to reference the existing Legacy_User_Pool. It does not create a new pool, so every user keeps the same `sub`, password and group membership. Amplify cannot modify a referenced pool. Anything `referenceAuth` does not manage (groups, the app client settings, the password policy) is still edited on the pool itself.

`amplify/auth/resource.ts` reads these values from environment variables (set in the Amplify console, never committed):

| Variable | Meaning |
|---|---|
| `LEGACY_USER_POOL_ID` | User pool ID of the existing pool |
| `LEGACY_USER_POOL_CLIENT_ID` | App client ID (public client, no secret) |
| `LEGACY_IDENTITY_POOL_ID` | Identity pool ID (see prerequisite below) |
| `LEGACY_AUTH_ROLE_ARN` / `LEGACY_UNAUTH_ROLE_ARN` | IAM roles of the identity pool |
| `LEGACY_SPECTATOR_GROUP_ROLE_ARN`, `LEGACY_ACTOR_GROUP_ROLE_ARN`, `LEGACY_PRODUCER_GROUP_ROLE_ARN`, `LEGACY_ADMIN_GROUP_ROLE_ARN` | IAM role of each group |

`amplify/backend.ts` also needs `COGNITO_REGION` and `AWS_ACCOUNT_ID` to build the user pool ARN. The deploy fails with an error naming any variable that is missing.

The values are the same for every branch, because all branches reference the same pool. Each branch gets its own identity pool and its own bucket (see `docs/s3-setup.md`).

### Prerequisite: identity pool

`referenceAuth` requires an identity pool with an authenticated and an unauthenticated IAM role. Palco had none, because it only uses the user pool. Create it once per branch and once per developer sandbox with:

```bash
bash scripts/migration/bootstrap-identity-pool.sh --help   # arguments and --dry-run
```

The script prints the `LEGACY_*` values to copy into the Amplify console. Run it first with `--dry-run` and review the commands.

### Post Confirmation trigger (auto-assign `spectator`)

The Lambda is now `amplify/auth/post-confirmation/handler.ts`, deployed by `defineFunction`. It replaces the manually created Lambda from the legacy procedure (section 3). On failure it logs `userName` and the error message and still returns the event, so the user's confirmation is not blocked.

Because `referenceAuth` has no `triggers` option, `amplify/backend.ts` attaches the trigger to the referenced pool with two CDK resources:

- An `AwsCustomResource` that calls Cognito `UpdateUserPool` with `LambdaConfig.PostConfirmation` set to the function ARN. Its IAM policy allows only `cognito-idp:UpdateUserPool` on the pool ARN.
- A `AWS::Lambda::Permission` that lets `cognito-idp.amazonaws.com` invoke the function, scoped to the pool ARN.

Do not attach a second trigger by hand. If the pool already has a manual Post Confirmation Lambda, the deploy replaces it. `UpdateUserPool` also resets any pool setting you leave out of the call, so if a deploy changes pool behavior, review the pool settings in the console afterwards.

### Server-side permissions

The Compute_Role (the IAM role attached to the Hosting SSR compute) needs `cognito-idp:AdminAddUserToGroup` on the pool ARN for role approvals. Amplify Gen 2 does not grant it automatically. Use the template in `docs/iam/compute-role-policy.json` and the steps in `docs/deploy-amplify.md`.

### Environment variables

`NEXT_PUBLIC_COGNITO_USER_POOL_ID`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`, `COGNITO_REGION` and `COGNITO_USER_POOL_ID` keep the same names. In CI they are written to `.env.production` by `scripts/write-env-from-outputs.mjs`. In a sandbox, run `npx ampx sandbox`, then `node scripts/write-env-from-outputs.mjs .env.local`. The application does not read `amplify_outputs.json` at request time.

### Sign-up attributes

The registration form sends `given_name`, `family_name` and (optionally) `preferred_username` as user attributes in the `signUp` request. `referenceAuth` cannot change the app client, so enable these permissions by hand on the existing pool, once per pool, before deploying the registration change:

1. Open the [AWS Console → Cognito](https://console.aws.amazon.com/cognito/home) and click the user pool.
2. Open **App integration**, scroll to **App clients and analytics**, and click the app client (`palco-web`).
3. In the **Attribute permissions** section, click **Edit**.
4. Enable both **Read** and **Write** for `given_name`, `family_name` and `preferred_username`.
5. Click **Save changes**.

Notes:

- The three attributes are standard Cognito attributes, so you do not need to create custom attributes.
- The claims appear in the **ID token** only. The access token does not carry them, so server code that needs them must read the ID token.
- If **Write** is missing for any of the three attributes, `signUp` fails with an attribute-permission error from Cognito. The registration form shows the message returned by Cognito.
- The same **Write** permission is required by the profile edit page. After the profile is saved, the browser calls `updateUserAttributes` (Amplify Auth) with the new `given_name`, `family_name` and `preferred_username` so the current session's attributes match the database. Without **Write** on those three attributes, Cognito rejects the call with a `NotAuthorizedException`. The profile data is still saved, but the Cognito attributes (and the claims in the next ID token) stay stale. The step list above already covers this configuration, so no additional setup is needed.
- `updateUserAttributes` runs with the signed-in user's access token and needs no IAM permission on the Compute_Role.
- Existing accounts are not migrated. Their ID tokens have no such claims, and they keep working.

### Verify

Use section 5 of the legacy procedure below (sign-up, group assignment, `/api/auth/me`). The full post-cutover checklist is in `docs/migration-runbook.md`.

---

# Legacy procedure (manual console steps)

Sections 1 to 6 below are the original manual procedure. They are kept to document how the existing pool and the previous Lambda trigger were created, and for rollback. Do not repeat them for new environments.

---

## 1. Create the User Pool

1. Open the [AWS Console → Cognito](https://console.aws.amazon.com/cognito/home).
2. Choose **Create user pool**.
3. **Authentication providers:** select **Email** as the sign-in option (do NOT require a username — users authenticate with their email address).
4. **Password policy:** use the defaults or set a minimum of 8 characters with numbers + letters.
5. **MFA and account recovery:** optional for development; recommended for production.
6. **Email delivery:** use Cognito's built-in SES for development; configure a verified SES domain for production.
7. **User pool name:** `palco-users` (or similar).
8. **App client:**
   - Choose **Public client** (browser app — no client secret).
   - **App client name:** `palco-web`.
   - Leave the **Client secret** checkbox unchecked.
   - Under **OAuth 2.0 grant types**, you only need `ALLOW_USER_SRP_AUTH` and `ALLOW_REFRESH_TOKEN_AUTH` for Amplify v6.
9. Finish creation and note the **User Pool ID** (format: `us-east-1_XXXXXXXXX`) and **App Client ID**.

---

## 2. Create the four Cognito Groups

After the User Pool is created, go to **Groups** and create these four groups (no IAM role required at this stage):

| Group name  | Description                                      |
|-------------|--------------------------------------------------|
| `spectator` | Default role — all users, standard features      |
| `actor`     | Verified actor/artist accounts                   |
| `producer`  | Verified producer/company accounts               |
| `admin`     | Full platform administration access              |

---

## 3. Post-Confirmation Lambda trigger (auto-assign `spectator` group)

New users must be automatically added to the `spectator` group after they confirm their email. Set this up with a Lambda trigger:

### 3a. Create the Lambda function

Create a new Lambda function (Node.js 20.x runtime) with the following code:

```js
import { CognitoIdentityProviderClient, AdminAddUserToGroupCommand } from "@aws-sdk/client-cognito-identity-provider";

const client = new CognitoIdentityProviderClient({});

export const handler = async (event) => {
  // Only run on actual confirmation (not on admin-created users already confirmed)
  if (event.triggerSource === "PostConfirmation_ConfirmSignUp") {
    await client.send(new AdminAddUserToGroupCommand({
      UserPoolId: event.userPoolId,
      Username: event.userName,
      GroupName: "spectator",
    }));
  }
  return event; // must return the event object
};
```

### 3b. Grant permissions

Attach an inline IAM policy to the Lambda execution role:

```json
{
  "Effect": "Allow",
  "Action": "cognito-idp:AdminAddUserToGroup",
  "Resource": "arn:aws:cognito-idp:REGION:ACCOUNT_ID:userpool/USER_POOL_ID"
}
```

Cognito also needs permission to call your Lambda. The IAM policy above lets the Lambda talk to Cognito. This second permission works the other way: it lets Cognito run the Lambda.

**You can usually skip this step.** When you attach the trigger from the Cognito console in 3c, AWS adds this permission automatically. Do it by hand only if 3c shows that the statement is missing, or if you attached the trigger with the CLI or Infrastructure as Code.

To add it by hand:

1. Open the [Lambda console](https://console.aws.amazon.com/lambda/home) and click your function.
2. Open the **Configuration** tab, then **Permissions** in the left menu.
3. Scroll down to **Resource-based policy statements** and click **Add permissions**.
4. Choose **AWS service**, then fill in the form:
   - **Service:** `Other`
   - **Statement ID:** `cognito-post-confirmation` (any unique name)
   - **Principal:** `cognito-idp.amazonaws.com`
   - **Source ARN:** the ARN of your User Pool, for example `arn:aws:cognito-idp:us-west-1:123456789012:userpool/us-west-1_XXXXXXXXX`. You can copy it from the User Pool → **Overview** → **User pool ARN**.
   - **Action:** `lambda:InvokeFunction`
5. Click **Save**.

The Source ARN limits the permission to your User Pool. Without it, any Cognito pool could invoke the function.

You can do the same with the AWS CLI:

```bash
aws lambda add-permission \
  --function-name <your-function-name> \
  --statement-id cognito-post-confirmation \
  --action lambda:InvokeFunction \
  --principal cognito-idp.amazonaws.com \
  --source-arn arn:aws:cognito-idp:REGION:ACCOUNT_ID:userpool/USER_POOL_ID
```

If this permission is missing, sign-up still works, but the user is not added to `spectator`. Cognito may also show a "User is not authorized to invoke Lambda" error after you confirm the email code.

### 3c. Attach the trigger

This step tells Cognito to run your Lambda right after a user confirms their email. Without it, new users stay in no group.

Before you start, check that the Lambda is in the **same AWS region** as the User Pool. Cognito can't attach a Lambda from another region.

1. Open the [AWS Console → Cognito](https://console.aws.amazon.com/cognito/home) and click your user pool (`palco-users`).
2. Open the **Extensions** tab. In the older console layout, this is **User pool properties → Lambda triggers**.
3. In the **Lambda triggers** section, click **Add Lambda trigger**.
4. For **Trigger type**, choose **Sign-up**. Then, under **Sign-up**, choose **Post confirmation trigger**.
5. In **Assign Lambda function**, pick the function you created in 3a from the dropdown.
6. Click **Add Lambda trigger**.

When you attach the trigger from the Cognito console, AWS usually adds the resource-based policy to the Lambda for you. That policy is the "allow `cognito-idp.amazonaws.com` to invoke" statement from 3b. Open the Lambda → **Configuration → Permissions → Resource-based policy statements** and check that a statement for `cognito-idp.amazonaws.com` exists. If it's missing, add it by hand as described in 3b.

To check that the trigger works, register a test user at `/registro` and confirm the email code. The user should then appear under **Groups → `spectator` → Users** in the User Pool. If the user doesn't appear, open **CloudWatch → Log groups → `/aws/lambda/<your-function-name>`** and read the latest log stream. An `AccessDeniedException` there means the IAM policy from 3b is missing or has the wrong User Pool ARN.

---

### Role verification (actor / producer)

When an admin approves a role request (`POST /api/admin/verify-role`), the API calls `AdminAddUserToGroup` itself. The identity that runs the Next.js server (the Amplify compute role, or your local AWS credentials in dev) needs this permission:

```json
{
  "Effect": "Allow",
  "Action": "cognito-idp:AdminAddUserToGroup",
  "Resource": "arn:aws:cognito-idp:REGION:ACCOUNT_ID:userpool/USER_POOL_ID"
}
```

The first admin must be added to the `admin` group by hand (Console → Groups → `admin` → Add user). The new group appears in the user's ID token after the next refresh; the settings page forces that refresh.

---

## 4. Fill in environment variables

After creating the User Pool, copy the values into `.env.local` (never commit this file):

```env
NEXT_PUBLIC_COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX    # User Pool → Overview
NEXT_PUBLIC_COGNITO_CLIENT_ID=XXXXXXXXXXXXXXXXXXXXXXXXXX  # App client → Client ID
COGNITO_REGION=us-east-1                                  # Region where the pool lives
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX                  # Same as NEXT_PUBLIC_... (used server-side)
```

`NEXT_PUBLIC_` vars are exposed to the browser (needed by Amplify client-side).  
`COGNITO_REGION` and `COGNITO_USER_POOL_ID` are used server-side by `lib/auth.ts` to build the JWKS endpoint URL.

---

## 5. Verify the setup

1. Start the dev server: `npm run dev`.
2. Navigate to `http://localhost:3000/registro` and create a test account.
3. Enter the 6-digit code from your email.
4. After confirmation, check the User Pool in the AWS Console — the new user should appear in the `spectator` group (if the Lambda trigger is set up).
5. Sign in at `http://localhost:3000/login`.
6. Copy the Cognito ID token from the browser (Application Storage → Cognito) and call:

```bash
curl -H "Authorization: Bearer <ID_TOKEN>" http://localhost:3000/api/auth/me
```

Expected response:
```json
{
  "sub": "...",
  "email": "you@example.com",
  "username": "...",
  "groups": ["spectator"]
}
```

---

## 6. Amplify CLI alternative (obsolete)

> Superseded by the Amplify Gen 2 backend (see "Current setup" at the top). The commands below are for the Gen 1 CLI and should not be used for this project.

Gen 1 procedure, kept for reference:

```bash
npm install -g @aws-amplify/cli
amplify configure        # one-time AWS credential setup
amplify init             # inside the project root
amplify add auth         # follow prompts: email sign-in, no OAuth
amplify push             # provisions the User Pool
```

The CLI will write `src/amplifyconfiguration.json` automatically. If you use this approach, update `lib/amplify.ts` to import from that file instead of reading env vars.
