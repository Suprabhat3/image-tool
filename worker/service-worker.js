/* NothingUploaded offline service worker.
 *
 * Template only: scripts/build-sw.mjs prepends `self.__TT_BUILD` (the build ID and
 * every page and file of that build) and writes the result to public/sw.js.
 *
 * Offline mode is opt-in. Until the visitor turns it on, this worker stores
 * nothing except a one-page "you're offline" fallback, and the network handles
 * every request.
 *
 * Once it is on:
 *   - Every page (HTML + RSC payload) of this build is saved in a cache that
 *     belongs to this build, and pages are served from it first. Pages and the
 *     scripts they load therefore always come from the same build, online or
 *     offline, and client-side navigation keeps working without a connection
 *     (files handed from one tool to another stay in memory).
 *   - Static files go in one shared cache. A new version downloads only the
 *     files that changed, then waits until the visitor reloads (or next opens
 *     the site) so an open tool is never swapped out mid-task.
 */

const BUILD = self.__TT_BUILD;

const PREFIX = "tinytools-";
const ASSET_CACHE = `${PREFIX}assets`;
const PAGE_CACHE_PREFIX = `${PREFIX}pages-`;
const PAGE_CACHE = `${PAGE_CACHE_PREFIX}${BUILD.id}`;
const SHELL_CACHE = `${PREFIX}shell`;
const META_CACHE = `${PREFIX}meta`;

const FALLBACK_URL = "/offline-fallback.html";
const RSC_KEY_SUFFIX = "?__tt=rsc";
const META = {
  enabled: "/__tt/enabled",
  complete: "/__tt/complete",
  keptKeys: "/__tt/kept-keys",
  installFailures: "/__tt/install-failures",
};

/** After this many failed attempts to download one version, install it anyway rather than never updating. */
const MAX_INSTALL_FAILURES = 3;
const CONCURRENCY = 6;

const absolute = (path) => new URL(path, self.location.origin).href;

/** pathname -> cache key. Revisioned files get the revision in the key, so a changed file gets a new entry. */
const assetKeys = new Map(
  BUILD.assets.map((a) => [a.url, absolute(a.rev ? `${a.url}?__tt_rev=${a.rev}` : a.url)]),
);

// ---------------------------------------------------------------------------
// Small persistent settings, stored as JSON responses in their own cache.
// ---------------------------------------------------------------------------

async function readMeta(key) {
  const cache = await caches.open(META_CACHE);
  const res = await cache.match(key);
  return res ? res.json() : null;
}

async function writeMeta(key, value) {
  const cache = await caches.open(META_CACHE);
  await cache.put(key, new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } }));
}

let enabled = false;
let enabledSettled = false;
const enabledLoaded = readMeta(META.enabled)
  .then(
    (value) => (enabled = value === true),
    () => (enabled = false),
  )
  .finally(() => (enabledSettled = true));

async function setEnabled(value) {
  enabled = value;
  await writeMeta(META.enabled, value);
  await updateNavigationPreload();
}

/** Builds whose pages and files are fully saved. Keeps the last two, for the moment a new version takes over. */
async function markComplete() {
  const list = (await readMeta(META.complete)) || [];
  await writeMeta(META.complete, [BUILD.id, ...list.filter((id) => id !== BUILD.id)].slice(0, 2));
}

async function isComplete() {
  const list = (await readMeta(META.complete)) || [];
  return list.includes(BUILD.id);
}

/**
 * With offline mode off, pages come from the network, so let the browser start
 * that request while this worker boots. With it on, pages come from the cache
 * and a preload would be a wasted request.
 */
async function updateNavigationPreload() {
  const preload = self.registration.navigationPreload;
  if (!preload) return;
  try {
    if (enabled) await preload.disable();
    else await preload.enable();
  } catch {
    // Not supported in this context; harmless.
  }
}

// ---------------------------------------------------------------------------
// State shared with open pages.
// ---------------------------------------------------------------------------

const state = {
  buildId: BUILD.id,
  builtAt: BUILD.builtAt,
  totalBytes: BUILD.totalBytes,
  transferBytes: BUILD.transferBytes,
  enabled: false,
  ready: false,
  downloading: false,
  done: 0,
  total: 0,
  /** null | "network" | "stale" | "quota" */
  error: null,
};

async function refreshState() {
  await enabledLoaded;
  state.enabled = enabled;
  state.ready = enabled && (await isComplete());
}

async function broadcast() {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const message = { type: "TT_STATE", state: { ...state } };
  for (const client of windows) client.postMessage(message);
}

let lastProgressBroadcast = 0;
function reportProgress(done, total) {
  state.done = done;
  state.total = total;
  const now = Date.now();
  if (now - lastProgressBroadcast > 200 || done === total) {
    lastProgressBroadcast = now;
    broadcast();
  }
}

// ---------------------------------------------------------------------------
// Downloading a build.
// ---------------------------------------------------------------------------

/** The server is already on a newer build than this worker: a fresh worker will take over. */
class StaleBuildError extends Error {}
class CancelledError extends Error {}

let cancelRequested = false;

async function fetchWithRetry(url, init, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    if (cancelRequested) throw new CancelledError();
    try {
      const res = await fetch(url, { credentials: "same-origin", ...init });
      if (res.ok) return res;
      if (res.status < 500) throw new Error(`${url} answered ${res.status}`);
      lastError = new Error(`${url} answered ${res.status}`);
    } catch (err) {
      if (err instanceof CancelledError) throw err;
      lastError = err;
    }
    await new Promise((resolve) => setTimeout(resolve, 600 * 2 ** i));
  }
  throw lastError;
}

/** A clean copy: no redirect flag (navigations refuse redirected responses), no stale encoding headers. */
function cleanResponse(res, body) {
  const headers = new Headers(res.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  return new Response(body, { status: 200, statusText: "OK", headers });
}

async function savePage(cache, path) {
  const [html, rsc] = await Promise.all([
    fetchWithRetry(path, { cache: "no-cache" }),
    fetchWithRetry(path, { cache: "no-store", headers: { RSC: "1" } }),
  ]);
  const [htmlText, rscText] = await Promise.all([html.text(), rsc.text()]);

  // Both must belong to this build, or pages and scripts would not match.
  if (!htmlText.includes(BUILD.id) || !rscText.includes(BUILD.id)) throw new StaleBuildError(path);
  if (!(rsc.headers.get("content-type") || "").startsWith("text/x-component")) {
    throw new Error(`${path} did not return an RSC payload`);
  }

  await cache.put(path, cleanResponse(html, htmlText));
  await cache.put(path + RSC_KEY_SUFFIX, cleanResponse(rsc, rscText));
}

async function saveAsset(cache, asset, key) {
  // Hashed files can come from the HTTP cache; revisioned ones are checked with the server.
  const res = await fetchWithRetry(asset.url, { cache: asset.rev ? "no-cache" : "default" });
  await cache.put(key, res);
}

/** Runs jobs a few at a time. On the first failure it stops starting new ones, lets running ones finish, then throws. */
async function runPool(jobs, onJobDone) {
  let next = 0;
  let failure = null;
  async function worker() {
    while (next < jobs.length && !failure) {
      const job = jobs[next++];
      try {
        await job.run();
        onJobDone(job);
      } catch (err) {
        failure = failure || err;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
  if (failure) throw failure;
}

/** Saves every page and file of this build, skipping what is already saved. */
async function precacheBuild(onProgress) {
  const [assetCache, pageCache] = await Promise.all([caches.open(ASSET_CACHE), caches.open(PAGE_CACHE)]);
  const savedAssets = new Set((await assetCache.keys()).map((req) => req.url));
  const savedPages = new Set((await pageCache.keys()).map((req) => req.url));

  let done = 0;
  const jobs = [];

  for (const asset of BUILD.assets) {
    const key = assetKeys.get(asset.url);
    if (savedAssets.has(key)) done += asset.size;
    else jobs.push({ size: asset.size, run: () => saveAsset(assetCache, asset, key) });
  }
  for (const page of BUILD.pages) {
    if (savedPages.has(absolute(page.url)) && savedPages.has(absolute(page.url + RSC_KEY_SUFFIX))) done += page.size;
    else jobs.push({ size: page.size, run: () => savePage(pageCache, page.url) });
  }

  onProgress(done, BUILD.totalBytes);
  await runPool(jobs, (job) => {
    done += job.size;
    onProgress(done, BUILD.totalBytes);
  });
}

function classifyError(err) {
  if (err instanceof StaleBuildError) return "stale";
  if (err && err.name === "QuotaExceededError") return "quota";
  return "network";
}

let downloadJob = null;

function enableOffline() {
  if (downloadJob) return downloadJob;
  downloadJob = (async () => {
    cancelRequested = false;
    await setEnabled(true);
    Object.assign(state, { enabled: true, downloading: true, error: null });
    await broadcast();
    try {
      await precacheBuild(reportProgress);
      await markComplete();
      // Remember this version's files, so the next update keeps them for tabs still open on it.
      await writeMeta(META.keptKeys, [...assetKeys.values()]);
      state.ready = true;
    } catch (err) {
      if (!(err instanceof CancelledError)) {
        state.error = classifyError(err);
        // A newer version is live: ask the browser to fetch it; it will finish the job.
        if (state.error === "stale") self.registration.update().catch(() => {});
      }
    } finally {
      state.downloading = false;
      downloadJob = null;
      await refreshState();
      await broadcast();
    }
  })();
  return downloadJob;
}

async function deleteSavedCopy() {
  const names = await caches.keys();
  await Promise.all(
    names.filter((n) => n === ASSET_CACHE || n.startsWith(PAGE_CACHE_PREFIX)).map((n) => caches.delete(n)),
  );
  const meta = await caches.open(META_CACHE);
  await Promise.all([meta.delete(META.complete), meta.delete(META.keptKeys)]);
}

async function disableOffline() {
  cancelRequested = true;
  await setEnabled(false);
  if (downloadJob) await downloadJob.catch(() => {});
  await deleteSavedCopy();
  Object.assign(state, { enabled: false, ready: false, downloading: false, done: 0, total: 0, error: null });
  await broadcast();
}

async function saveFallbackPage() {
  try {
    const res = await fetch(FALLBACK_URL, { cache: "reload" });
    if (res.ok) await (await caches.open(SHELL_CACHE)).put(FALLBACK_URL, res);
  } catch {
    // Not critical: without it an offline visitor sees the browser's own offline page.
  }
}

// ---------------------------------------------------------------------------
// Lifecycle.
// ---------------------------------------------------------------------------

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await saveFallbackPage();
      await enabledLoaded;

      if (!enabled) {
        // Nothing is served from a cache, so the new version can take over at once.
        await self.skipWaiting();
        return;
      }

      // Offline mode is on: download this version's changes now, in the background.
      // If that fails, the install fails and the current version keeps working;
      // the browser tries again on a later visit.
      try {
        await precacheBuild(() => {});
        await markComplete();
      } catch (err) {
        const record = (await readMeta(META.installFailures)) || {};
        const count = record.build === BUILD.id ? record.count + 1 : 1;
        await writeMeta(META.installFailures, { build: BUILD.id, count });
        // Never stay stuck on an old version forever: after repeated failures, install
        // anyway. Pages that did not download are fetched from the network.
        if (count < MAX_INSTALL_FAILURES || err instanceof StaleBuildError) throw err;
      }
      // Wait for the visitor: the page shows "New version ready · Reload".
    })(),
  );
});

/** Removes static files that neither this version nor the one before it uses. */
async function pruneAssets() {
  const current = new Set(assetKeys.values());
  const previous = new Set((await readMeta(META.keptKeys)) || []);
  const cache = await caches.open(ASSET_CACHE);
  const stale = (await cache.keys()).filter((req) => !current.has(req.url) && !previous.has(req.url));
  await Promise.all(stale.map((req) => cache.delete(req)));
  await writeMeta(META.keptKeys, [...current]);
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await enabledLoaded;
      await updateNavigationPreload();

      // Pages of older versions are never served again.
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith(PAGE_CACHE_PREFIX) && n !== PAGE_CACHE).map((n) => caches.delete(n)),
      );

      if (enabled) await pruneAssets();
      else await deleteSavedCopy();

      const meta = await caches.open(META_CACHE);
      await meta.delete(META.installFailures);

      await self.clients.claim();
      await refreshState();
      await broadcast();
    })(),
  );
});

// ---------------------------------------------------------------------------
// Messages from pages.
// ---------------------------------------------------------------------------

self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  switch (type) {
    case "TT_STATUS":
      event.waitUntil(refreshState().then(broadcast));
      break;
    case "TT_ENABLE":
      event.waitUntil(enableOffline());
      break;
    case "TT_DISABLE":
      event.waitUntil(disableOffline());
      break;
    case "TT_SKIP_WAITING":
      event.waitUntil(self.skipWaiting());
      break;
  }
});

// ---------------------------------------------------------------------------
// Requests.
// ---------------------------------------------------------------------------

function pageKey(pathname, rsc) {
  const path = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  return rsc ? path + RSC_KEY_SUFFIX : path;
}

async function cachedPage(pathname, rsc) {
  const cache = await caches.open(PAGE_CACHE);
  return cache.match(pageKey(pathname, rsc), { ignoreVary: true });
}

async function offlineFallback() {
  return (await caches.match(FALLBACK_URL, { cacheName: SHELL_CACHE })) || Response.error();
}

async function handleNavigation(event, url) {
  await enabledLoaded;
  if (enabled) {
    const cached = await cachedPage(url.pathname, false);
    if (cached) return cached;
  }
  try {
    const preloaded = await event.preloadResponse;
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch {
    return offlineFallback();
  }
}

async function handleRsc(request, url) {
  await enabledLoaded;
  if (!enabled) return fetch(request);

  // Prefetches: answer "nothing here" (204 is the router's cache-miss signal). The
  // router then asks for the full page payload on navigation, which comes from the
  // cache instantly, so no bandwidth is spent and nothing waits on a dead network.
  if (request.headers.has("Next-Router-Prefetch") || request.headers.has("Next-Router-Segment-Prefetch")) {
    return new Response(null, { status: 204 });
  }

  const cached = await cachedPage(url.pathname, true);
  if (cached) return cached;
  // Not saved (for example a page that does not exist): ask the network. If that
  // fails too, the router falls back to a normal page load, which shows the offline page.
  return fetch(request);
}

async function handleAsset(event, url, key) {
  await enabledLoaded;
  if (!enabled) return fetch(event.request);

  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(key);
  if (cached) return cached;

  const res = await fetch(event.request);
  // Hashed build files never change, so anything missed is safe to keep.
  if (res.ok && url.pathname.startsWith("/_next/static/")) {
    event.waitUntil(cache.put(key, res.clone()));
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event, url));
    return;
  }

  // Offline mode off: stay out of the way entirely. (Until the setting has loaded,
  // which takes a moment after the worker starts, the handlers below wait for it.)
  if (enabledSettled && !enabled) return;

  if (request.headers.get("RSC") === "1") {
    event.respondWith(handleRsc(request, url));
    return;
  }

  const key = assetKeys.get(url.pathname) || (url.pathname.startsWith("/_next/static/") ? absolute(url.pathname) : null);
  if (key) event.respondWith(handleAsset(event, url, key));
});
