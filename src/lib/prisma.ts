import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/prisma/client'

// Prisma 7 uses the pg driver through the adapter, so pooling is configured
// here (not via connection_limit in the URL, which only applied to the old
// Rust engine). Each serverless instance keeps a small pool; the shared pooling
// across instances is done by RDS Proxy / pgBouncer (see docs/aurora-setup.md).
const connectionString = process.env.DATABASE_URL as string

const adapter = new PrismaPg({
  connectionString,
  max: Number(process.env.DATABASE_POOL_MAX ?? 5),
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})

// Singleton: reused across hot reloads in dev and across warm invocations in
// serverless, so one instance never opens more than max connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })

globalForPrisma.prisma = prisma
