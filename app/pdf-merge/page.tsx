import ToolPageLayout from "@/components/ToolPageLayout";
import PdfMerger from "@/components/PdfMerger";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-merge");

export default function PdfMergePage() {
  return (
    <ToolPageLayout href="/pdf-merge">
      <PdfMerger />
    </ToolPageLayout>
  );
}
