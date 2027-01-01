import Link from "next/link";
import { APP_NAME } from "@/config/app";

const PAGES = [
  { href: "/pricing", label: "Pricing" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds" },
  { href: "/contact", label: "Contact" },
] as const;

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4">
          {/* Not fetched ahead: signed out, / is the public page, and the browser would still hold
              that copy right after signing in, when / is Home. */}
          <Link
            href="/"
            prefetch={false}
            className="font-display text-xl font-semibold tracking-tight"
          >
            {APP_NAME}
          </Link>
          <nav aria-label="Ledge information" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {PAGES.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                className="py-2 underline-offset-4 hover:underline focus-visible:underline"
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 md:py-14">{children}</main>
      <footer className="border-t border-border">
        <p className="mx-auto max-w-4xl px-5 py-6 text-sm text-muted-foreground">
          <Link href="/" prefetch={false} className="underline underline-offset-4">
            Back to {APP_NAME}
          </Link>
        </p>
      </footer>
    </div>
  );
}
