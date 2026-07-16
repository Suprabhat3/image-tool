import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getRelatedTools, type ToolCard } from "@/lib/tools-config";

function RelatedToolCard({ tool }: { tool: ToolCard }) {
  return (
    <Link
      href={tool.href}
      className="group flex items-start gap-4 p-5 bg-white/50 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm hover:shadow-lg hover:bg-white/70 hover:-translate-y-0.5 transition-all"
    >
      <div className={`w-11 h-11 ${tool.bg} rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
        <tool.icon className={`w-5 h-5 ${tool.color}`} />
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-foreground text-sm sm:text-base mb-0.5">{tool.title}</h3>
        <p className="text-xs sm:text-sm text-secondary-foreground leading-snug">{tool.description}</p>
      </div>
    </Link>
  );
}

export default function RelatedTools({ href }: { href: string }) {
  const related = getRelatedTools(href, 3);
  if (related.length === 0) return null;

  return (
    <section className="w-full max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-lg sm:text-xl font-bold text-foreground">Related tools</h2>
        <Link href="/tools" className="text-sm font-semibold text-primary hover:underline flex items-center gap-1">
          Browse all <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {related.map((tool) => (
          <RelatedToolCard key={tool.href} tool={tool} />
        ))}
      </div>
    </section>
  );
}
