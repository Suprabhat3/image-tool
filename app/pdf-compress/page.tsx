import ToolPageLayout from "@/components/ToolPageLayout";
import PdfCompressor from "@/components/PdfCompressor";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/pdf-compress");

export default function PdfCompressPage() {
  return (
    <ToolPageLayout href="/pdf-compress" maxWidth="2xl">
      <PdfCompressor />
    </ToolPageLayout>
  );
}
