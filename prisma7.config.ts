import 'dotenv/config'
import { defineConfig } from 'prisma/config'

// The schema is applied by Amplify Gen 3 from migrations/, never by Prisma.
// `prisma generate` needs no database. For `prisma migrate diff --from-config-datasource`
// pass a one-off URL: DATABASE_URL=$(aws amplifygen3 db token --env preview --output text --query uri)
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env['DATABASE_URL'],
  },
})