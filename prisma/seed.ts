import 'dotenv/config'
import { PersonRole } from '../generated/prisma/client'
import { prisma } from '../src/lib/prisma'


// Seeds the Amplify Gen 3 backend's database. Locally, with the stack running:
//   AMPLIFY_BACKEND_URL=http://localhost:3001 npm run db:seed
// (src/lib/prisma.ts reads the connection from the local stack; deployed, from AMPLIFY_BACKEND_BRANCH_ARN
// and AMPLIFY_DATABASE_HOST/PORT/NAME).

async function main() {
  console.log('🌱 Seeding database...')

  // ── Theaters ─────────────────────────────────────────────────────────────
  const palacioBA = await prisma.theater.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Palacio de Bellas Artes',
      city: 'Ciudad de México',
      country: 'MX',
      is_alternative_venue: false,
    },
  })

  const teatroHidalgo = await prisma.theater.upsert({
    where: { id: 2 },
    update: {},
    create: {
      name: 'Teatro Hidalgo',
      city: 'Ciudad de México',
      country: 'MX',
      is_alternative_venue: false,
    },
  })

  const shubert = await prisma.theater.upsert({
    where: { id: 3 },
    update: {},
    create: {
      name: 'Shubert Theatre',
      city: 'New York',
      country: 'US',
      is_alternative_venue: false,
    },
  })

  const hammersmith = await prisma.theater.upsert({
    where: { id: 4 },
    update: {},
    create: {
      name: 'Hammersmith Apollo',
      city: 'London',
      country: 'GB',
      is_alternative_venue: false,
    },
  })

  const donmar = await prisma.theater.upsert({
    where: { id: 5 },
    update: {},
    create: {
      name: 'Donmar Warehouse',
      city: 'London',
      country: 'GB',
      is_alternative_venue: true,
    },
  })

  // ── Companies ─────────────────────────────────────────────────────────────
  const ocesa = await prisma.company.upsert({
    where: { id: 1 },
    update: {},
    create: { name: 'OCESA Teatro', country: 'MX', verified: true },
  })

  const theatricallyMx = await prisma.company.upsert({
    where: { id: 2 },
    update: {},
    create: { name: 'Theatrically México', country: 'MX', verified: true },
  })

  const broadwayProd = await prisma.company.upsert({
    where: { id: 3 },
    update: {},
    create: { name: 'Broadway Productions LLC', country: 'US', verified: true },
  })

  const westEndGroup = await prisma.company.upsert({
    where: { id: 4 },
    update: {},
    create: { name: 'West End Group', country: 'GB', verified: true },
  })

  // ── Plays (5 obras) ───────────────────────────────────────────────────────
  const hamiltonPlay = await prisma.play.upsert({
    where: { id: 1 },
    update: {},
    create: {
      title_es: 'Hamilton',
      title_en: 'Hamilton',
      synopsis_es:
        'El ascenso de Alexander Hamilton narrado a través de música hip-hop, R&B y showtunes.',
      synopsis_en:
        'The rise of Alexander Hamilton told through hip-hop, R&B, and showtunes.',
      genre: 'Musical',
      origin_country: 'US',
      premiere_year: 2015,
    },
  })

  const hamletPlay = await prisma.play.upsert({
    where: { id: 2 },
    update: {},
    create: {
      title_es: 'Hamlet',
      title_en: 'Hamlet',
      synopsis_es:
        'El príncipe Hamlet busca vengar la muerte de su padre en una espiral de traición y locura.',
      synopsis_en:
        "Prince Hamlet seeks to avenge his father's murder in a spiral of betrayal and madness.",
      genre: 'Drama',
      origin_country: 'GB',
      premiere_year: 1603,
    },
  })

  const bodasPlay = await prisma.play.upsert({
    where: { id: 3 },
    update: {},
    create: {
      title_es: 'Las bodas de Fígaro',
      title_en: 'The Marriage of Figaro',
      synopsis_es:
        'Una comedia de enredos sobre el ingenioso sirviente Fígaro que supera las intrigas de su señor.',
      synopsis_en:
        "A comedy of errors about the ingenious servant Figaro outwitting his master's schemes.",
      genre: 'Comedia',
      origin_country: 'FR',
      premiere_year: 1784,
    },
  })

  const esperandoPlay = await prisma.play.upsert({
    where: { id: 4 },
    update: {},
    create: {
      title_es: 'Esperando a Godot',
      title_en: 'Waiting for Godot',
      synopsis_es:
        'Vladimiro y Estragón aguardan indefinidamente a alguien llamado Godot que nunca llega.',
      synopsis_en: 'Vladimir and Estragon wait endlessly for someone named Godot who never arrives.',
      genre: 'Drama Absurdo',
      origin_country: 'IE',
      premiere_year: 1953,
    },
  })

  const chicagoPlay = await prisma.play.upsert({
    where: { id: 5 },
    update: {},
    create: {
      title_es: 'Chicago',
      title_en: 'Chicago',
      synopsis_es:
        'Una sátira del sistema judicial americano ambientada en el Chicago de los años 20, llena de jazz y vaudeville.',
      synopsis_en:
        'A satirical look at the American justice system set in 1920s Chicago, full of jazz and vaudeville.',
      genre: 'Musical',
      origin_country: 'US',
      premiere_year: 1975,
    },
  })

  // ── Persons ───────────────────────────────────────────────────────────────
  const linManuel = await prisma.person.upsert({
    where: { id: 1 },
    update: {},
    create: { name: 'Lin-Manuel Miranda', role: PersonRole.playwright },
  })

  const davidDiggs = await prisma.person.upsert({
    where: { id: 2 },
    update: {},
    create: { name: 'Daveed Diggs', role: PersonRole.actor },
  })

  const branagh = await prisma.person.upsert({
    where: { id: 3 },
    update: {},
    create: { name: 'Kenneth Branagh', role: PersonRole.director },
  })

  const beckett = await prisma.person.upsert({
    where: { id: 4 },
    update: {},
    create: { name: 'Samuel Beckett', role: PersonRole.playwright },
  })

  const fosse = await prisma.person.upsert({
    where: { id: 5 },
    update: {},
    create: { name: 'Bob Fosse', role: PersonRole.director },
  })

  // ── Productions (2 per play = 10 total) ───────────────────────────────────

  // Hamilton: México + Broadway
  const hamiltonMx = await prisma.production.upsert({
    where: { id: 1 },
    update: {},
    create: {
      play_id: hamiltonPlay.id,
      companies: { create: [{ company_id: ocesa.id }] },
      country: 'MX',
      city: 'Ciudad de México',
      theater_id: teatroHidalgo.id,
      start_date: new Date('2024-03-01'),
      end_date: new Date('2024-06-30'),
      language: 'es',
    },
  })

  const hamiltonBway = await prisma.production.upsert({
    where: { id: 2 },
    update: {},
    create: {
      play_id: hamiltonPlay.id,
      companies: { create: [{ company_id: broadwayProd.id }] },
      country: 'US',
      city: 'New York',
      theater_id: shubert.id,
      start_date: new Date('2015-08-06'),
      end_date: null,
      language: 'en',
    },
  })

  // Hamlet: México + West End
  const hamletMx = await prisma.production.upsert({
    where: { id: 3 },
    update: {},
    create: {
      play_id: hamletPlay.id,
      companies: { create: [{ company_id: theatricallyMx.id }] },
      country: 'MX',
      city: 'Ciudad de México',
      theater_id: palacioBA.id,
      start_date: new Date('2024-09-15'),
      end_date: new Date('2024-11-15'),
      language: 'es',
    },
  })

  const hamletWE = await prisma.production.upsert({
    where: { id: 4 },
    update: {},
    create: {
      play_id: hamletPlay.id,
      companies: { create: [{ company_id: westEndGroup.id }] },
      country: 'GB',
      city: 'London',
      theater_id: donmar.id,
      start_date: new Date('2024-01-10'),
      end_date: new Date('2024-04-20'),
      language: 'en',
    },
  })

  // Las bodas de Fígaro: México + West End
  const bodasMx = await prisma.production.upsert({
    where: { id: 5 },
    update: {},
    create: {
      play_id: bodasPlay.id,
      companies: { create: [{ company_id: ocesa.id }] },
      country: 'MX',
      city: 'Ciudad de México',
      theater_id: palacioBA.id,
      start_date: new Date('2023-11-01'),
      end_date: new Date('2024-01-15'),
      language: 'es',
    },
  })

  const bodasWE = await prisma.production.upsert({
    where: { id: 6 },
    update: {},
    create: {
      play_id: bodasPlay.id,
      companies: { create: [{ company_id: westEndGroup.id }] },
      country: 'GB',
      city: 'London',
      theater_id: hammersmith.id,
      start_date: new Date('2024-05-01'),
      end_date: new Date('2024-07-31'),
      language: 'en',
    },
  })

  // Esperando a Godot: Broadway + West End
  const godotBway = await prisma.production.upsert({
    where: { id: 7 },
    update: {},
    create: {
      play_id: esperandoPlay.id,
      companies: { create: [{ company_id: broadwayProd.id }] },
      country: 'US',
      city: 'New York',
      theater_id: shubert.id,
      start_date: new Date('2024-02-14'),
      end_date: new Date('2024-05-05'),
      language: 'en',
    },
  })

  const godotWE = await prisma.production.upsert({
    where: { id: 8 },
    update: {},
    create: {
      play_id: esperandoPlay.id,
      companies: { create: [{ company_id: westEndGroup.id }] },
      country: 'GB',
      city: 'London',
      theater_id: donmar.id,
      start_date: new Date('2023-09-01'),
      end_date: new Date('2023-12-01'),
      language: 'en',
    },
  })

  // Chicago: México + Broadway
  const chicagoMx = await prisma.production.upsert({
    where: { id: 9 },
    update: {},
    create: {
      play_id: chicagoPlay.id,
      companies: { create: [{ company_id: theatricallyMx.id }] },
      country: 'MX',
      city: 'Ciudad de México',
      theater_id: teatroHidalgo.id,
      start_date: new Date('2025-01-15'),
      end_date: new Date('2025-04-30'),
      language: 'es',
    },
  })

  const chicagoBway = await prisma.production.upsert({
    where: { id: 10 },
    update: {},
    create: {
      play_id: chicagoPlay.id,
      companies: { create: [{ company_id: broadwayProd.id }] },
      country: 'US',
      city: 'New York',
      theater_id: shubert.id,
      start_date: new Date('1996-11-14'),
      end_date: null,
      language: 'en',
    },
  })

  // ── ProductionPersons ─────────────────────────────────────────────────────
  await prisma.productionPerson.upsert({
    where: { production_id_person_id: { production_id: hamiltonBway.id, person_id: linManuel.id } },
    update: {},
    create: {
      production_id: hamiltonBway.id,
      person_id: linManuel.id,
      character_name: 'Alexander Hamilton',
      role_in_production: 'playwright & original lead',
    },
  })

  await prisma.productionPerson.upsert({
    where: { production_id_person_id: { production_id: hamiltonBway.id, person_id: davidDiggs.id } },
    update: {},
    create: {
      production_id: hamiltonBway.id,
      person_id: davidDiggs.id,
      character_name: 'Marquis de Lafayette / Thomas Jefferson',
      role_in_production: 'original cast',
    },
  })

  await prisma.productionPerson.upsert({
    where: { production_id_person_id: { production_id: hamletWE.id, person_id: branagh.id } },
    update: {},
    create: {
      production_id: hamletWE.id,
      person_id: branagh.id,
      character_name: null,
      role_in_production: 'director',
    },
  })

  await prisma.productionPerson.upsert({
    where: { production_id_person_id: { production_id: godotBway.id, person_id: beckett.id } },
    update: {},
    create: {
      production_id: godotBway.id,
      person_id: beckett.id,
      character_name: null,
      role_in_production: 'playwright',
    },
  })

  await prisma.productionPerson.upsert({
    where: { production_id_person_id: { production_id: chicagoBway.id, person_id: fosse.id } },
    update: {},
    create: {
      production_id: chicagoBway.id,
      person_id: fosse.id,
      character_name: null,
      role_in_production: 'original director & choreographer',
    },
  })

  // ── Daily questions (one per day and language, starting today, UTC) ─────
  // Spanish and English questions are independent content, not translations.
  const opt = (key: string, label: string) => ({ key, label })
  type SeedQuestion = { question: string; options: ReturnType<typeof opt>[]; correct_answer?: string }
  const dailyQuestions: Record<'es' | 'en', SeedQuestion[]> = {
    es: [
      {
        question:
          '¿Qué actriz protagonizó el exitoso monólogo Prima Facie, ganador a Mejor Obra en los Premios del Público Cartelera de Teatro 2026?',
        options: [
          opt('arcelia_ramirez', 'Arcelia Ramírez'),
          opt('regina_blandon', 'Regina Blandón'),
          opt('fernanda_castillo', 'Fernanda Castillo'),
        ],
        correct_answer: 'regina_blandon',
      },
      {
        question: '¿Qué prefieres ver esta noche?',
        options: [opt('musical', 'Un musical'), opt('drama', 'Un drama'), opt('comedy', 'Una comedia')],
      },
      {
        question: '¿Dónde te gusta sentarte?',
        options: [opt('front', 'Primeras filas'), opt('middle', 'Centro del patio'), opt('balcony', 'Balcón')],
      },
      {
        question: '¿Clásico o contemporáneo?',
        options: [opt('classic', 'Clásico'), opt('contemporary', 'Contemporáneo')],
      },
      {
        question: '¿Qué pesa más al elegir una obra?',
        options: [opt('text', 'El texto'), opt('cast', 'El elenco'), opt('staging', 'La puesta en escena')],
      },
      {
        question: '¿Aplaudes de pie con facilidad?',
        options: [opt('yes', 'Sí'), opt('rarely', 'Rara vez'), opt('never', 'Nunca')],
      },
    ],
    en: [
      {
        question: 'What would you rather see tonight?',
        options: [opt('musical', 'A musical'), opt('drama', 'A drama'), opt('comedy', 'A comedy')],
      },
      {
        question: 'Where do you like to sit?',
        options: [opt('front', 'Front rows'), opt('middle', 'Middle of the stalls'), opt('balcony', 'Balcony')],
      },
      {
        question: 'Classic or contemporary?',
        options: [opt('classic', 'Classic'), opt('contemporary', 'Contemporary')],
      },
      {
        question: 'What matters most when choosing a play?',
        options: [opt('text', 'The text'), opt('cast', 'The cast'), opt('staging', 'The staging')],
      },
      {
        question: 'Do you give standing ovations easily?',
        options: [opt('yes', 'Yes'), opt('rarely', 'Rarely'), opt('never', 'Never')],
      },
    ],
  }
  const now = new Date()
  const date_creation = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  )
  for (const language of ['es', 'en'] as const) {
    for (const q of dailyQuestions[language]) {
      const exists = await prisma.dailyQuestion.findFirst({
        where: { language, question: q.question },
        select: { id: true },
      })
      if (!exists) {
        await prisma.dailyQuestion.create({ data: { ...q, date_creation, language } })
      }
    }
  }
  // ── Badges ────────────────────────────────────────────────────────────────
  const badges = [
    { slug: 'broadway-debut', name_es: 'Debut en Broadway', name_en: 'Broadway Debut', icon: '🎭' },
    { slug: 'foro-alternativo', name_es: 'Foro Alternativo', name_en: 'Alternative Stage', icon: '🕯️' },
    { slug: 'espectador-global', name_es: 'Espectador Global', name_en: 'Global Spectator', icon: '🌎' },
    { slug: 'productor-viajero', name_es: 'Productor Viajero', name_en: 'Traveling Producer', icon: '🧳' },
    { slug: 'palco-veterano', name_es: 'Palco Veterano', name_en: 'Palco Veteran', icon: '🏅' },
  ]
  for (const b of badges) {
    await prisma.badge.upsert({ where: { slug: b.slug }, update: b, create: b })
  }

  console.log('✅ Seed complete.')
  console.log(`   Plays:             ${await prisma.play.count()}`)
  console.log(`   Productions:       ${await prisma.production.count()}`)
  console.log(`   Theaters:          ${await prisma.theater.count()}`)
  console.log(`   Companies:         ${await prisma.company.count()}`)
  console.log(`   Persons:           ${await prisma.person.count()}`)
  console.log(`   ProductionPersons: ${await prisma.productionPerson.count()}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
