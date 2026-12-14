"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type ToastType = "error" | "success" | "info";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

type Listener = (toast: ToastItem) => void;

let nextId = 1;
const listeners = new Set<Listener>();

/**
 * Show a toast from anywhere.
 * Errors stay until dismissed (people look away; a vanished error is a lost
 * reason). Success and info auto-dismiss, pausing while hovered or focused.
 * Prefer an InlineAlert inside the tool for anything the user must act on;
 * toasts are a second channel, never the only one.
 */
export function toast(message: string, type: ToastType = "error", action?: ToastAction) {
  const item = { id: nextId++, message, type, action };
  listeners.forEach((l) => l(item));
}

const ICON = {
  error: <AlertTriangle aria-hidden className="size-5 shrink-0 text-stamp" />,
  success: <CheckCircle2 aria-hidden className="size-5 shrink-0 text-image" />,
  info: <Info aria-hidden className="size-5 shrink-0 text-manila-ink" />,
};

function ToastRow({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (item.type === "error" || paused) return;
    const t = setTimeout(onDismiss, item.action ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [item, paused, onDismiss]);

  return (
    <li
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-md border bg-card px-4 py-3 shadow-lift animate-folder",
        item.type === "error" ? "border-stamp/50" : "border-rule-strong",
      )}
    >
      {ICON[item.type]}
      <p className="flex-1 text-sm font-medium leading-snug text-ink">{item.message}</p>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action!.onClick();
            onDismiss();
          }}
          className="target -my-1 rounded-md px-2 text-sm font-bold text-pdf underline underline-offset-2 hover:text-ink"
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="target -my-1.5 -mr-2 grid place-items-center rounded-md text-ink-3 hover:bg-ink/5 hover:text-ink"
      >
        <X aria-hidden className="size-4" />
      </button>
    </li>
  );
}

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const regionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const listener: Listener = (item) => {
      setToasts((prev) => [...prev.slice(-3), item]);
      setAnnouncement(item.message + (item.action ? ". Action available." : ""));
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const dismiss = (id: number) => {
    const region = regionRef.current;
    const hadFocus = region?.contains(document.activeElement);
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (hadFocus) {
      requestAnimationFrame(() => {
        const next = region?.querySelector<HTMLButtonElement>("button");
        if (next) next.focus();
        else document.getElementById("main")?.focus();
      });
    }
  };

  return (
    <>
      {/* Present from page load so announcements are reliable. */}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <div
        ref={regionRef}
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[150] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {toasts.length > 0 && (
          <ol className="flex w-full max-w-md flex-col gap-2">
            {toasts.map((t) => (
              <ToastRow key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
