import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ToolPageLayout from "@/components/ToolPageLayout";
import IntentTool from "@/components/IntentTool";
import IntentLinks from "@/components/IntentLinks";
import { allIntents, getIntent, type Intent } from "@/lib/intents";
import {
  buildIntentMetadata,
  intentApplicationLd,
  faqPageLd,
  breadcrumbLd,
  howToLd,
  intentBreadcrumbs,
} from "@/lib/seo";

/** Only the registered intents exist; any other slug is a 404, and static routes always win. */
export const dynamicParams = false;

export function generateStaticParams() {
  return allIntents.map((intent) => ({ intent: intent.slug }));
}

type Props = { params: Promise<{ intent: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { intent: slug } = await params;
  const intent = getIntent(slug);
  if (!intent) return {};
  return buildIntentMetadata(intent);
}

function slugId(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function IntentSections({ intent }: { intent: Intent }) {
  return (
    <>
      {intent.sections.map((section) => {
        const id = `s-${slugId(section.heading)}`;
        return (
          <section key={section.heading} aria-labelledby={id}>
            <h2 id={id} className="text-2xl font-extrabold text-ink sm:text-3xl [font-stretch:110%]">
              {section.heading}
            </h2>
            {section.body.map((p) => (
              <p key={p} className="mt-4 max-w-[68ch] text-ink-2">
                {p}
              </p>
            ))}
            {section.points?.length ? (
              <ul className="mt-5 max-w-[68ch] divide-y divide-rule border-y border-rule">
                {section.points.map((point) => (
                  <li key={point} className="flex items-baseline gap-3 py-3 text-ink-2">
                    <span aria-hidden className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-ink-3" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </>
  );
}

export default async function IntentPage({ params }: Props) {
  const { intent: slug } = await params;
  const intent = getIntent(slug);
  if (!intent) notFound();

  const crumbs = intentBreadcrumbs(intent);
  const path = `/${intent.slug}`;

  return (
    <ToolPageLayout
      href={intent.tool.href}
      heading={intent.h1}
      lede={intent.lede}
      howTo={intent.howTo}
      faqs={intent.faqs}
      breadcrumbs={crumbs}
      jsonLd={[
        intentApplicationLd(intent),
        faqPageLd(intent.faqs),
        breadcrumbLd(crumbs),
        howToLd(intent.h1, intent.howTo, path),
      ]}
      extra={
        <>
          <IntentSections intent={intent} />
          <IntentLinks slugs={intent.related} title="Related tasks" />
        </>
      }
    >
      <IntentTool tool={intent.tool} />
    </ToolPageLayout>
  );
}
