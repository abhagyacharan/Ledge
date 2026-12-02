import { Pool } from "pg";

/**
 * Marks an e2e account's email as confirmed. The e2e server is a separate process, so its
 * in-memory email outbox cannot be read from here and the emailed link cannot be followed; the
 * link itself is covered by tests/integration/verify-email.test.ts.
 */
export async function markEmailVerified(email: string): Promise<void> {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL is not set (see playwright.config.ts)");
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query('update "user" set email_verified = true where email = $1', [email]);
  } finally {
    await pool.end();
  }
}
