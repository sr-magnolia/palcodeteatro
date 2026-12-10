import type { Metadata } from "next";
import "./globals.css";
import { AmplifyProvider } from "@/components/AmplifyProvider";

export const metadata: Metadata = {
  title: "Palco — Red social para amantes del teatro",
  description:
    "Registra, valora y descubre obras de teatro en México, Broadway, West End y el resto del mundo.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>
        <AmplifyProvider>{children}</AmplifyProvider>
      </body>
    </html>
  );
}
