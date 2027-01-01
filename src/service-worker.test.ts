import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

/** Runs the real public/sw.js against a small stand-in for the browser's worker and its cache. */

const ORIGIN = "https://ledge.test";
type Req = { url: string; method: string; mode: string };
const req = (path: string, mode = "no-cors"): Req => ({ url: ORIGIN + path, method: "GET", mode });
const answer = (body: string) => ({ ok: true, body, clone: () => answer(body) });

function startWorker(script = "/sw.js") {
  const files = new Map<string, unknown>(); // a Map keeps the order things were added, like Cache
  const urlOf = (r: Req | string) => (typeof r === "string" ? ORIGIN + r : r.url);
  const cache = {
    addAll: async (paths: string[]) => paths.forEach((p) => files.set(ORIGIN + p, answer(p))),
    keys: async () => [...files.keys()].map((url) => ({ url })),
    put: async (r: Req, res: unknown) => void files.set(r.url, res),
    delete: async (r: Req) => files.delete(r.url),
  };
  const navigationPreload = { enable: vi.fn(async () => {}), disable: vi.fn(async () => {}) };
  const fetch = vi.fn(async (r: Req) => answer(`network ${r.url}`));
  const handlers: Record<string, (event: object) => void> = {};
  const self = {
    location: { href: ORIGIN + script, origin: ORIGIN },
    addEventListener: (type: string, fn: (event: object) => void) => (handlers[type] = fn),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    registration: { navigationPreload },
  };
  runInNewContext(readFileSync(join(process.cwd(), "public", "sw.js"), "utf8"), {
    self,
    URL,
    fetch,
    Response: { error: () => "error" },
    caches: {
      open: async () => cache,
      keys: async () => [],
      match: async (r: Req | string) => files.get(urlOf(r)),
    },
  });

  async function send(type: string, event: object = {}) {
    const waits: Promise<unknown>[] = [];
    let response: Promise<unknown> | undefined;
    handlers[type]({
      ...event,
      waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (p: Promise<unknown>) => (response = p),
    });
    const result = (await response) as { body: string } | undefined;
    await Promise.all(waits);
    return result;
  }
  return { files, fetch, navigationPreload, send };
}

describe("service worker: files from old releases", () => {
  it("keeps the newest 150 build files and never drops the offline page or the icons", async () => {
    const worker = startWorker();
    await worker.send("install");
    for (let i = 0; i < 160; i++)
      await worker.send("fetch", { request: req(`/_next/static/chunks/${i}.js`) });

    const kept = [...worker.files.keys()].map((url) => url.replace(ORIGIN, ""));
    expect(kept.filter((p) => p.startsWith("/_next/"))).toHaveLength(150);
    expect(kept).not.toContain("/_next/static/chunks/9.js");
    expect(kept).toContain("/_next/static/chunks/10.js");
    expect(kept).toContain("/offline.html");
    expect(kept).toContain("/icons/ledge-192.png");
  });

  it("answers a stored file without the network", async () => {
    const worker = startWorker();
    const request = req("/_next/static/chunks/a.js");
    await worker.send("fetch", { request });
    await worker.send("fetch", { request });
    expect(worker.fetch).toHaveBeenCalledTimes(1);
  });
});

describe("service worker: opening a page", () => {
  const request = req("/today", "navigate");

  it("uses the answer the browser already asked for, and stores nothing", async () => {
    const worker = startWorker();
    await worker.send("activate");
    expect(worker.navigationPreload.enable).toHaveBeenCalled();
    const page = await worker.send("fetch", {
      request,
      preloadResponse: Promise.resolve(answer("early")),
    });
    expect(page?.body).toBe("early");
    expect(worker.fetch).not.toHaveBeenCalled();
    expect(worker.files.size).toBe(0);
  });

  it("asks the network itself in a browser without that", async () => {
    const worker = startWorker();
    const page = await worker.send("fetch", { request });
    expect(page?.body).toBe(`network ${ORIGIN}/today`);
  });

  it("shows the offline page when the network is down, either way", async () => {
    const worker = startWorker();
    await worker.send("install");
    const early = Promise.reject(new Error("offline"));
    expect((await worker.send("fetch", { request, preloadResponse: early }))?.body).toBe(
      "/offline.html",
    );
    worker.fetch.mockRejectedValue(new Error("offline"));
    expect((await worker.send("fetch", { request }))?.body).toBe("/offline.html");
  });

  it("is off in development, where the worker leaves pages alone", async () => {
    const worker = startWorker("/sw.js?dev=1");
    await worker.send("activate");
    expect(worker.navigationPreload.enable).not.toHaveBeenCalled();
    expect(worker.navigationPreload.disable).toHaveBeenCalled();
  });
});
