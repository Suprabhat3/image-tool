"use client";

/**
 * Offline mode, page side: registers the service worker (public/sw.js, built by
 * scripts/build-sw.mjs from worker/service-worker.js), mirrors its state, and
 * sends it the visitor's choices.
 *
 * Offline mode is opt-in. Nothing is stored until the visitor turns it on, from
 * the offer card (components/offline/OfflineManager.tsx) or the Offline mode
 * page (/offline).
 */

import { useSyncExternalStore } from "react";
import { hasUnsavedWork } from "@/hooks/useUnsavedChanges";
import { ENABLED_KEY, OFFER_KEY, OFFER_SNOOZE_MS } from "@/lib/offline-keys";

export type OfflineError = "network" | "stale" | "quota";
/** Which control started the download: each shows its own progress, so the others stay quiet. */
export type StartOrigin = "banner" | "card" | "page";

export interface OfflineState {
  /** Detection finished. Until then, render nothing that depends on support. */
  checked: boolean;
  /** This browser can save the site (service workers + Cache Storage), in a production build. */
  supported: boolean;
  /** Development build: the service worker is off so it never serves stale code while editing. */
  dev: boolean;
  online: boolean;
  /** The visitor turned offline mode on. */
  enabled: boolean;
  /** Every page and file of the current version is saved. */
  ready: boolean;
  downloading: boolean;
  /** Bytes saved so far / bytes in total, while downloading. */
  done: number;
  total: number;
  error: OfflineError | null;
  /** A new version is downloaded and waits for a reload. */
  updateReady: boolean;
  /** The download was started by the visitor during this page's life (not a quiet resume). */
  startedHere: boolean;
  startedFrom: StartOrigin | null;
  buildId: string | null;
  builtAt: string | null;
  /** Size of a full offline copy on the device, and roughly over the network. */
  totalBytes: number | null;
  transferBytes: number | null;
}

const INITIAL: OfflineState = {
  checked: false,
  supported: false,
  dev: false,
  online: true,
  enabled: false,
  ready: false,
  downloading: false,
  done: 0,
  total: 0,
  error: null,
  updateReady: false,
  startedHere: false,
  startedFrom: null,
  buildId: null,
  builtAt: null,
  totalBytes: null,
  transferBytes: null,
};

let state: OfflineState = INITIAL;
const listeners = new Set<() => void>();

function set(patch: Partial<OfflineState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOffline(): OfflineState {
  return useSyncExternalStore(subscribe, () => state, () => INITIAL);
}

// ---------------------------------------------------------------------------

const SW_URL = "/sw.js";
const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;
const UPDATE_CHECK_ON_FOCUS_AFTER = 30 * 60 * 1000;

let registration: ServiceWorkerRegistration | null = null;
let started = false;
let reloadOnControllerChange = false;
let resumeTried = false;
let lastUpdateCheck = 0;
let resolveRegistered: (reg: ServiceWorkerRegistration) => void = () => {};
const registered = new Promise<ServiceWorkerRegistration>((resolve) => (resolveRegistered = resolve));

interface WorkerState {
  buildId: string;
  builtAt: string;
  totalBytes: number;
  transferBytes: number;
  enabled: boolean;
  ready: boolean;
  downloading: boolean;
  done: number;
  total: number;
  error: OfflineError | null;
}

function post(worker: ServiceWorker | null | undefined, type: string) {
  worker?.postMessage({ type });
}

function checkForUpdate() {
  if (!registration || !navigator.onLine) return;
  lastUpdateCheck = Date.now();
  registration.update().catch(() => {
    // Offline or the server is unreachable; the next check will retry.
  });
}

function onWorkerMessage(event: MessageEvent) {
  // Only the active worker speaks for this page; a new version still installing is ignored.
  if (!registration || event.source !== registration.active) return;
  const data = event.data as { type?: string; state?: WorkerState } | null;
  if (data?.type !== "TT_STATE" || !data.state) return;
  const w = data.state;
  set({
    enabled: w.enabled,
    ready: w.ready,
    downloading: w.downloading,
    done: w.done,
    total: w.total,
    error: w.error,
    buildId: w.buildId,
    builtAt: w.builtAt,
    totalBytes: w.totalBytes,
    transferBytes: w.transferBytes,
    startedHere: state.startedHere && (w.downloading || w.ready || w.error !== null),
  });
  rememberEnabled(w.enabled);
  trackWaitingWorker();

  // Turned on, but an earlier download was interrupted (tab closed, connection lost): pick it up quietly.
  if (w.enabled && !w.ready && !w.downloading && !resumeTried && navigator.onLine) {
    resumeTried = true;
    post(registration.active, "TT_ENABLE");
  }
}

/** A new version is "ready" once installed and waiting, which only happens while offline mode is on. */
function trackWaitingWorker() {
  if (!registration) return;
  set({ updateReady: !!registration.waiting && !!navigator.serviceWorker.controller && state.enabled });
}

function watchForUpdates(reg: ServiceWorkerRegistration) {
  reg.addEventListener("updatefound", () => {
    const incoming = reg.installing;
    incoming?.addEventListener("statechange", () => {
      if (incoming.state === "installed" || incoming.state === "activated" || incoming.state === "redundant") {
        trackWaitingWorker();
      }
    });
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadOnControllerChange) {
      window.location.reload();
      return;
    }
    // Another tab applied an update. This tab's pages came from the previous
    // version; reload it too, unless the visitor has work open here.
    if (state.enabled && !hasUnsavedWork()) {
      window.location.reload();
      return;
    }
    set({ updateReady: state.enabled });
    post(navigator.serviceWorker.controller, "TT_STATUS");
  });

  // "Whenever the visitor is back online, get the latest version."
  window.addEventListener("online", checkForUpdate);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - lastUpdateCheck > UPDATE_CHECK_ON_FOCUS_AFTER) {
      checkForUpdate();
    }
  });
  window.setInterval(() => {
    if (document.visibilityState === "visible") checkForUpdate();
  }, UPDATE_CHECK_INTERVAL);
}

/** Call once on the client. Registers the service worker and starts mirroring its state. */
export async function startOffline() {
  if (started || typeof window === "undefined") return;
  started = true;

  const updateOnline = () => set({ online: navigator.onLine });
  window.addEventListener("online", updateOnline);
  window.addEventListener("offline", updateOnline);
  updateOnline();

  const supported = "serviceWorker" in navigator && "caches" in window && window.isSecureContext;

  if (process.env.NODE_ENV !== "production") {
    // Never let a worker from an earlier `next start` serve stale code during development.
    if (supported) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    set({ checked: true, supported: false, dev: true });
    return;
  }

  if (!supported) {
    set({ checked: true, supported: false });
    return;
  }

  navigator.serviceWorker.addEventListener("message", onWorkerMessage);
  // Register after the page has loaded, so the worker never competes with the first render.
  if (document.readyState !== "complete") {
    await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  }
  try {
    registration = await navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" });
  } catch {
    // Also drop a "Download" the visitor may have clicked while this was starting.
    set({ checked: true, supported: false, downloading: false, startedHere: false, startedFrom: null });
    return;
  }
  lastUpdateCheck = Date.now();
  watchForUpdates(registration);
  resolveRegistered(registration);

  const ready = await navigator.serviceWorker.ready;
  registration = ready;
  set({ checked: true, supported: true });
  trackWaitingWorker();
  post(ready.active, "TT_STATUS");
}

/** Saves every tool on this device. Safe to call again: already-saved files are skipped. */
export async function enableOffline(from: StartOrigin = "page") {
  // Ask the browser not to clear the saved copy when space runs low. Chrome and
  // Edge decide silently; Firefox may ask the visitor, which is why this only
  // runs after they chose to save the site (and before any await, while the
  // click still counts as theirs).
  navigator.storage?.persist?.().catch(() => {});
  set({ startedHere: true, startedFrom: from, downloading: true, error: null, done: 0 });
  // Clicked before the service worker finished starting: wait for it.
  const reg = registration?.active ? registration : await registered;
  const active = reg.active ?? (await navigator.serviceWorker.ready).active;
  post(active, "TT_ENABLE");
}

/** Deletes the saved copy and turns offline mode off. */
export function disableOffline() {
  if (!registration?.active) return;
  set({ startedHere: false, startedFrom: null });
  post(registration.active, "TT_DISABLE");
  // The offer may show again (the pre-paint script hid it while the site was saved).
  rememberEnabled(false);
  document.documentElement.removeAttribute("data-offline-banner");
}

// ---------------------------------------------------------------------------
// Remembered on the device, so the page can decide before it first paints
// (see lib/offline-keys.ts) and the offline banner never pops in late.
// ---------------------------------------------------------------------------

function rememberEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(ENABLED_KEY, "1");
    else localStorage.removeItem(ENABLED_KEY);
  } catch {
    // Private mode or storage full: the banner just decides a moment later.
  }
}

function readOfferSnoozed(): boolean {
  try {
    const record = JSON.parse(localStorage.getItem(OFFER_KEY) || "{}") as { dismissedAt?: number };
    return !!record.dismissedAt && Date.now() - record.dismissedAt < OFFER_SNOOZE_MS;
  } catch {
    return false;
  }
}

let offerSnoozed: boolean | null = null;
const offerListeners = new Set<() => void>();

/** True when the visitor said "not now" to the offline offer recently. */
export function useOfferSnoozed(): boolean {
  return useSyncExternalStore(
    (listener) => {
      offerListeners.add(listener);
      return () => offerListeners.delete(listener);
    },
    () => (offerSnoozed ??= readOfferSnoozed()),
    () => false,
  );
}

/** "Not now": hide the offline offer for OFFER_SNOOZE_MS. */
export function snoozeOffer() {
  try {
    const record = JSON.parse(localStorage.getItem(OFFER_KEY) || "{}");
    localStorage.setItem(OFFER_KEY, JSON.stringify({ ...record, dismissedAt: Date.now() }));
  } catch {
    // Storage unavailable: hidden for this page only.
  }
  offerSnoozed = true;
  offerListeners.forEach((l) => l());
}

/** Switches to the downloaded new version and reloads this tab. */
export function applyUpdate() {
  const waiting = registration?.waiting;
  if (!waiting) {
    window.location.reload();
    return;
  }
  reloadOnControllerChange = true;
  post(waiting, "TT_SKIP_WAITING");
}

/** Asks the server for a newer version now. */
export function checkForUpdateNow() {
  checkForUpdate();
}

/** Space this site uses on the device, if the browser reports it. */
export async function storageUsage(): Promise<number | null> {
  try {
    const estimate = await navigator.storage?.estimate?.();
    return estimate?.usage ?? null;
  } catch {
    return null;
  }
}

export function formatMB(bytes: number | null | undefined): string {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}
