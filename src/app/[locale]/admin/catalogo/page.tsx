import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminCatalog, type Entity } from "@/components/admin/AdminCatalog";

const ENTITIES: Entity[] = ["plays", "productions", "theaters", "companies", "persons"];

export default async function AdminCatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ entity?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { entity } = await searchParams;
  const initialEntity = ENTITIES.find((e) => e === entity);
  const t = await getTranslations("adminCatalog");
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <AdminCatalog key={initialEntity ?? "plays"} initialEntity={initialEntity} />
    </div>
  );
}
