import ToolPageLayout from "@/components/ToolPageLayout";
import HtmlMarkdownToPdfTool from "@/components/tools/HtmlMarkdownToPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/html-to-pdf");

export default function HtmlToPdfPage() {
  return (
    <ToolPageLayout href="/html-to-pdf">
      <HtmlMarkdownToPdfTool mode="html" />
    </ToolPageLayout>
  );
}
