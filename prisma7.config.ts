import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Migrations should bypass RDS Proxy/pgBouncer: set DIRECT_URL to the cluster endpoint.
    url: process.env['DIRECT_URL'] ?? process.env['DATABASE_URL'],
  },
})

