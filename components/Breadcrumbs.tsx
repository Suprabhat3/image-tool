import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  name: string;
  href: string;
}

/** Where this page sits in the cabinet: Home › Drawer › Tool. */
export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (!items.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="text-sm">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-ink-3">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.href} className="flex items-center gap-1">
              {last ? (
                <span aria-current="page" className="font-semibold text-ink">
                  {item.name}
                </span>
              ) : (
                <>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-8 items-center rounded-sm underline decoration-rule-strong underline-offset-4 hover:text-ink hover:decoration-ink"
                  >
                    {item.name}
                  </Link>
                  <ChevronRight aria-hidden className="size-3.5 shrink-0 text-rule-strong" />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
