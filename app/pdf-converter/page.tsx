import ToolPageLayout from "@/components/ToolPageLayout";
import PdfConverter from "@/components/PdfConverter";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-converter");

export default function PdfConverterPage() {
  return (
    <ToolPageLayout href="/pdf-converter">
      <PdfConverter />
    </ToolPageLayout>
  );
}
