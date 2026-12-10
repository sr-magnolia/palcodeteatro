import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL as string })
const prisma = new PrismaClient({ adapter })

// Verifica task 10: DiaryEntry + Review + ReviewCategory, unique y CHECK. Uso: npx tsx prisma/verify-diary-reviews.ts
async function rejects(label: string, fn: () => Promise<unknown>) {
  try {
    await fn()
  } catch {
    console.log(`OK rechazado: ${label}`)
    return
  }
  throw new Error(`No fue rechazado: ${label}`)
}

async function main() {
  const play = await prisma.play.create({
    data: { title_es: 'TEST', title_en: 'TEST', genre: 'test', origin_country: 'MX' },
  })
  const theater = await prisma.theater.create({
    data: { name: 'TEST', city: 'CDMX', country: 'MX' },
  })
  const production = await prisma.production.create({
    data: { play_id: play.id, country: 'MX', city: 'CDMX', theater_id: theater.id, language: 'es' },
  })
  try {
    const entry = await prisma.diaryEntry.create({
      data: {
        user_sub: 'test-user',
        production_id: production.id,
        seen_at: new Date('2025-01-15'),
        theater_id: theater.id,
        private_note: 'nota',
      },
    })
    const review = await prisma.review.create({
      data: {
        user_sub: 'test-user',
        production_id: production.id,
        diary_entry_id: entry.id,
        overall_score: 4.5,
        review_text: 'texto',
        review_language: 'es',
        region_tag: 'mx',
        categories: {
          create: [
            { category: 'text', score: 5 },
            { category: 'direction', score: 3 },
            { category: 'lighting', score: null },
          ],
        },
      },
      include: { categories: true },
    })
    const back = await prisma.review.findUniqueOrThrow({
      where: { id: review.id },
      include: { categories: true, diary_entry: true },
    })
    console.log('overall_score:', back.overall_score?.toString(), 'categories:', back.categories.length)
    if (back.categories.length !== 3) throw new Error('Se esperaban 3 categorías')
    if (!back.categories.some((c) => c.category === 'lighting' && c.score === null)) {
      throw new Error('Falta categoría con score null')
    }
    if (back.diary_entry?.id !== entry.id) throw new Error('Relación review→diary_entry rota')

    await rejects('unique (review_id, category)', () =>
      prisma.reviewCategory.create({ data: { review_id: review.id, category: 'text', score: 2 } }),
    )
    await rejects('category score = 6', () =>
      prisma.reviewCategory.create({ data: { review_id: review.id, category: 'sound', score: 6 } }),
    )
    await rejects('category score = 0', () =>
      prisma.reviewCategory.create({ data: { review_id: review.id, category: 'sound', score: 0 } }),
    )
    await rejects('overall_score = 0.0', () =>
      prisma.review.create({
        data: { user_sub: 't', production_id: production.id, overall_score: 0, review_language: 'es', region_tag: 'mx' },
      }),
    )
    await rejects('overall_score = 5.5', () =>
      prisma.review.create({
        data: { user_sub: 't', production_id: production.id, overall_score: 5.5, review_language: 'es', region_tag: 'mx' },
      }),
    )
    console.log('Verificación completa')
  } finally {
    await prisma.review.deleteMany({ where: { production_id: production.id } }) // cascades categories
    await prisma.diaryEntry.deleteMany({ where: { production_id: production.id } })
    await prisma.production.delete({ where: { id: production.id } })
    await prisma.theater.delete({ where: { id: theater.id } })
    await prisma.play.delete({ where: { id: play.id } })
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
