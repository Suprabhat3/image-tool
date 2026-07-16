import ToolPageLayout from "@/components/ToolPageLayout";
import CompareTool from "@/components/tools/CompareTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/compare");

export default function ComparePage() {
  return (
    <ToolPageLayout href="/compare">
      <CompareTool />
    </ToolPageLayout>
  );
}
