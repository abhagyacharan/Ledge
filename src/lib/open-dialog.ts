/**
 * Whether a dialog or sheet is open, for the single-letter shortcuts. One that is already sliding
 * away does not count: a key pressed right after saving would be lost. Do not use it for Escape or
 * Enter, which can close a dialog and would then also act on the page behind it.
 */
export function dialogIsOpen(): boolean {
  return (
    document.querySelector(
      ":is([role=dialog], [role=alertdialog]):not([data-closed], [data-state=closed])",
    ) !== null
  );
}
