/* Ledge service worker (docs/specs/pwa.md).
 *
 * Three jobs only:
 *  1. Keep hashed static files (/_next/static, icons) so the app opens faster.
 *  2. Show /offline.html when a page cannot be loaded because the network is down.
 *  3. Show task reminders pushed by the server (docs/specs/reminders.md) and handle their buttons.
 *
 * It NEVER stores pages, Server Action calls, /api responses or anything from the database. Ledge holds
 * finances and a private journal; a cached page would outlive signing out. Bump CACHE_VERSION to drop
 * every old cache on the next visit.
 *
 * Registered as /sw.js?dev=1 (development, push only) it skips all caching and the offline page.
 */
const CACHE_VERSION = "v4";
const DEV = new URL(self.location.href).searchParams.get("dev") === "1";
const STATIC_CACHE = `ledge-static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";
/* Every release brings new file names, so the old ones would pile up. One whole build is about 135
 * files and a phone uses only part of it, so this many always covers the current release. */
const MAX_BUILD_FILES = 150;

self.addEventListener("install", (event) => {
  if (DEV) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, "/icons/ledge-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("ledge-") && key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      // The browser asks the server for a page while this worker is still starting, instead of after.
      // (In development nothing below would use that answer, so every page would be asked for twice.)
      .then(() => {
        const preload = self.registration.navigationPreload;
        return preload ? (DEV ? preload.disable() : preload.enable()) : undefined;
      })
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

/* Oldest first: the browser lists stored files in the order they were added. The offline page and
 * the icons are never counted or removed. A file still in use is simply stored again when needed. */
async function removeOldBuildFiles(cache) {
  const files = (await cache.keys()).filter((request) =>
    new URL(request.url).pathname.startsWith("/_next/static/"),
  );
  const extra = files.slice(0, Math.max(0, files.length - MAX_BUILD_FILES));
  await Promise.all(extra.map((request) => cache.delete(request)));
}

self.addEventListener("fetch", (event) => {
  if (DEV) return;
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages: always the network. Only when it fails, the offline page (never a stored copy of a page).
  if (request.mode === "navigate") {
    event.respondWith(
      Promise.resolve(event.preloadResponse)
        .then((early) => early || fetch(request))
        .catch(() => caches.match(OFFLINE_URL).then((cached) => cached ?? Response.error())),
    );
    return;
  }

  // Hashed static files never change under the same name, so cache-first is safe.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              event.waitUntil(
                caches
                  .open(STATIC_CACHE)
                  .then((cache) => cache.put(request, copy).then(() => removeOldBuildFiles(cache)))
                  .catch(() => undefined), // storage full or blocked: the page has its file anyway
              );
            }
            return response;
          }),
      ),
    );
  }
  // Everything else (api, actions, data, other files) is left to the browser untouched.
});

/* ---- Reminders (docs/specs/reminders.md §7, §14, §15). Nothing about a task or an entry is
 * stored here. ---- */

/* No `icon`: Android already shows the app's own icon, so a large image showed the logo twice.
 * The badge is the small status-bar icon; Android uses only its alpha, so it is a white "L." on a
 * transparent background (scripts/make-icons.py). */
const BADGE = "/icons/ledge-badge-96.png";

function parsePayload(event) {
  try {
    const data = event.data ? event.data.json() : null;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

self.addEventListener("push", (event) => {
  const payload = parsePayload(event);
  if (!payload || typeof payload.title !== "string") return;
  const isReminder = payload.type === "reminder" && typeof payload.taskId === "string";
  const isBill = payload.type === "bill" && typeof payload.entryId === "string";
  // "//evil.example" starts with "/" too, so a second slash is refused.
  const url =
    typeof payload.url === "string" && payload.url.startsWith("/") && !payload.url.startsWith("//")
      ? payload.url
      : "/";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "",
    tag: typeof payload.tag === "string" ? payload.tag : isReminder ? payload.taskId : "ledge",
    badge: BADGE,
    data: {
      url,
      taskId: isReminder ? payload.taskId : null,
      entryId: isBill ? payload.entryId : null,
      round: typeof payload.round === "string" ? payload.round : null,
    },
  };
  if (isReminder) {
    options.renotify = true;
    options.actions = [
      { action: "done", title: "Done" },
      { action: "snooze", title: "Snooze 10 min" },
    ];
  }
  if (isBill) {
    options.renotify = true;
    options.actions = [
      { action: "paid", title: "Paid" },
      { action: "snooze", title: "Snooze 10 min" },
    ];
  }
  event.waitUntil(self.registration.showNotification(payload.title, options));
});

function openApp(url) {
  const target = new URL(url, self.location.origin).href;
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (!open) return self.clients.openWindow(target);
    return open
      .focus()
      .then((focused) => (focused || open).navigate(target))
      .catch(() => self.clients.openWindow(target));
  });
}

/* path: "/api/reminders/<taskId>" for a task, "/api/reminders/bill/<entryId>" for a bill. */
function postAction(path, action, round) {
  return fetch(`${path}/${action}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ round }),
  });
}

function showBriefly(title, tag) {
  return self.registration
    .showNotification(title, { tag, badge: BADGE, silent: true })
    .then(() => new Promise((resolve) => setTimeout(resolve, 3000)))
    .then(() => self.registration.getNotifications({ tag }))
    .then((shown) => shown.forEach((n) => n.close()));
}

/* Done or Paid: on success a short confirmation, otherwise (409: the round moved on; 401: signed
 * out) the app opens instead. */
function confirmAction(path, action, round, confirmation, tag, url) {
  return postAction(path, action, round).then(
    (response) => (response.ok ? showBriefly(confirmation, tag) : openApp(url)),
    () => openApp(url),
  );
}

/* Snooze: the server sends the same notification again in 10 minutes; if that fails, open the app. */
function snoozeAction(path, round, url) {
  return postAction(path, "snooze", round).then(
    (response) => (response.ok ? undefined : openApp(url)),
    () => openApp(url),
  );
}

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  const url = data.url || "/";
  notification.close();

  const round = data.round ?? null;
  const taskPath = data.taskId ? `/api/reminders/${encodeURIComponent(data.taskId)}` : null;
  const billPath = data.entryId ? `/api/reminders/bill/${encodeURIComponent(data.entryId)}` : null;

  if (event.action === "done" && taskPath) {
    event.waitUntil(confirmAction(taskPath, "done", round, "Marked done", notification.tag, url));
    return;
  }
  if (event.action === "paid" && billPath) {
    event.waitUntil(confirmAction(billPath, "paid", round, "Marked paid", notification.tag, url));
    return;
  }
  if (event.action === "snooze" && (taskPath || billPath)) {
    event.waitUntil(snoozeAction(taskPath || billPath, round, url));
    return;
  }
  event.waitUntil(openApp(url));
});

/* The browser replaced this device's push subscription (the push service rotated it). Get the new
 * one, or make one from the old options, and tell the server so reminders keep arriving. */
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        let subscription = event.newSubscription;
        if (!subscription && event.oldSubscription && event.oldSubscription.options) {
          subscription = await self.registration.pushManager.subscribe(
            event.oldSubscription.options,
          );
        }
        if (!subscription) return;
        await fetch("/api/reminders/subscription", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            oldEndpoint: event.oldSubscription ? event.oldSubscription.endpoint : undefined,
            subscription: subscription.toJSON(),
          }),
        });
      } catch {
        // Nothing more to do; Settings shows reminders as off and one tap turns them back on.
      }
    })(),
  );
});
