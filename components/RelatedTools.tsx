import React from "react";
import ToolsGrid from "@/components/ToolsGrid";
import { getRelatedTools } from "@/lib/tools-config";

/** Index cards for the tools people often need next, filed beside this one. */
export default function RelatedTools({ href }: { href: string }) {
  const tools = getRelatedTools(href, 3);
  if (!tools.length) return null;
  return (
    <section aria-labelledby="related-heading">
      <h2 id="related-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl">
        Often needed next
      </h2>
      <ToolsGrid tools={tools} className="mt-5 lg:grid-cols-3" />
    </section>
  );
}
