import ToolPageLayout from "@/components/ToolPageLayout";
import DocsToPdfConverter from "@/components/DocsToPdfConverter";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/docs-to-pdf");

export default function DocsToPdfPage() {
  return (
    <ToolPageLayout href="/docs-to-pdf">
      <DocsToPdfConverter />
    </ToolPageLayout>
  );
}
