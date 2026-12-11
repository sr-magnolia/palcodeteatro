# Aurora Serverless v2 (PostgreSQL) setup

Manual steps; nothing here is automated by the repo. Replace all placeholders; never commit real credentials.

## 1. Create the cluster
1. RDS > Create database > Aurora (PostgreSQL-compatible), version 15+ , template Production or Dev/Test.
2. Instance configuration: **Serverless v2**. Capacity: min 0.5 ACU, max 4-8 ACU to start.
3. Database name `palcodeteatro`. Store the master password in Secrets Manager (managed credentials).
4. Place it in a VPC with private subnets in at least 2 AZs. Public access: **No**.
5. Enable storage encryption and automated backups.

## 2. Connection pooling (RDS Proxy)
Serverless compute opens many short-lived connections; Aurora's connection limit scales with ACU and is low at 0.5 ACU.
1. RDS > Proxies > Create proxy, engine PostgreSQL, target the cluster, same VPC/subnets.
2. Auth: Secrets Manager secret holding the DB user credentials; require TLS.
3. Idle client connection timeout: 1800s default is fine. Max connections percent: 80-100.
4. Alternative: run pgBouncer (transaction mode) on a small ECS/EC2 instance in the VPC and point DATABASE_URL at it.

The app (`src/lib/prisma.ts`) uses Prisma 7 with the `pg` driver adapter. It is a singleton and each instance holds at most `DATABASE_POOL_MAX` (default 5) connections. `connection_limit` and `pgbouncer=true` URL params belong to the old Prisma engine and are ignored here. Use `DATABASE_POOL_MAX` instead.

## 3. Network reachability
- Amplify SSR compute is not inside your VPC by default. Options: configure an Amplify compute/VPC connection if available for your app, or make the RDS Proxy reachable via a VPC-attached path. Confirm in the Amplify console (Hosting > App settings > VPC) before go-live.
- Amplify **build** container: to run `prisma migrate deploy` during builds, the DB must be reachable from it. Amplify builds can be attached to a VPC (build settings > VPC config). Otherwise run migrations from a bastion/CI runner inside the VPC and leave `RUN_MIGRATIONS` unset.
- Security groups:
  - DB/proxy SG: inbound TCP 5432 only from the SG used by Amplify compute/build (and from a bastion if used).
  - Amplify SG: outbound TCP 5432 to the DB/proxy SG.
  - The proxy SG needs inbound 5432 from the app SG, and the cluster SG inbound 5432 from the proxy SG.
- Do not open 5432 to 0.0.0.0/0.

## 4. Environment variables (Amplify console)
| Variable | Value |
|---|---|
| `DATABASE_URL` | Runtime URL via RDS Proxy |
| `DIRECT_URL` | Cluster writer endpoint, used only for migrations |
| `DATABASE_POOL_MAX` | Optional, default 5 |
| `RUN_MIGRATIONS` | `true` to migrate on main-branch builds |

Format:
```
DATABASE_URL="postgresql://APP_USER:PASSWORD@my-proxy.proxy-xxxx.us-east-1.rds.amazonaws.com:5432/palcodeteatro?sslmode=require"
DIRECT_URL="postgresql://APP_USER:PASSWORD@my-cluster.cluster-xxxx.us-east-1.rds.amazonaws.com:5432/palcodeteatro?sslmode=require"
```
URL-encode special characters in the password. Migrations bypass the proxy because `migrate deploy` uses advisory locks and session state, which pin connections or break in transaction-mode pooling.

## 5. Migrations in CI
`amplify.yml` runs `prisma generate` and, when `RUN_MIGRATIONS=true` on branch `main`, `prisma migrate deploy --config prisma7.config.ts`. The config uses `DIRECT_URL` if set, else `DATABASE_URL`. Seed data is not run in CI.

## 6. Verify
- `psql "$DIRECT_URL" -c "select 1"` from a host inside the VPC.
- `npx prisma migrate status --config prisma7.config.ts` reports no pending migrations.
- Load test key API routes; target p95 < 2s. Watch `DatabaseConnections` and `ServerlessDatabaseCapacity` in CloudWatch. If cold starts after scale-to-zero hurt latency, raise min ACU.
