import { Link } from "@/i18n/navigation";

export function Footer() {
  return (
    <footer className="border-t border-palco-border bg-palco-dark py-8 text-sm text-gray-500">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          {/* Brand */}
          <span className="font-serif text-lg font-bold text-palco-gold">
            Palco
          </span>

          {/* Links */}
          <nav className="flex flex-wrap justify-center gap-4">
            <Link href="/catalogo" className="hover:text-gray-300">
              Catálogo
            </Link>
            <Link href="/cartelera" className="hover:text-gray-300">
              En cartelera
            </Link>
            <Link href="/identidad" className="hover:text-gray-300">
              Identidad
            </Link>
          </nav>

          {/* Legal */}
          <p className="text-xs text-gray-600">
            © {new Date().getFullYear()} Palco. Hecho con ❤️ para el teatro.
          </p>
        </div>
      </div>
    </footer>
  );
}
