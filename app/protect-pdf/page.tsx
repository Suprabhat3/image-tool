import ToolPageLayout from "@/components/ToolPageLayout";
import ProtectPdfTool from "@/components/tools/ProtectPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/protect-pdf");

export default function ProtectPdfPage() {
  return (
    <ToolPageLayout href="/protect-pdf">
      <ProtectPdfTool />
    </ToolPageLayout>
  );
}
