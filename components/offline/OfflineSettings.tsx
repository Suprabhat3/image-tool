"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, CloudDownload, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  applyUpdate,
  checkForUpdateNow,
  disableOffline,
  enableOffline,
  formatMB,
  storageUsage,
  useOffline,
  type OfflineState,
} from "@/lib/offline";

const ERROR_TEXT: Record<NonNullable<OfflineState["error"]>, string> = {
  network:
    "Saving stopped because the connection dropped. What’s already saved is kept, so trying again picks up where it stopped.",
  stale: "A new version of the site just came out. It will be saved automatically in a moment.",
  quota: "This device doesn’t have enough free space to save every tool. Free up some space, then try again.",
};

function versionDate(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

/** Status and controls for offline mode, on the Offline mode page. */
export default function OfflineSettings() {
  const s = useOffline();
  const [usage, setUsage] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  // Refresh "space used" whenever what is saved changes.
  useEffect(() => {
    let cancelled = false;
    storageUsage().then((u) => {
      if (!cancelled) setUsage(u);
    });
    return () => {
      cancelled = true;
    };
  }, [s.enabled, s.ready, s.downloading]);

  const size = formatMB(s.transferBytes);
  const pct = s.total > 0 ? Math.min(100, Math.round((s.done / s.total) * 100)) : 0;

  let body: React.ReactNode;

  if (!s.checked) {
    body = <p className="text-ink-2">Checking this browser…</p>;
  } else if (s.dev) {
    body = (
      <p className="text-ink-2">
        Offline mode is switched off in development so you always see the latest code. Run a production build
        (<code className="font-type">pnpm build &amp;&amp; pnpm start</code>) to try it.
      </p>
    );
  } else if (!s.supported) {
    body = (
      <p className="text-ink-2">
        This browser can’t save websites for offline use (or it’s in a private window). The tools still work here
        whenever you’re online.
      </p>
    );
  } else if (s.downloading) {
    body = (
      <>
        <p className="flex items-center gap-2 font-bold text-ink">
          <CloudDownload aria-hidden className="size-5 text-image" />
          Saving tools on this device…
        </p>
        <progress
          value={s.total > 0 ? s.done : undefined}
          max={s.total || undefined}
          aria-label="Saving tools for offline use"
          className="mt-4 block h-2.5 w-full appearance-none overflow-hidden rounded-full bg-rule [&::-moz-progress-bar]:bg-image [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-image"
        />
        <p className="mt-2 text-sm text-ink-2" role="status">
          {s.total > 0 ? `${pct}% done. ` : ""}You can keep using the site, or leave this page: saving continues.
        </p>
      </>
    );
  } else if (s.enabled && s.ready) {
    const date = versionDate(s.builtAt);
    body = (
      <>
        <p className="flex items-center gap-2 font-bold text-ink" role="status">
          <CheckCircle2 aria-hidden className="size-5 text-image" />
          On. Every tool works on this device without internet.
        </p>
        <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm text-ink-2 sm:grid-cols-[auto_1fr]">
          {date && (
            <>
              <dt className="font-semibold text-ink">Saved version</dt>
              <dd>{date}</dd>
            </>
          )}
          {usage ? (
            <>
              <dt className="font-semibold text-ink">Space used</dt>
              <dd>About {formatMB(usage)}</dd>
            </>
          ) : null}
        </dl>
        {s.updateReady ? (
          <div className="mt-5 rounded-md border border-pdf/40 bg-pdf-tint p-4">
            <p className="font-semibold text-ink">A new version is downloaded and ready.</p>
            <Button size="sm" variant="pdf" className="mt-3" onClick={applyUpdate}>
              <RefreshCw aria-hidden className="size-4" />
              Reload to update
            </Button>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={checkForUpdateNow} disabled={!s.online}>
              Check for updates
            </Button>
          </div>
        )}
        <div className="mt-6 border-t border-rule pt-4">
          {confirmRemove ? (
            <div role="group" aria-label="Confirm removal">
              <p className="text-sm text-ink-2">
                Remove the saved copy? The tools will need internet again until you save them again.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    disableOffline();
                    setConfirmRemove(false);
                  }}
                >
                  Remove offline copy
                </Button>
                <Button size="sm" variant="quiet" onClick={() => setConfirmRemove(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="quiet" onClick={() => setConfirmRemove(true)}>
              Remove offline copy…
            </Button>
          )}
        </div>
      </>
    );
  } else {
    // Off, or on but incomplete (an interrupted download or an error).
    const resuming = s.enabled;
    body = (
      <>
        {s.error ? (
          <p className="rounded-md border border-stamp/50 bg-stamp-tint p-3 text-sm text-ink" role="alert">
            {ERROR_TEXT[s.error]}
          </p>
        ) : (
          <p className="text-ink-2">
            {resuming
              ? "Offline mode is on, but not everything is saved yet."
              : "Off. Tools need an internet connection to open."}
          </p>
        )}
        {!s.online && (
          <p className="mt-3 flex items-center gap-2 text-sm text-ink-2">
            <WifiOff aria-hidden className="size-4" />
            You’re offline right now. Connect to the internet to save the tools.
          </p>
        )}
        {s.error !== "stale" && (
          <Button size="md" variant="image" className="mt-4" onClick={() => enableOffline("page")} disabled={!s.online}>
            <CloudDownload aria-hidden className="size-5" />
            {resuming || s.error ? "Finish saving" : `Save for offline${size ? ` (about ${size})` : ""}`}
          </Button>
        )}
      </>
    );
  }

  return (
    <section
      aria-labelledby="offline-status-heading"
      className="rounded-lg border border-rule bg-card p-5 shadow-paper sm:p-8"
    >
      <h2 id="offline-status-heading" className="mb-3 font-type text-sm font-bold tracking-wide text-ink-3 uppercase">
        On this device
      </h2>
      {body}
    </section>
  );
}
