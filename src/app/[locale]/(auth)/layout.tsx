/**
 * Layout for auth pages (login, registro, onboarding).
 * Centers content vertically in the main content area; the Navbar/Footer
 * are provided by the parent locale layout.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-16">
      {children}
    </div>
  );
}
