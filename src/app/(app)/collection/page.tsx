import { CollectionBrowser } from "@/components/collection/collection-browser";
import { readInventoryRows } from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export default async function CollectionPage() {
  try {
    const items = await readInventoryRows();

    return <CollectionBrowser initialItems={items} />;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The collection could not be loaded from Google Sheets.";

    return <CollectionBrowser errorMessage={message} initialItems={[]} />;
  }
}
