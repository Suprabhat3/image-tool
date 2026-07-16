import ToolPageLayout from "@/components/ToolPageLayout";
import PdfRotateTool from "@/components/tools/PdfRotateTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-rotate");

export default function PdfRotatePage() {
  return (
    <ToolPageLayout href="/pdf-rotate">
      <PdfRotateTool />
    </ToolPageLayout>
  );
}
