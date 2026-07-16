import ToolPageLayout from "@/components/ToolPageLayout";
import PdfToWordTool from "@/components/tools/PdfToWordTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-to-word");

export default function PdfToWordPage() {
  return (
    <ToolPageLayout href="/pdf-to-word">
      <PdfToWordTool />
    </ToolPageLayout>
  );
}
