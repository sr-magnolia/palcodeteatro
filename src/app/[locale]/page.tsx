import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { PlayCard } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";

// ---------------------------------------------------------------------------
// Static placeholder data — will be replaced with real DB data in later tasks
// ---------------------------------------------------------------------------

const FEATURED_PLAYS = [
  {
    id: "1",
    title: "El año en que nací",
    region: "mx" as const,
    rating: "4.5",
  },
  {
    id: "2",
    title: "Hamilton",
    region: "us" as const,
    rating: "4.8",
  },
  {
    id: "3",
    title: "The Lehman Trilogy",
    region: "intl" as const,
    rating: "4.7",
  },
  {
    id: "4",
    title: "Almería",
    region: "mx" as const,
    rating: "4.2",
  },
];

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("nav");

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-palco-surface to-palco-dark px-4 py-20 text-center sm:px-6 lg:px-8">
        {/* Decorative gold ring */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="h-[500px] w-[500px] rounded-full border border-palco-gold/5 opacity-50" />
        </div>

        <div className="relative mx-auto max-w-2xl">
          <Badge variant="gold" className="mb-4">
            Beta
          </Badge>
          <h1 className="font-serif text-5xl font-bold tracking-tight text-white sm:text-6xl">
            Tu vida en el{" "}
            <span className="text-palco-gold">teatro</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-gray-400">
            Registra, valora y descubre obras de teatro en México, Broadway,
            West End y el resto del mundo.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/registro"
              className="inline-flex h-12 items-center rounded-md bg-palco-gold px-8 text-sm font-semibold text-palco-dark transition-opacity hover:opacity-90"
            >
              {t("register")}
            </Link>
            <Link
              href="/catalogo"
              className="inline-flex h-12 items-center rounded-md border border-palco-border px-8 text-sm text-gray-300 transition-colors hover:bg-palco-surface-2 hover:text-white"
            >
              {t("catalog")}
            </Link>
          </div>
        </div>
      </section>

      {/* Region tabs */}
      <section className="border-y border-palco-border bg-palco-surface px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-serif text-2xl font-semibold text-white">
              En cartelera esta semana
            </h2>
            <div className="flex gap-2">
              {(["mx", "us", "intl"] as const).map((r) => (
                <RegionTag key={r} region={r} />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {FEATURED_PLAYS.map((play) => (
              <PlayCard
                key={play.id}
                title={play.title}
                rating={play.rating}
                regionLabel={<RegionTag region={play.region} compact />}
              />
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/cartelera"
              className="text-sm text-palco-gold hover:underline"
            >
              Ver toda la cartelera →
            </Link>
          </div>
        </div>
      </section>

      {/* Feature highlights */}
      <section className="px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h2 className="mb-10 text-center font-serif text-2xl font-semibold text-white">
            Tu diario teatral, en un solo lugar
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: "📖",
                title: "Diario de funciones",
                desc: "Registra cada obra que ves con fecha, teatro y sala.",
              },
              {
                icon: "⭐",
                title: "Valoraciones y reseñas",
                desc: "Puntúa 7 categorías técnicas y escribe tu reseña.",
              },
              {
                icon: "🗺️",
                title: "Pasaporte teatral",
                desc: "Mapa interactivo de todos los países donde has visto teatro.",
              },
              {
                icon: "🎭",
                title: "Juegos de identidad",
                desc: "Descubre qué obra vivirías sin límite de veces.",
              },
              {
                icon: "✈️",
                title: "De viaje",
                desc: "Qué ver cuando viajas a Nueva York, Londres u otras ciudades.",
              },
              {
                icon: "👥",
                title: "Comunidad",
                desc: "Sigue a otros espectadores y descubre reseñas.",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="rounded-lg border border-palco-border bg-palco-surface p-6"
              >
                <span className="text-3xl" aria-hidden="true">
                  {feature.icon}
                </span>
                <h3 className="mt-3 font-serif text-lg font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-400">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
