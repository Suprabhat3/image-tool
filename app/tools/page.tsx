import IntentLinks from "@/components/IntentLinks";
import DrawerHub from "@/components/site/DrawerHub";
import { buildCategoryMetadata } from "@/lib/seo";

export const metadata = buildCategoryMetadata("/tools");

export default function ToolsPage() {
  return (
    <DrawerHub hub="all">
      <IntentLinks title="Popular jobs" limit={12} slugs={["compress-image-to-100kb","heic-to-jpg","jpg-to-pdf","resize-photo-for-passport","compress-image-to-50kb","png-to-jpg","compress-pdf-to-1mb","delete-pages-from-pdf","split-pdf-into-pages","reduce-photo-size-for-online-form","jpg-to-png","compress-image-to-200kb"]} />
    </DrawerHub>
  );
}
