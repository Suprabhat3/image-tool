import ToolPageLayout from "@/components/ToolPageLayout";
import PdfPageNumbersTool from "@/components/tools/PdfPageNumbersTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-page-numbers");

export default function PdfPageNumbersPage() {
  return (
    <ToolPageLayout href="/pdf-page-numbers">
      <PdfPageNumbersTool />
    </ToolPageLayout>
  );
}
