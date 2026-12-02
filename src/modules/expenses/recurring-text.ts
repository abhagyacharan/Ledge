/**
 * Short plain wording for repeating money (docs/specs/money-first-roadmap.md, "Repeating money").
 * Pure; the entry sheet, the Subscriptions card and the finder card use it.
 */

/** 1 becomes "1st", 2 "2nd", 3 "3rd", 11 "11th", 22 "22nd". */
export function ordinalDay(day: number): string {
  const n = Math.floor(day);
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** "Repeats on the 5th each month". */
export function repeatsOnText(day: number): string {
  return `Repeats on the ${ordinalDay(day)} each month`;
}
