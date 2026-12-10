/**
 * Layout for auth pages (login, registro).
 * Centers content on a dark background with the gold logo at the top.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-palco-dark px-4">
      <div className="mb-8 text-center">
        <h1 className="font-serif text-4xl font-bold text-palco-gold">Palco</h1>
        <p className="mt-1 text-sm text-gray-400">Red social para amantes del teatro</p>
      </div>
      {children}
    </div>
  );
}
