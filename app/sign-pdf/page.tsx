import ToolPageLayout from "@/components/ToolPageLayout";
import SignPdfTool from "@/components/tools/SignPdfTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/sign-pdf");

export default function SignPdfPage() {
  return (
    <ToolPageLayout href="/sign-pdf">
      <SignPdfTool />
    </ToolPageLayout>
  );
}
