# Cognito User Pool — Setup Guide

This guide explains how to create the Amazon Cognito User Pool that Palco uses for authentication. The pool cannot be provisioned programmatically without AWS credentials, so it must be created once manually (via the AWS Console or Amplify CLI) and then referenced in environment variables.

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

Also grant Cognito permission to invoke the Lambda:
- In the Lambda console → **Configuration → Permissions → Resource-based policy**, add a statement that allows `cognito-idp.amazonaws.com` to call `lambda:InvokeFunction`.

### 3c. Attach the trigger

In the User Pool → **User pool properties → Lambda triggers**, set:
- **Post confirmation trigger:** select the Lambda function you just created.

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

## 6. Amplify CLI alternative (optional)

If you prefer to provision the User Pool via CLI:

```bash
npm install -g @aws-amplify/cli
amplify configure        # one-time AWS credential setup
amplify init             # inside the project root
amplify add auth         # follow prompts: email sign-in, no OAuth
amplify push             # provisions the User Pool
```

The CLI will write `src/amplifyconfiguration.json` automatically. If you use this approach, update `lib/amplify.ts` to import from that file instead of reading env vars.
