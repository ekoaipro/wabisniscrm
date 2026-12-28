import Link from "next/link";
import type { ReactNode } from "react";

export function LegalPage({
  title,
  updated = "28 Desember 2026",
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background px-4 py-12 text-foreground">
      <article className="mx-auto max-w-3xl">
        <header className="mb-10 border-b border-border pb-6">
          <Link href="/login" className="text-sm text-primary hover:underline">
            WABisnisCRM
          </Link>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            PT. Citra Eka Media · Terakhir diperbarui: {updated}
          </p>
        </header>
        <div className="space-y-6 text-sm leading-7 text-muted-foreground [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
          {children}
        </div>
        <footer className="mt-12 border-t border-border pt-6 text-sm text-muted-foreground">
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy-policy" className="hover:text-foreground">Kebijakan Privasi</Link>
            <Link href="/terms" className="hover:text-foreground">Ketentuan Layanan</Link>
            <Link href="/data-deletion" className="hover:text-foreground">Penghapusan Data</Link>
          </nav>
          <p className="mt-4">PT. Citra Eka Media · Banda Aceh, Aceh, Indonesia · <a href="mailto:citraekamedia@gmail.com">citraekamedia@gmail.com</a></p>
        </footer>
      </article>
    </main>
  );
}
