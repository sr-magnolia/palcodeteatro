import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { routing } from "@/i18n/routing";
import { AmplifyProvider } from "@/components/AmplifyProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering for all pages under this layout
  setRequestLocale(locale);

  return (
    <NextIntlClientProvider>
      <AmplifyProvider>
        <div className="flex min-h-screen flex-col bg-palco-dark text-white">
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </AmplifyProvider>
    </NextIntlClientProvider>
  );
}
