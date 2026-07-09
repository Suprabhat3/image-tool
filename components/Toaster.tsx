"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastType = "error" | "success" | "info";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

type Listener = (toast: ToastItem) => void;

let nextId = 1;
const listeners = new Set<Listener>();

/** Show a toast from anywhere (no context needed). */
export function toast(message: string, type: ToastType = "error") {
  const item = { id: nextId++, message, type };
  listeners.forEach((l) => l(item));
}

const STYLES: Record<ToastType, { border: string; icon: React.ReactNode }> = {
  error: {
    border: "border-red-300",
    icon: <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />,
  },
  success: {
    border: "border-emerald-300",
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
  },
  info: {
    border: "border-sky-300",
    icon: <Info className="w-5 h-5 text-sky-500 shrink-0" />,
  },
};

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const listener: Listener = (item) => {
      setToasts((prev) => [...prev, item]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, 6000);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-md"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start gap-3 p-4 rounded-2xl bg-white/95 backdrop-blur-xl border shadow-xl animate-fade-in-up ${STYLES[t.type].border}`}
        >
          {STYLES[t.type].icon}
          <p className="text-sm font-medium text-foreground flex-1">{t.message}</p>
          <button
            onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            aria-label="Dismiss notification"
            className="p-0.5 rounded hover:bg-black/5 text-secondary-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
