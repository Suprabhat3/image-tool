import ToolPageLayout from "@/components/ToolPageLayout";
import OfficeToPdfTool from "@/components/tools/OfficeToPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/ppt-to-pdf");

export default function PptToPdfPage() {
  return (
    <ToolPageLayout href="/ppt-to-pdf">
      <OfficeToPdfTool type="pptx" />
    </ToolPageLayout>
  );
}
