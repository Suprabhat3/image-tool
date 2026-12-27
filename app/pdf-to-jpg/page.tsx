import ToolPageLayout from "@/components/ToolPageLayout";
import PdfToImagesTool from "@/components/tools/PdfToImagesTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-to-jpg");

export default function PdfToJpgPage() {
  return (
    <ToolPageLayout href="/pdf-to-jpg">
      <PdfToImagesTool />
    </ToolPageLayout>
  );
}
