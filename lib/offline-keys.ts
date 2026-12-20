/**
 * What the device remembers about offline mode, shared by the client code
 * (lib/offline.ts) and the root layout's pre-paint script. Plain module (not
 * "use client") so server components can import it.
 */

/** { dismissedAt?: number } once the visitor says "not now" to the offline offer. */
export const OFFER_KEY = "tinytools:offline-offer";
/** "1" while this device has offline mode turned on. */
export const ENABLED_KEY = "tinytools:offline-enabled";
/** After the visitor dismisses the offer, ask again after this long. */
export const OFFER_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Runs in <head> before the page paints. The server always renders the offline
 * banner, so it never pushes the page down after load; this hides it first when
 * the device has already saved the site, the visitor dismissed the offer, or the
 * browser can't save sites. The CSS rule lives in app/globals.css.
 */
export function offlineBannerScript(dev: boolean): string {
  if (dev) return `document.documentElement.setAttribute("data-offline-banner","off")`;
  return (
    `try{var d=document.documentElement,l=localStorage,` +
    `o=JSON.parse(l.getItem(${JSON.stringify(OFFER_KEY)})||"{}");` +
    `if(!("serviceWorker" in navigator)||!window.isSecureContext||` +
    `l.getItem(${JSON.stringify(ENABLED_KEY)})==="1"||` +
    `(o.dismissedAt&&Date.now()-o.dismissedAt<${OFFER_SNOOZE_MS}))` +
    `d.setAttribute("data-offline-banner","off")}catch(e){}`
  );
}
