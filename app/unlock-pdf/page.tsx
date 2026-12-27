import ToolPageLayout from "@/components/ToolPageLayout";
import UnlockPdfTool from "@/components/tools/UnlockPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/unlock-pdf");

export default function UnlockPdfPage() {
  return (
    <ToolPageLayout href="/unlock-pdf">
      <UnlockPdfTool />
    </ToolPageLayout>
  );
}
