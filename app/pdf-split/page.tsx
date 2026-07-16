import ToolPageLayout from "@/components/ToolPageLayout";
import PdfSplitTool from "@/components/tools/PdfSplitTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-split");

export default function PdfSplitPage() {
  return (
    <ToolPageLayout href="/pdf-split">
      <PdfSplitTool />
    </ToolPageLayout>
  );
}
