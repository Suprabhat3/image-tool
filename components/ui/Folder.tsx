import React from "react";
import { cn } from "@/lib/cn";

export type Drawer = "image" | "pdf" | "neutral";

const tabTone: Record<Drawer, string> = {
  image: "bg-image text-white",
  pdf: "bg-pdf text-white",
  neutral: "bg-manila-deep text-manila-ink",
};

/**
 * A manila folder: the primary container of the Stamp & Folder world.
 * The index tab names what is inside and carries the drawer colour.
 * Use one folder per task surface; never nest folders.
 */
export function Folder({
  tab,
  drawer = "neutral",
  tabAside,
  className,
  bodyClassName,
  children,
  as: Tag = "section",
  ...rest
}: {
  tab?: React.ReactNode;
  drawer?: Drawer;
  /** Optional content on the right edge of the tab row (e.g. a file count). */
  tabAside?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
  as?: "section" | "div" | "article";
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={cn("relative", className)} {...rest}>
      {tab && (
        <div className="flex items-end justify-between gap-3 pl-4 sm:pl-6">
          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-t-[10px] px-4 pt-2 pb-1.5 font-type text-sm font-bold tracking-wide uppercase",
              tabTone[drawer],
            )}
          >
            {tab}
          </div>
          {tabAside && <div className="pb-1.5 pr-1 text-sm text-ink-3">{tabAside}</div>}
        </div>
      )}
      <div
        className={cn(
          "rounded-lg border border-manila-deep/70 bg-manila p-1.5 shadow-paper sm:p-3",
          tab && "rounded-tl-none",
        )}
      >
        <div className={cn("rounded-md bg-card p-3.5 sm:p-6", bodyClassName)}>{children}</div>
      </div>
    </Tag>
  );
}

/** Small index-tab label used inline (drawer markers, tool categories). */
export function TabLabel({ drawer, children, className }: { drawer: Drawer; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 font-type text-xs font-bold uppercase tracking-wide",
        tabTone[drawer],
        className,
      )}
    >
      {children}
    </span>
  );
}
