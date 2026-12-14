import IntentLinks from "@/components/IntentLinks";
import DrawerHub from "@/components/site/DrawerHub";
import { buildCategoryMetadata } from "@/lib/seo";

export const metadata = buildCategoryMetadata("/pdf-tools");

export default function PdfToolsPage() {
  return (
    <DrawerHub hub="pdf">
      <IntentLinks drawer="pdf" title="Popular PDF jobs" />
    </DrawerHub>
  );
}
