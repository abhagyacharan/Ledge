/**
 * A plan's page while it loads (docs/design/screens/plans-redesign 10l, 10m): the title and status, the timeline
 * card, Up next and phase cards at their real sizes, so nothing jumps when the page arrives. From
 * 1200px the summary column is drawn too.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading plan" className="dash">
      <div aria-hidden>
        <div className="dash-skeleton mb-2 h-4 w-16" />
        <div className="dash-skeleton h-8 w-64 md:h-10 md:w-96" />
        <div className="dash-skeleton mt-3 h-5 w-56 rounded-full" />
        <div className="dash-skeleton mt-4 mb-5 h-4 w-full max-w-lg" />
        <div className="grid gap-3 min-[1200px]:grid-cols-[minmax(0,1fr)_360px] min-[1200px]:gap-6 md:gap-4">
          <div className="flex flex-col gap-3 md:gap-4">
            <div className="rounded-2xl border border-dash-edge bg-dash-card px-4 pt-4 pb-3 shadow-(--dash-card-shadow) md:px-5">
              <div className="dash-skeleton h-3 w-full" />
              <div className="dash-skeleton mt-3 h-2 w-full" />
              <div className="dash-skeleton mt-4 h-3 w-40" />
            </div>
            {[3, 2, 1].map((rows, i) => (
              <div
                key={i}
                className="rounded-2xl border border-dash-edge bg-dash-card px-4 pt-3.5 pb-2 shadow-(--dash-card-shadow) md:px-5"
              >
                <div className="dash-skeleton mb-2 h-4 w-40" />
                {Array.from({ length: rows }, (_, r) => (
                  <div key={r} className="flex items-center gap-3 py-3">
                    <div className="dash-skeleton size-5 shrink-0 rounded-full" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <div className="dash-skeleton h-3.5" style={{ width: `${70 - r * 12}%` }} />
                      <div className="dash-skeleton h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="hidden flex-col gap-4 min-[1200px]:flex">
            <div className="dash-skeleton h-24 rounded-2xl" />
            <div className="dash-skeleton h-28 rounded-2xl" />
            <div className="dash-skeleton h-40 rounded-2xl" />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
