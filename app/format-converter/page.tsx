import ToolPageLayout from "@/components/ToolPageLayout";
import FormatConverterTool from "@/components/tools/FormatConverterTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/format-converter");

export default function FormatConverterPage() {
  return (
    <ToolPageLayout href="/format-converter">
      <FormatConverterTool />
    </ToolPageLayout>
  );
}
