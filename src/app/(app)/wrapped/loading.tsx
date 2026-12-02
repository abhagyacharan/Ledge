/**
 * Placeholder while the year in review loads: the story frame at its real size (a phone-sized
 * frame with a mouse, the whole screen on a phone), so nothing jumps (CLAUDE.md §8).
 */
export default function WrappedLoading() {
  return (
    <div
      className="dash fixed inset-0 z-50 flex items-center justify-center bg-dash-card md:static md:z-auto md:min-h-[calc(100dvh-7rem)] md:bg-transparent"
      aria-busy="true"
    >
      <p className="sr-only" role="status">
        Loading your year in review
      </p>
      <div
        aria-hidden
        className="flex h-full w-full flex-col gap-6 bg-dash-card p-4 md:h-[min(780px,calc(100dvh-7rem))] md:w-[420px] md:rounded-[32px] md:border md:border-dash-edge"
      >
        <div className="flex gap-1">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="dash-skeleton h-1 flex-1 rounded-full" />
          ))}
        </div>
        <div className="mt-auto mb-auto flex flex-col gap-4 px-2">
          <div className="dash-skeleton h-3 w-16" />
          <div className="dash-skeleton h-20 w-40" />
          <div className="dash-skeleton h-5 w-64" />
          <div className="dash-skeleton h-5 w-48" />
        </div>
      </div>
    </div>
  );
}
