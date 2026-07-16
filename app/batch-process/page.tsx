import ToolPageLayout from "@/components/ToolPageLayout";
import BatchProcessorTool from "@/components/tools/BatchProcessorTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/batch-process");

export default function BatchProcessPage() {
  return (
    <ToolPageLayout href="/batch-process">
      <BatchProcessorTool />
    </ToolPageLayout>
  );
}
