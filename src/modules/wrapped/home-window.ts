/**
 * When Home offers the year in review (O, 2026-12-01): from 20 December to 15 January, in the
 * user's timezone. In January it is still last year's. `today` is the user's own date, "YYYY-MM-DD".
 */
export function wrappedHomeWindow(today: string): { year: number } | null {
  const [y, m, d] = today.split("-").map(Number);
  if (!y || !m || !d) return null;
  if (m === 12 && d >= 20) return { year: y };
  if (m === 1 && d <= 15) return { year: y - 1 };
  return null;
}

/** The year to offer on Home, or null: outside the window, or that year was dismissed. */
export function wrappedHomeYear(today: string, dismissedYear: number | null): number | null {
  const window = wrappedHomeWindow(today);
  if (!window || dismissedYear === window.year) return null;
  return window.year;
}
