import ToolPageLayout from "@/components/ToolPageLayout";
import HtmlMarkdownToPdfTool from "@/components/tools/HtmlMarkdownToPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/markdown-to-pdf");

export default function MarkdownToPdfPage() {
  return (
    <ToolPageLayout href="/markdown-to-pdf">
      <HtmlMarkdownToPdfTool mode="markdown" />
    </ToolPageLayout>
  );
}
