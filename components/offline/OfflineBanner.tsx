"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, CheckCircle2, CloudDownload, Download, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { siteName } from "@/lib/brand";
import { enableOffline, formatMB, snoozeOffer, useOffline, useOfferSnoozed } from "@/lib/offline";

const OFFLINE_PAGE = "/offline";

type Phase = "offer" | "saving" | "done" | "error";

/** The label-maker tab at the start of the strip, in the drawer tabs' style. */
function Chip({ phase }: { phase: Phase }) {
  const tone =
    phase === "done" ? "bg-image text-white" : phase === "error" ? "bg-stamp text-white" : "bg-manila text-manila-ink";
  const Icon = phase === "done" ? CheckCircle2 : phase === "error" ? AlertTriangle : CloudDownload;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[5px] px-1.5 font-type text-xs font-bold tracking-wider uppercase sm:px-2",
        tone,
      )}
    >
      <Icon className="size-3.5" strokeWidth={2.5} />
      <span className="hidden sm:inline">{phase === "done" ? "Saved" : "Offline"}</span>
    </span>
  );
}

const actionClass =
  "group target inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-ink bg-card px-3 text-sm font-bold text-ink " +
  "transition-colors duration-150 hover:bg-ink hover:text-white active:translate-y-px focus-visible:outline-marker";

/**
 * A one-line strip under the navbar telling visitors the whole site can work
 * offline, with a button to download it once. Shown until they save the site
 * or dismiss it (it then stays away for 30 days). After "Download" it shows the
 * progress in place, then confirms and gets out of the way.
 *
 * The server always renders it so it never pushes the page down after load; a
 * pre-paint script (lib/offline-keys.ts) hides it first on devices that have
 * saved the site or dismissed the offer.
 */
export default function OfflineBanner() {
  const s = useOffline();
  const snoozed = useOfferSnoozed();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);

  const fromBanner = s.startedHere && s.startedFrom === "banner";
  let phase: Phase | null = null;
  if (closed || pathname === OFFLINE_PAGE) phase = null;
  else if (fromBanner && s.downloading) phase = "saving";
  else if (fromBanner && s.error) phase = "error";
  else if (fromBanner && s.ready) phase = "done";
  else if (!s.enabled && !snoozed && s.online && !(s.checked && !s.supported)) phase = "offer";

  // "Ready" confirms, then gets out of the way.
  useEffect(() => {
    if (phase !== "done") return;
    const t = window.setTimeout(() => setClosed(true), 8000);
    return () => clearTimeout(t);
  }, [phase]);

  if (!phase) return null;

  const pct = s.total > 0 ? Math.min(100, Math.round((s.done / s.total) * 100)) : 0;
  const size = formatMB(s.transferBytes);

  let message: React.ReactNode;
  let status = "";
  let action: React.ReactNode = null;

  if (phase === "offer") {
    message = (
      <>
        <span className="sm:hidden">
          <strong className="font-bold text-ink">Works offline too.</strong>
        </span>
        <span className="hidden sm:inline lg:hidden">
          <strong className="font-bold text-ink">Works without internet too.</strong> Download once, use every tool
          offline.
        </span>
        <span className="hidden lg:inline">
          <strong className="font-bold text-ink">{siteName} works without internet too.</strong> Download it once and
          every tool keeps working offline.
        </span>
      </>
    );
    action = (
      <>
        <button type="button" className={actionClass} onClick={() => enableOffline("banner")}>
          <Download aria-hidden className="size-4" />
          <span className="lg:hidden">Download</span>
          <span className="hidden lg:inline">
            Download for offline
            {size && <span className="font-type text-xs font-bold text-ink-3 group-hover:text-white"> · {size}</span>}
          </span>
        </button>
        <Link
          href={OFFLINE_PAGE}
          className="target hidden shrink-0 items-center rounded-md px-1 text-sm font-semibold text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink hover:decoration-ink md:inline-flex"
        >
          How it works
        </Link>
      </>
    );
  } else if (phase === "saving") {
    status = "Downloading every tool for offline use.";
    message = (
      <>
        <strong className="font-bold text-ink">
          <span className="sm:hidden">Downloading…</span>
          <span className="hidden sm:inline">Downloading every tool for offline use…</span>
        </strong>{" "}
        {s.total > 0 && <span className="font-type font-bold text-ink tabular">{pct}%</span>}
        <span className="hidden md:inline"> You can keep using the site.</span>
      </>
    );
  } else if (phase === "done") {
    status = "Ready offline. Every tool now works without internet.";
    message = (
      <>
        <strong className="font-bold text-ink">Ready offline.</strong>{" "}
        <span className="hidden min-[400px]:inline">Every tool now works without internet.</span>
      </>
    );
  } else {
    status = "Downloading for offline use stopped.";
    message = (
      <>
        <strong className="font-bold text-ink">Download stopped.</strong>{" "}
        <span className="hidden sm:inline">
          {s.error === "quota"
            ? "This device is out of space."
            : s.error === "stale"
              ? "A new version just came out; it will save in a moment."
              : "The connection dropped. What’s saved is kept."}
        </span>
      </>
    );
    if (s.error !== "stale") {
      action = (
        <button type="button" className={actionClass} onClick={() => enableOffline("banner")} disabled={!s.online}>
          Try again
        </button>
      );
    }
  }

  const dismiss = () => {
    if (phase === "offer") snoozeOffer();
    setClosed(true);
  };

  return (
    <div
      data-offline-banner-slot=""
      role="region"
      aria-label="Offline mode"
      className="relative border-b border-dashed border-rule-strong/70 bg-paper"
    >
      <div className="mx-auto flex min-h-11 w-full max-w-6xl items-center gap-2.5 px-3 py-1.5 sm:gap-3 sm:px-6">
        <Chip phase={phase} />
        <p className="min-w-0 flex-1 truncate text-sm text-ink-2">{message}</p>
        {action}
        <button
          type="button"
          onClick={dismiss}
          aria-label={phase === "offer" ? "Not now" : phase === "saving" ? "Hide (download continues)" : "Dismiss"}
          className="target -mr-2 grid size-8 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-ink/5 hover:text-ink"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {phase === "saving" && (
        <progress
          value={s.total > 0 ? s.done : undefined}
          max={s.total || undefined}
          aria-label="Downloading for offline use"
          className="absolute inset-x-0 -bottom-px block h-0.75 w-full appearance-none bg-transparent [&::-moz-progress-bar]:bg-image [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-image [&::-webkit-progress-value]:transition-[width]"
        />
      )}
      <p aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
