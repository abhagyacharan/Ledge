/** Shown while the owner view loads: four tiles and a table card at their real sizes. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="dash">
      <div aria-hidden className="mb-5 md:mb-6">
        <div className="dash-skeleton h-8 w-44 md:h-10" />
        <div className="mt-2 dash-skeleton h-3 w-56" />
      </div>
      <div aria-hidden className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-skeleton h-24 rounded-2xl" />
        ))}
      </div>
      <div
        aria-hidden
        className="rounded-2xl border border-dash-edge bg-dash-card px-4 py-3 shadow-(--dash-card-shadow) md:px-5"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="dash-skeleton my-3 h-4" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
