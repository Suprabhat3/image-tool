"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, CheckCircle2, CloudDownload, RefreshCw, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { hasUnsavedWork } from "@/hooks/useUnsavedChanges";
import {
  applyUpdate,
  enableOffline,
  startOffline,
  useOffline,
  type OfflineState,
} from "@/lib/offline";

const OFFLINE_PAGE = "/offline";

function Card({
  icon,
  title,
  children,
  onClose,
  closeLabel = "Dismiss",
  className,
}: {
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "pointer-events-auto w-full max-w-sm rounded-md border border-rule-strong bg-card px-4 py-3.5 shadow-lift animate-folder",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 shrink-0">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.95rem] leading-snug font-bold text-ink">{title}</h2>
          {children}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="target -my-1.5 -mr-2 grid place-items-center rounded-md text-ink-3 hover:bg-ink/5 hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>
    </section>
  );
}

function Progress({ s }: { s: OfflineState }) {
  const pct = s.total > 0 ? Math.min(100, Math.round((s.done / s.total) * 100)) : 0;
  return (
    <>
      <progress
        value={s.total > 0 ? s.done : undefined}
        max={s.total || undefined}
        aria-label="Saving tools for offline use"
        className="mt-3 block h-2 w-full appearance-none overflow-hidden rounded-full bg-rule [&::-moz-progress-bar]:bg-image [&::-webkit-progress-bar]:bg-rule [&::-webkit-progress-value]:bg-image [&::-webkit-progress-value]:transition-[width]"
      />
      <p className="mt-1.5 text-sm text-ink-2">
        {s.total > 0 ? `${pct}% · ` : ""}You can keep using the site.
      </p>
    </>
  );
}

const ERROR_TEXT: Record<NonNullable<OfflineState["error"]>, string> = {
  network: "The connection dropped. What’s already saved is kept, so trying again picks up where it stopped.",
  stale: "A new version of the site just came out. It will be saved automatically in a moment.",
  quota: "This device doesn’t have enough free space. Free up some space, then try again.",
};

/**
 * Offline mode, everywhere: registers the service worker, shows download
 * progress and "new version ready", and says when the device is offline.
 * Offering offline use is the banner's job (OfflineBanner, under the navbar).
 * Mounted once in the root layout.
 */
export default function OfflineManager() {
  const s = useOffline();
  const pathname = usePathname();
  const onOfflinePage = pathname === OFFLINE_PAGE;

  const [hidden, setHidden] = useState({ progress: false, done: false, error: false, update: false });
  const hide = (key: keyof typeof hidden) => setHidden((h) => ({ ...h, [key]: true }));

  useEffect(() => {
    startOffline();
  }, []);

  // The Offline mode page and the offline banner (under the navbar) show their own
  // status and progress; these cards cover everything else, without repeating them.
  const showUpdate = s.updateReady && !hidden.update && !onOfflinePage;
  const mine = s.startedHere && s.startedFrom !== "banner" && !onOfflinePage;
  const showProgress = mine && s.downloading && !hidden.progress;
  const showError = mine && !s.downloading && !!s.error && !hidden.error;
  const showDone = mine && !s.downloading && s.ready && !hidden.done;

  // "Ready" confirms and then gets out of the way; the Offline mode page keeps the status.
  useEffect(() => {
    if (!showDone) return;
    const t = window.setTimeout(() => setHidden((h) => ({ ...h, done: true })), 8000);
    return () => clearTimeout(t);
  }, [showDone]);

  let card: React.ReactNode = null;
  let announcement = "";

  if (showUpdate) {
    const busy = hasUnsavedWork();
    announcement = "A new version is ready. Actions available.";
    card = (
      <Card
        icon={<RefreshCw className="size-5 text-pdf" />}
        title="A new version is ready"
        onClose={() => hide("update")}
        closeLabel="Later"
      >
        <p className="mt-1 text-sm text-ink-2">
          {busy
            ? "Download what you’re working on first: reloading clears the files open in this tool."
            : "Reload to use it. Otherwise it starts the next time you open the site."}
        </p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={applyUpdate}>
            Reload
          </Button>
          <Button size="sm" variant="quiet" onClick={() => hide("update")}>
            Later
          </Button>
        </div>
      </Card>
    );
  } else if (showProgress) {
    announcement = "Saving tools for offline use.";
    card = (
      <Card
        icon={<CloudDownload className="size-5 text-image" />}
        title="Saving tools for offline use…"
        onClose={() => hide("progress")}
        closeLabel="Hide (saving continues)"
      >
        <Progress s={s} />
      </Card>
    );
  } else if (showError) {
    announcement = "Couldn’t finish saving for offline use. Actions available.";
    card = (
      <Card
        icon={<AlertTriangle className="size-5 text-stamp" />}
        title="Couldn’t finish saving for offline use"
        onClose={() => hide("error")}
      >
        <p className="mt-1 text-sm text-ink-2">{ERROR_TEXT[s.error!]}</p>
        {s.error !== "stale" && (
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => enableOffline("card")} disabled={!s.online}>
              Try again
            </Button>
          </div>
        )}
      </Card>
    );
  } else if (showDone) {
    announcement = "Ready offline. Every tool now works without internet.";
    card = (
      <Card icon={<CheckCircle2 className="size-5 text-image" />} title="Ready offline" onClose={() => hide("done")}>
        <p className="mt-1 text-sm text-ink-2">
          Every tool now works without internet. Updates download by themselves when you’re online.
        </p>
      </Card>
    );
  }

  const offlineNote = !s.online
    ? s.enabled && s.ready
      ? "Offline · every tool still works"
      : s.enabled
        ? "Offline · saved tools still work"
        : "You’re offline · this page still works"
    : null;

  return (
    <>
      {/* Present from page load so announcements are reliable. */}
      <div aria-live="polite" className="sr-only">
        {announcement || offlineNote || ""}
      </div>
      <div
        role="region"
        aria-label="Offline mode"
        className={cn(
          "pointer-events-none fixed inset-x-0 z-140 flex flex-col items-center gap-2 px-3",
          // Phones: at the top, clear of tools' sticky action bars and of toasts.
          "top-[max(0.75rem,env(safe-area-inset-top))]",
          // Wider screens: bottom-left, clear of the centered toasts.
          "sm:top-auto sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:flex-col-reverse sm:items-start sm:px-5",
        )}
      >
        {offlineNote && (
          <Link
            href={OFFLINE_PAGE}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-rule-strong bg-ink px-3.5 py-1.5 text-sm font-semibold text-white shadow-lift"
          >
            <WifiOff aria-hidden className="size-4 text-marker" />
            {offlineNote}
          </Link>
        )}
        {card}
      </div>
    </>
  );
}
