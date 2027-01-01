import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

/** Runs the real scripts/backup.sh with stand-ins for pg_dump and wget, so no database or network. */

const SECRET = "https://watch.test/beat/s3cret";
const hasSh = spawnSync("sh", ["-c", "exit 0"]).status === 0;

let dir: string;

function command(name: string, body: string) {
  const file = join(dir, "bin", name);
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, 0o755);
}

function backup(mode: string, url = SECRET) {
  // The PATH is set inside sh, so it reads the same on Windows and Linux.
  const result = spawnSync("sh", ["-c", `PATH="$PWD/bin:$PATH" sh "$SCRIPT" ${mode}`], {
    cwd: dir,
    encoding: "utf8",
    env: {
      ...process.env,
      SCRIPT: join(process.cwd(), "scripts", "backup.sh").replaceAll("\\", "/"),
      BACKUP_DIR: "backups",
      BACKUP_AGE_RECIPIENT: "",
      BACKUP_PING_URL: url,
      REPORT_PAUSE: "0",
    },
  });
  const pings = join(dir, "pings");
  return {
    ok: result.status === 0,
    log: result.stdout + result.stderr,
    pings: existsSync(pings) ? readFileSync(pings, "utf8").trim().split("\n") : [],
    files: existsSync(join(dir, "backups/daily")) ? readdirSync(join(dir, "backups/daily")) : [],
  };
}

describe.skipIf(!hasSh)("backup.sh reporting", () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "ledge-backup-"));
    mkdirSync(join(dir, "bin"));
    // A dump that stays over 500 bytes once zipped.
    command(
      "pg_dump",
      'for a in "$@"; do case $a in --file=*) head -c 3000 /dev/urandom >"${a#--file=}";; esac; done',
    );
    command("wget", 'for a in "$@"; do last=$a; done; echo "$last" >>pings');
  });

  it("reports a good backup once", () => {
    const run = backup("nightly");
    expect(run).toMatchObject({ ok: true, pings: [SECRET] });
    expect(run.files).toHaveLength(1);
  });

  it("reports a failed dump, and leaves no broken file behind", () => {
    command("pg_dump", "exit 1");
    expect(backup("nightly")).toMatchObject({ ok: false, pings: [`${SECRET}/fail`], files: [] });
  });

  it("keeps the backup when the service cannot be reached, and never logs the address", () => {
    command("wget", 'echo "$@" >>tries; echo "cannot open $*" >&2; exit 1');
    const run = backup("nightly");
    expect(run.ok).toBe(true);
    expect(run.files).toHaveLength(1);
    expect(readFileSync(join(dir, "tries"), "utf8").trim().split("\n")).toHaveLength(3);
    expect(run.log).toContain("could not reach the monitoring service");
    expect(run.log).not.toContain("s3cret");
  });

  it("says nothing for a backup made by hand, or with no address set", () => {
    expect(backup("once")).toMatchObject({ ok: true, pings: [] });
    expect(backup("nightly", "")).toMatchObject({ ok: true, pings: [] });
  });
});
