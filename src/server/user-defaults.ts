import "server-only";
import { generateKeyBetween } from "fractional-indexing";
import { db as defaultDb, type Database } from "@/server/db/client";
import { lists, userSettings } from "@/server/db/schema";

export const INBOX_NAME = "General";
/** General shows the plain list icon: no emoji (docs/design/dashboard-design.md §8). */
export const INBOX_ICON = null;

/**
 * Creates the rows every account needs: a `user_settings` row (database defaults, theme Dark) and the
 * undeletable default list, General (stored as the inbox). Safe to call more than once: existing rows are left alone.
 * Called from the Better Auth "user created" hook (see `auth.ts`).
 */
export async function ensureUserDefaults(userId: string, database: Database = defaultDb) {
  await database.transaction(async (tx) => {
    // Dark is the default look (O, 2026-12-07); the column default stays "system" to avoid a migration.
    await tx.insert(userSettings).values({ userId, theme: "dark" }).onConflictDoNothing();
    await tx
      .insert(lists)
      .values({
        userId,
        name: INBOX_NAME,
        icon: INBOX_ICON,
        isInbox: true,
        // First key in an empty ordering; lists added later sort after it.
        position: generateKeyBetween(null, null),
      })
      .onConflictDoNothing();
  });
}
