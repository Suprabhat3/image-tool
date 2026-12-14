import { useId } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  allIntents,
  getIntent,
  intentsByDrawer,
  intentsForTool,
  type Intent,
  type IntentDrawer,
} from "@/lib/intents";

interface IntentLinksProps {
  /** Only intents in this drawer. */
  drawer?: IntentDrawer;
  /** Only intents that embed this tool (registry href, e.g. "/image-editor"). */
  tool?: string;
  /** Explicit slugs, in order. Takes precedence over drawer and tool. */
  slugs?: string[];
  /** Slugs to leave out (e.g. the current page). */
  exclude?: string[];
  title?: string;
  /** Maximum links to show. */
  limit?: number;
  className?: string;
}

function pick({ drawer, tool, slugs }: Pick<IntentLinksProps, "drawer" | "tool" | "slugs">): Intent[] {
  if (slugs?.length) return slugs.map((s) => getIntent(s)).filter((i): i is Intent => Boolean(i));
  let list = allIntents;
  if (drawer) list = intentsByDrawer(drawer);
  if (tool) list = list.filter((i) => intentsForTool(tool).includes(i));
  return list;
}

/**
 * "Popular uses" block: a ruled index card of intent landing pages.
 * Server component; place it on hubs, tool pages and the homepage.
 */
export default function IntentLinks({
  drawer,
  tool,
  slugs,
  exclude = [],
  title = "Popular uses",
  limit,
  className,
}: IntentLinksProps) {
  const headingId = useId();
  const intents = pick({ drawer, tool, slugs })
    .filter((i) => !exclude.includes(i.slug))
    .slice(0, limit);
  if (intents.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className={cn("w-full", className)}>
      <h2 id={headingId} className="text-2xl font-extrabold text-ink sm:text-3xl [font-stretch:110%]">
        {title}
      </h2>
      <ul className="mt-5 grid grid-cols-1 overflow-hidden rounded-lg border border-rule bg-card sm:grid-cols-2">
        {intents.map((intent) => (
          <li key={intent.slug} className="-mb-px border-b border-rule sm:odd:border-r">
            <Link
              href={`/${intent.slug}`}
              className="group flex min-h-12 items-center gap-3 px-4 py-3 text-ink transition-colors hover:bg-paper focus-visible:bg-paper"
            >
              <span
                aria-hidden
                className={cn("size-2.5 shrink-0 rounded-[2px]", intent.drawer === "image" ? "bg-image" : "bg-pdf")}
              />
              <span className="min-w-0 flex-1 font-semibold">{intent.label}</span>
              <ArrowRight
                aria-hidden
                className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
