import type { ReactNode } from "react";

/** Shared building blocks for the legal pages: a title block, sections and lists. */
export function PageTitle({ title, updated }: { title: string; updated?: string }) {
  return (
    <header className="mb-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-balance md:text-4xl">
        {title}
      </h1>
      {updated ? (
        <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
      ) : null}
    </header>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed">{children}</div>
    </section>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5">{children}</ul>;
}
