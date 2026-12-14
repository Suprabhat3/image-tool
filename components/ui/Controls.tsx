"use client";

import React, { useId } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ */
/* Field label + help text                                             */
/* ------------------------------------------------------------------ */

export function FieldLabel({
  htmlFor,
  children,
  aside,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-sm font-bold text-ink">
        {children}
      </label>
      {aside && <span className="text-sm text-ink-3">{aside}</span>}
    </div>
  );
}

export function Help({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1.5 text-sm leading-snug text-ink-3">
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Number + slider: exact typed values AND a quick drag                */
/* ------------------------------------------------------------------ */

export function NumberSlider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  help,
  presets,
  formatPreset,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  help?: React.ReactNode;
  /** Quick-pick chips, e.g. [100, 200, 500] KB for common upload limits. */
  presets?: number[];
  formatPreset?: (v: number) => string;
}) {
  const id = useId();
  const helpId = useId();
  const clamp = (v: number) => Math.min(max, Math.max(min, v));

  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label={`${label} slider`}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 cursor-pointer"
        />
        <div className="flex h-11 shrink-0 items-center rounded-md border border-rule-strong bg-white focus-within:border-ink focus-within:ring-2 focus-within:ring-pdf/30">
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            value={value}
            aria-describedby={help ? helpId : undefined}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) onChange(n);
            }}
            onBlur={(e) => onChange(clamp(Number(e.target.value) || min))}
            className="h-full w-20 bg-transparent px-2 text-right font-type font-bold text-ink tabular outline-none"
          />
          {unit && <span className="pr-3 pl-0.5 text-sm text-ink-3">{unit}</span>}
        </div>
      </div>
      {presets && presets.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`${label} presets`}>
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={value === p}
              onClick={() => onChange(p)}
              className={cn(
                "target rounded-md border px-3 text-sm font-semibold tabular transition-colors",
                value === p ? "border-ink bg-ink text-white" : "border-rule-strong bg-card text-ink-2 hover:border-ink",
              )}
            >
              {formatPreset ? formatPreset(p) : `${p}${unit ? ` ${unit}` : ""}`}
            </button>
          ))}
        </div>
      )}
      {help && <Help id={helpId}>{help}</Help>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented choice: real radio inputs styled as index tabs            */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  help,
  columns,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; description?: string }[];
  help?: React.ReactNode;
  columns?: 2 | 3 | 4;
}) {
  const name = useId();
  const cols = columns ?? Math.min(options.length, 4);
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-ink">{label}</legend>
      <div
        className={cn(
          "grid gap-2",
          options.some((o) => o.description)
            ? { 2: "grid-cols-1 sm:grid-cols-2", 3: "grid-cols-1 sm:grid-cols-3", 4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" }[cols as 2 | 3 | 4]
            : { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4" }[cols as 2 | 3 | 4],
        )}
      >
        {options.map((opt) => (
          <label
            key={opt.value}
            className={cn(
              "target relative flex cursor-pointer flex-col justify-center rounded-md border px-3 py-2 text-sm transition-colors",
              "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pdf",
              value === opt.value
                ? "border-ink bg-ink text-white"
                : "border-rule-strong bg-card text-ink hover:border-ink",
            )}
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
              className="sr-only"
            />
            <span className="font-semibold leading-tight">{opt.label}</span>
            {opt.description && (
              <span className={cn("mt-0.5 text-xs leading-snug", value === opt.value ? "text-white/80" : "text-ink-3")}>
                {opt.description}
              </span>
            )}
          </label>
        ))}
      </div>
      {help && <Help>{help}</Help>}
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* Select                                                              */
/* ------------------------------------------------------------------ */

export function Select({
  label,
  value,
  onChange,
  options,
  help,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  help?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="target h-11 w-full rounded-md border border-rule-strong bg-white px-3 font-semibold text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-pdf/30"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {help && <Help>{help}</Help>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Text input                                                          */
/* ------------------------------------------------------------------ */

export function TextField({
  label,
  help,
  error,
  className,
  ...props
}: {
  label: string;
  help?: React.ReactNode;
  error?: string | null;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const helpId = useId();
  const errId = useId();
  return (
    <div className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        aria-invalid={!!error || undefined}
        aria-describedby={[help ? helpId : "", error ? errId : ""].join(" ").trim() || undefined}
        className={cn(
          "target h-11 w-full rounded-md border bg-white px-3 text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2",
          error ? "border-stamp focus:ring-stamp/30" : "border-rule-strong focus:border-ink focus:ring-pdf/30",
        )}
        {...props}
      />
      {help && <Help id={helpId}>{help}</Help>}
      {error && (
        <p id={errId} role="alert" className="mt-1.5 text-sm font-medium text-stamp">
          {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Disclosure for advanced options (power users, one step away)        */
/* ------------------------------------------------------------------ */

export function Advanced({
  children,
  label = "More options",
  defaultOpen = false,
}: {
  children: React.ReactNode;
  label?: string;
  /** Open on first render (e.g. when a preset set a custom value inside). */
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen || undefined} className="group rounded-md border border-rule">
      <summary className="target flex cursor-pointer list-none items-center justify-between px-4 text-sm font-bold text-ink [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronRight aria-hidden className="size-4 text-ink-3 transition-transform group-open:rotate-90" />
      </summary>
      <div className="space-y-5 border-t border-rule px-4 py-4">{children}</div>
    </details>
  );
}
