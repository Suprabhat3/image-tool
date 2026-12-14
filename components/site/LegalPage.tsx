import React from "react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { breadcrumbLd } from "@/lib/seo";

export const LEGAL_LINK = "font-semibold text-ink underline underline-offset-4";
export const LEGAL_LIST = "flex list-disc flex-col gap-2 pl-5 marker:text-rule-strong";

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

/**
 * Shared layout for the Privacy Policy and Terms: a plain-language summary
 * card, a numbered table of contents, then numbered sections a visitor can
 * link to directly (/privacy#camera).
 */
export default function LegalPage({
  breadcrumbs,
  title,
  intro,
  updated,
  summaryTitle = "In short",
  summary,
  sections,
  footer,
}: {
  breadcrumbs: { name: string; href: string }[];
  title: string;
  intro: React.ReactNode;
  updated: string;
  summaryTitle?: string;
  summary: { label: string; value: string }[];
  sections: LegalSection[];
  footer?: React.ReactNode;
}) {
  return (
    <>
      <JsonLd data={breadcrumbLd(breadcrumbs)} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-20 sm:px-6 sm:pt-6 sm:pb-28">
          <Breadcrumbs items={breadcrumbs} />

          <header className="mt-6 max-w-3xl">
            <h1 className="text-4xl leading-[1.04] font-black text-ink font-stretch-115% sm:text-6xl">{title}</h1>
            <div className="mt-4 max-w-[60ch] text-base text-ink-2 sm:text-lg">{intro}</div>
            <p className="mt-3 font-type text-sm text-ink-3">Last updated {updated}</p>
          </header>

          <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12">
            <aside className="flex flex-col gap-6 lg:col-span-4">
              <div className="flex flex-col gap-6 lg:sticky lg:top-20">
                <div aria-labelledby="summary-heading" className="rounded-lg border border-rule bg-card p-5 shadow-paper">
                  <h2 id="summary-heading" className="text-lg font-extrabold text-ink font-stretch-110%">
                    {summaryTitle}
                  </h2>
                  <dl className="mt-3 divide-y divide-rule border-y border-rule">
                    {summary.map((row) => (
                      <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
                        <dt className="text-sm text-ink-2">{row.label}</dt>
                        <dd className="text-right font-type text-sm font-bold uppercase text-ink">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <nav aria-labelledby="toc-heading" className="hidden lg:block">
                  <h2 id="toc-heading" className="font-type text-xs font-bold uppercase tracking-wide text-ink-3">
                    Contents
                  </h2>
                  <ol className="mt-2 flex flex-col gap-1 text-sm">
                    {sections.map((s, i) => (
                      <li key={s.id}>
                        <a href={`#${s.id}`} className="text-ink-2 hover:text-ink hover:underline">
                          <span className="font-type text-ink-3 tabular">{String(i + 1).padStart(2, "0")}</span>{" "}
                          {s.title}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              </div>
            </aside>

            <div className="flex flex-col gap-12 lg:col-span-8">
              {sections.map((s, i) => (
                <section key={s.id} id={s.id} aria-labelledby={`${s.id}-heading`} className="scroll-mt-24">
                  <h2 id={`${s.id}-heading`} className="text-2xl font-extrabold text-ink font-stretch-110% sm:text-3xl">
                    <span className="mr-2 font-type text-lg text-ink-3 tabular">{String(i + 1).padStart(2, "0")}</span>
                    {s.title}
                  </h2>
                  <div className="mt-3 flex max-w-[68ch] flex-col gap-4 text-ink-2">{s.body}</div>
                </section>
              ))}
              {footer}
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
