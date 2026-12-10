import type { Metadata } from "next";
import "./globals.css";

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
      <body>{children}</body>
    </html>
  );
}
