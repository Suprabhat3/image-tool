import ToolPageLayout from "@/components/ToolPageLayout";
import ImageEditorTool from "@/components/tools/ImageEditorTool";
import { buildToolMetadata } from "@/lib/seo";

export const metadata = buildToolMetadata("/image-editor");

export default function ImageEditorPage() {
  return (
    <ToolPageLayout href="/image-editor">
      <ImageEditorTool />
    </ToolPageLayout>
  );
}
