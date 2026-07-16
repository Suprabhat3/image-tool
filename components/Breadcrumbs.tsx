import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { BreadcrumbItem } from "@/lib/seo";

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="w-full">
      <ol className="flex flex-wrap items-center justify-center gap-1 text-xs sm:text-sm text-secondary-foreground/80">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={item.href} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-50" />}
              {isLast ? (
                <span aria-current="page" className="font-semibold text-foreground">
                  {item.name}
                </span>
              ) : (
                <Link href={item.href} className="hover:text-primary transition-colors font-medium">
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
