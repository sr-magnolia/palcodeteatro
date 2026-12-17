import { PrismaPg } from '@prisma/adapter-pg'
import { createDatabaseConnector } from '@aws-amplifygen3/db-js'
import { PrismaClient } from '../../generated/prisma/client'

// The database is the Amplify Gen 3 backend's Postgres. `@aws-amplifygen3/db-js`
// finds it from the variables each deployment sets (AMPLIFY_BACKEND_BRANCH_ARN,
// AMPLIFY_DATABASE_HOST/PORT/NAME) or, under `aws amplifygen3 local run`, from
// AMPLIFY_BACKEND_URL. Its password is a short-lived token, so there is no
// connection URL: the pool config is resolved when Prisma first connects.
// This connection is the admin role, which row level security does not filter,
// so every route checks the caller itself (src/lib/auth.ts).
type Factory = ConstructorParameters<typeof PrismaClient>[0] extends infer O
  ? O extends { adapter: infer A }
    ? A
    : never
  : never

function lazyAdapter(): Factory {
  let inner: Promise<PrismaPg> | null = null
  const get = () =>
    (inner ??= createDatabaseConnector()
      .pgConfig()
      .then(
        (config) =>
          new PrismaPg({
            ...config,
            max: Number(process.env.DATABASE_POOL_MAX ?? config.max),
          }),
      )
      .catch((err) => {
        inner = null // retry on the next query instead of caching the failure
        throw err
      }))
  return {
    provider: 'postgres',
    adapterName: '@prisma/adapter-pg',
    connect: async () => (await get()).connect(),
    connectToShadowDb: async () => (await get()).connectToShadowDb(),
  } as unknown as Factory
}

// Singleton: reused across hot reloads in dev and across warm invocations in
// serverless, so one instance never opens more than `max` connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: lazyAdapter(),
    // Audit columns are internal: hidden from every query (including
    // `theater: true` includes in public routes) unless a query sets
    // `omit: { created_by_sub: false, updated_by_sub: false }`.
    omit: { theater: { created_by_sub: true, updated_by_sub: true } },
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

globalForPrisma.prisma = prisma
