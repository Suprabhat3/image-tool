"use client";

import React, { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { FieldLabel, Help } from "@/components/ui/Controls";
import { cn } from "@/lib/cn";

/** A password input that can be shown while typing. */
export default function PasswordField({
  label,
  help,
  error,
  onValue,
  ...props
}: {
  label: string;
  help?: React.ReactNode;
  error?: string | null;
  value: string;
  onValue: (value: string) => void;
  autoComplete: "new-password" | "off";
  ref?: React.Ref<HTMLInputElement>;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "autoComplete">) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div
        className={cn(
          "flex h-12 w-full items-center rounded-md border bg-white focus-within:ring-2",
          error
            ? "border-stamp focus-within:ring-stamp/30"
            : "border-rule-strong focus-within:border-ink focus-within:ring-pdf/30",
        )}
      >
        <input
          {...props}
          id={id}
          type={shown ? "text" : "password"}
          onChange={(e) => onValue(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          aria-invalid={!!error || undefined}
          aria-describedby={[help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined}
          className="h-full min-w-0 flex-1 rounded-md bg-transparent px-3 text-base text-ink outline-none"
        />
        <button
          type="button"
          aria-pressed={shown}
          aria-controls={id}
          onClick={() => setShown((s) => !s)}
          className="target flex h-full shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-ink-2 hover:text-ink"
        >
          <Icon aria-hidden className="size-4" />
          Show<span className="sr-only"> password</span>
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-stamp">
          {error}
        </p>
      )}
      {help && <Help id={`${id}-help`}>{help}</Help>}
    </div>
  );
}
