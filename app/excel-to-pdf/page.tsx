import ToolPageLayout from "@/components/ToolPageLayout";
import OfficeToPdfTool from "@/components/tools/OfficeToPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/excel-to-pdf");

export default function ExcelToPdfPage() {
  return (
    <ToolPageLayout href="/excel-to-pdf">
      <OfficeToPdfTool type="excel" />
    </ToolPageLayout>
  );
}
