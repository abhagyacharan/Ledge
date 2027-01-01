"use client";

import { LoadWhenIdle } from "@/components/load-when-idle";
import { KeyboardShortcuts } from "./keyboard-shortcuts";
import { QuickAdd } from "./quick-add";
import { OPEN_HELP_EVENT, OPEN_PALETTE_EVENT } from "./shortcuts";

const loadPalette = () => import("./command-palette").then((m) => m.CommandPalette);
const loadHelp = () => import("./shortcuts-help").then((m) => m.ShortcutsHelp);

/**
 * Everything the tasks module keeps mounted on every screen. Registered as the module's `Global`.
 * The palette and the shortcut list load once the page is quiet, or when first asked for.
 */
export function TodoGlobal() {
  return (
    <>
      <QuickAdd />
      <KeyboardShortcuts />
      <LoadWhenIdle load={loadPalette} event={OPEN_PALETTE_EVENT} props={{}} />
      <LoadWhenIdle load={loadHelp} event={OPEN_HELP_EVENT} props={{}} />
    </>
  );
}
