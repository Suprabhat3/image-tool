"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Info, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";

/* ------------------------------------------------------------------ */
/* Inline alert: errors and notes that stay on the page until resolved */
/* ------------------------------------------------------------------ */

export function InlineAlert({
  tone = "error",
  title,
  children,
  action,
  className,
}: {
  tone?: "error" | "info" | "success";
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const Icon = tone === "error" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-start gap-x-3 gap-y-2 rounded-md border px-3.5 py-3 text-sm sm:flex-nowrap sm:px-4",
        tone === "error" && "border-stamp/40 bg-stamp-tint text-ink",
        tone === "info" && "border-marker bg-marker-tint text-ink",
        tone === "success" && "border-image/30 bg-image-tint text-ink",
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "mt-0.5 size-5 shrink-0",
          tone === "error" && "text-stamp",
          tone === "info" && "text-manila-ink",
          tone === "success" && "text-image",
        )}
      />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        <div className="leading-snug text-ink-2">{children}</div>
      </div>
      {/* On phones the action drops under the text (aligned with it) so the message keeps its full width. */}
      {action && <div className="basis-full pl-8 sm:basis-auto sm:shrink-0 sm:pl-0">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confirm-in-place: destructive actions ask once, inline, no modal    */
/* ------------------------------------------------------------------ */

export function ConfirmAction({
  label,
  confirmLabel,
  question,
  onConfirm,
  skipConfirm = false,
  size = "md",
}: {
  /** Resting button label, e.g. "Start over". */
  label: string;
  /** Destructive confirm label, e.g. "Discard 3 files". */
  confirmLabel: string;
  /** Short question shown while confirming, e.g. "Your files and settings will be cleared." */
  question: string;
  onConfirm: () => void;
  /** When there is nothing to lose, act immediately. */
  skipConfirm?: boolean;
  size?: "sm" | "md";
}) {
  const [asking, setAsking] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const restRef = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);

  useEffect(() => {
    if (asking) confirmRef.current?.focus();
    else if (wasAsking.current) restRef.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  if (!asking) {
    return (
      <Button
        ref={restRef}
        variant="quiet"
        size={size}
        onClick={() => (skipConfirm ? onConfirm() : setAsking(true))}
      >
        {label}
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label={question}
      className="flex flex-wrap items-center gap-2 rounded-md border border-stamp/40 bg-stamp-tint p-2"
      onKeyDown={(e) => e.key === "Escape" && setAsking(false)}
    >
      <span className="px-1 text-sm text-ink-2">{question}</span>
      <Button
        ref={confirmRef}
        variant="danger"
        size="sm"
        className="bg-stamp text-white"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button variant="quiet" size="sm" onClick={() => setAsking(false)}>
        Keep
      </Button>
    </div>
  );
}
