import { SetDetailBrowser } from "@/components/sets/set-detail-browser";
import { readInventoryRows } from "@/lib/google-sheets";
import { getCardsBySet, getSets } from "@/lib/pokemon-tcg";
import type { CardInventoryItem, ExternalPokemonCard, PokemonSet } from "@/types/cards";

type SetDetailPageProps = {
  params: Promise<{
    setId: string;
  }>;
};

export const dynamic = "force-dynamic";

export default async function SetDetailPage({ params }: SetDetailPageProps) {
  const { setId: encodedSetId } = await params;
  const setId = decodeURIComponent(encodedSetId);
  const [inventoryResult, cardsResult, setInfoResult] = await Promise.all([
    readInventorySafely(),
    readSetCardsSafely(setId),
    readSetInfoSafely(setId)
  ]);

  return (
    <SetDetailBrowser
      cards={cardsResult.cards}
      inventoryError={inventoryResult.error}
      inventoryItems={inventoryResult.items}
      setId={setId}
      setInfo={setInfoResult.setInfo}
      setLoadError={cardsResult.error || setInfoResult.error}
    />
  );
}

async function readInventorySafely(): Promise<{
  error: string;
  items: CardInventoryItem[];
}> {
  try {
    return {
      error: "",
      items: await readInventoryRows()
    };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "The collection could not be loaded from Google Sheets.",
      items: []
    };
  }
}

async function readSetCardsSafely(setId: string): Promise<{
  cards: ExternalPokemonCard[];
  error: string;
}> {
  try {
    return {
      cards: await getCardsBySet(setId),
      error: ""
    };
  } catch (error) {
    return {
      cards: [],
      error: error instanceof Error ? error.message : "The external card list could not be loaded."
    };
  }
}

async function readSetInfoSafely(setId: string): Promise<{
  error: string;
  setInfo?: PokemonSet;
}> {
  try {
    const sets = await getSets({
      pageSize: 12,
      query: setId
    });
    const setInfo =
      sets.find((set) => normalize(set.id) === normalize(setId)) ??
      sets.find((set) => normalize(set.name) === normalize(setId));

    return {
      error: "",
      setInfo
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "The external set details could not be loaded."
    };
  }
}

function normalize(value: string) {
  return value.trim().toLowerCase();
}
