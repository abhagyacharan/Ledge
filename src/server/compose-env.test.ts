import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * docker-compose.yml passes only the settings it lists into the app container, so a setting added
 * to .env.example but not to compose is silently missing on the server (billing stayed off on the
 * first Oracle deploy of v1.0.0 for this reason).
 */

// Settings that only make sense on a development machine or for the Postgres container itself.
const NOT_FOR_THE_APP = new Set([
  "DATABASE_URL", // compose builds it from the POSTGRES_* values
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "POSTGRES_DB",
  "TEST_DATABASE_URL",
  "VOICE_FAKE",
]);

function read(file: string): string {
  return readFileSync(join(process.cwd(), file), "utf8");
}

describe("docker-compose.yml", () => {
  it("passes every setting in .env.example to the app", () => {
    const compose = read("docker-compose.yml");
    const names = [...read(".env.example").matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm)]
      .map((m) => m[1] ?? "")
      .filter((name) => name && !NOT_FOR_THE_APP.has(name));
    const missing = names.filter((name) => !new RegExp(`^\\s+${name}:`, "m").test(compose));
    expect(missing).toEqual([]);
  });
});
