import ToolPageLayout from "@/components/ToolPageLayout";
import ScanToPdfTool from "@/components/tools/ScanToPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/scan-to-pdf");

export default function ScanToPdfPage() {
  return (
    <ToolPageLayout href="/scan-to-pdf">
      <ScanToPdfTool />
    </ToolPageLayout>
  );
}
