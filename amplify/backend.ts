import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy } from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { auth } from './auth/resource';
import { storage } from './storage/resource';

const backend = defineBackend({ auth, storage });

/**
 * Compute_Role: Amplify Gen 2 does not grant backend access to Hosting SSR
 * compute. The IAM role with cognito-idp:AdminAddUserToGroup (on the user
 * pool created by this backend) and the S3 permissions is attached manually in
 * the Amplify console. See docs/deploy-amplify.md and docs/iam/compute-role-policy.json.
 */
// --- S3 overrides for the Storage_Resource ---------------------------------
// defineStorage grants guest read through identity-pool roles, which only
// works for requests signed with SigV4. Browser `<img src>` and `fetch()`
// calls carry no credentials, so anonymous HTTP GET on `cards/*` needs a
// bucket policy. Every other prefix (including `productions/*`) stays private.
const cfnBucket = backend.storage.resources.cfnResources.cfnBucket;
// Optional: set PRODUCTION_ORIGIN (for example https://example.com) once the domain is known.
const productionOrigin = process.env.PRODUCTION_ORIGIN;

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
      allowedOrigins: [...(productionOrigin ? [productionOrigin] : []), 'http://localhost:3000'],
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
