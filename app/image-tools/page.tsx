import IntentLinks from "@/components/IntentLinks";
import DrawerHub from "@/components/site/DrawerHub";
import { buildCategoryMetadata } from "@/lib/seo";

export const metadata = buildCategoryMetadata("/image-tools");

export default function ImageToolsPage() {
  return (
    <DrawerHub hub="image">
      <IntentLinks drawer="image" title="Popular image jobs" />
    </DrawerHub>
  );
}
