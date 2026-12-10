import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ListView } from "@/components/lists/ListView";

export default async function ListPage({
  params,
}: {
  params: Promise<{ locale: string; listId: string }>;
}) {
  const { locale, listId } = await params;
  setRequestLocale(locale);
  if (!/^\d{1,9}$/.test(listId) || Number(listId) < 1) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <ListView listId={Number(listId)} />
    </div>
  );
}
