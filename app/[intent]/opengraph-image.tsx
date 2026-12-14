import { renderSocialCard, OG_SIZE } from "@/lib/og-image";
import { allIntents, getIntent } from "@/lib/intents";
import { siteName } from "@/lib/seo";

export const alt = `${siteName}: free tool that runs on your device`;
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return allIntents.map((intent) => ({ intent: intent.slug }));
}

export default async function IntentOpengraphImage({ params }: { params: Promise<{ intent: string }> }) {
  const { intent: slug } = await params;
  const intent = getIntent(slug);
  return renderSocialCard({
    heading: intent?.h1 ?? "Image & PDF tools that never upload your files",
    eyebrow: intent ? (intent.drawer === "image" ? "IMAGE TOOLS" : "PDF TOOLS") : undefined,
    drawer: intent?.drawer,
  });
}
