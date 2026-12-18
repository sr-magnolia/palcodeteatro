import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL as string })
const prisma = new PrismaClient({ adapter })

// Verifica Play → Production → Theater (task 6). Uso: npx tsx prisma/verify-relations.ts
async function main() {
  const plays = await prisma.play.findMany({
    include: { productions: { include: { theater: true, companies: { include: { company: true } } } } },
    orderBy: { id: 'asc' },
  })
  for (const play of plays) {
    console.log(play.title_es)
    for (const p of play.productions) {
      console.log(`  - ${p.country}/${p.city} @ ${p.theater?.name ?? '(sin teatro)'}`)
    }
  }
  if (!plays.some((pl) => pl.productions.some((p) => p.theater))) {
    throw new Error('No se pudo resolver Play → Production → Theater')
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
