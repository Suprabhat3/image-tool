import { renderSocialCard, OG_SIZE } from "@/lib/og-image";
import { siteName } from "@/lib/seo";

export const alt = `${siteName}: image and PDF tools that never upload your files`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderSocialCard({ heading: "Image & PDF tools that never upload your files" });
}
