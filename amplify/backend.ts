import { defineBackend } from '@aws-amplify/backend';
import * as iam from 'aws-cdk-lib/aws-iam';
import { RemovalPolicy } from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cr from 'aws-cdk-lib/custom-resources';
import { auth } from './auth/resource';
import { postConfirmation } from './auth/post-confirmation/resource';
import { storage } from './storage/resource';

const backend = defineBackend({ auth, storage, postConfirmation });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Compute_Role: Amplify Gen 2 does not grant backend access to Hosting SSR
 * compute. The IAM role with `cognito-idp:AdminAddUserToGroup` (on the user
 * pool ARN below) and the S3 permissions is attached manually in the Amplify
 * console. See docs/deploy-amplify.md and docs/iam/compute-role-policy.json.
 */
const userPoolId = requireEnv('LEGACY_USER_POOL_ID');
const region = requireEnv('COGNITO_REGION');
const accountId = requireEnv('AWS_ACCOUNT_ID');
const userPoolArn = `arn:aws:cognito-idp:${region}:${accountId}:userpool/${userPoolId}`;

// referenceAuth has no `triggers` option, so the Post Confirmation trigger is
// attached to the referenced pool with a custom resource calling UpdateUserPool.
const stack = backend.auth.stack;
const fn = backend.postConfirmation.resources.lambda;

const invokePermission = new lambda.CfnPermission(stack, 'PostConfirmationInvokePermission', {
  functionName: fn.functionArn,
  action: 'lambda:InvokeFunction',
  principal: 'cognito-idp.amazonaws.com',
  sourceArn: userPoolArn,
});

const attachTrigger = new cr.AwsCustomResource(stack, 'AttachPostConfirmation', {
  onUpdate: {
    service: 'CognitoIdentityServiceProvider',
    action: 'updateUserPool',
    parameters: {
      UserPoolId: userPoolId,
      LambdaConfig: { PostConfirmation: fn.functionArn },
    },
    physicalResourceId: cr.PhysicalResourceId.of('post-confirmation-attach'),
  },
  policy: cr.AwsCustomResourcePolicy.fromStatements([
    new iam.PolicyStatement({
      actions: ['cognito-idp:UpdateUserPool'],
      resources: [userPoolArn],
    }),
  ]),
});
attachTrigger.node.addDependency(invokePermission);

// --- S3 overrides for the Storage_Resource ---------------------------------
// defineStorage grants guest read through identity-pool roles, which only
// works for requests signed with SigV4. Browser `<img src>` and `fetch()`
// calls carry no credentials, so anonymous HTTP GET on `cards/*` needs a
// bucket policy. Every other prefix (including `productions/*`) stays private.
const cfnBucket = backend.storage.resources.cfnResources.cfnBucket;
const productionOrigin = requireEnv('PRODUCTION_ORIGIN');

// Keep user data when a branch is deleted (Requirement 11.8).
cfnBucket.applyRemovalPolicy(RemovalPolicy.RETAIN);

// SSE-S3, bucket-owner-enforced ownership and ACL blocking. Policy-based
// public access stays allowed so the `cards/*` policy below can take effect;
// the policy itself grants nothing outside `cards/*`.
cfnBucket.bucketEncryption = {
  serverSideEncryptionConfiguration: [
    { serverSideEncryptionByDefault: { sseAlgorithm: 'AES256' } },
  ],
};
cfnBucket.ownershipControls = {
  rules: [{ objectOwnership: 'BucketOwnerEnforced' }],
};
cfnBucket.publicAccessBlockConfiguration = {
  blockPublicAcls: true,
  ignorePublicAcls: true,
  blockPublicPolicy: false,
  restrictPublicBuckets: false,
};

cfnBucket.corsConfiguration = {
  corsRules: [
    {
      allowedMethods: ['GET', 'HEAD'],
      allowedOrigins: [productionOrigin, 'http://localhost:3000'],
      allowedHeaders: ['*'],
      maxAge: 3600,
    },
  ],
};

const cardsPolicy = new s3.CfnBucketPolicy(
  backend.storage.resources.bucket.stack,
  'PublicReadCardsPolicy',
  {
    bucket: cfnBucket.ref,
    policyDocument: {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'PublicReadCardsOnly',
          Effect: 'Allow',
          Principal: '*',
          Action: 's3:GetObject',
          Resource: `${cfnBucket.attrArn}/cards/*`,
        },
      ],
    },
  },
);
cardsPolicy.applyRemovalPolicy(RemovalPolicy.RETAIN);
