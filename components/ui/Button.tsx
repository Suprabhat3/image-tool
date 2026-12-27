import React from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "quiet" | "danger" | "image" | "pdf";
type Size = "sm" | "md" | "lg";

const base =
  "target inline-flex items-center justify-center gap-2 rounded-md text-center font-semibold select-none sm:whitespace-nowrap " +
  "transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out " +
  "active:translate-y-px disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45";

const variants: Record<Variant, string> = {
  // Label-maker black: the one primary action on any screen.
  primary: "bg-ink text-white shadow-[0_1px_0_rgb(0_0_0/0.4)] hover:bg-ink-2",
  secondary: "bg-card text-ink border border-rule-strong hover:border-ink hover:bg-white",
  quiet: "text-ink-2 hover:text-ink hover:bg-ink/5",
  // Stamp red, outline until hovered or focused, for anything destructive.
  danger: "text-stamp border border-stamp/50 bg-transparent hover:bg-stamp hover:text-white focus-visible:bg-stamp focus-visible:text-white",
  image: "bg-image text-white hover:bg-[#245739]",
  pdf: "bg-pdf text-white hover:bg-[#1c4177]",
};

const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3 py-1 text-sm pointer-coarse:min-h-11",
  md: "min-h-11 px-4 py-2 text-[0.95rem] leading-snug sm:px-5",
  lg: "min-h-14 px-4 py-2 text-lg leading-snug sm:px-7",
};

interface CommonProps {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: CommonProps & React.ButtonHTMLAttributes<HTMLButtonElement> & { ref?: React.Ref<HTMLButtonElement> }) {
  return <button type={type} className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  href,
  ...props
}: CommonProps & { href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const cls = cn(base, variants[variant], sizes[size], className);
  if (href.startsWith("blob:") || href.startsWith("data:") || props.download !== undefined) {
    return <a href={href} className={cls} {...props} />;
  }
  return <Link href={href} className={cls} {...props} />;
}
