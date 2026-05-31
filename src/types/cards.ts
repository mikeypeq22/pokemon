export const cardVariants = ["normal", "holo", "reverse holo", "promo", "other"] as const;

export type CardVariant = (typeof cardVariants)[number] | string;

export type CardVariantSource =
  | "fallback"
  | "manual"
  | "pokemon-tcg-prices"
  | "pokemon-tcg-rarity";

export type CardVariantConfidence = "high" | "medium" | "low";

export type CardVariantDetail = {
  value: CardVariant;
  label: string;
  source: CardVariantSource;
  confidence: CardVariantConfidence;
  rawName?: string;
  note?: string;
};

export const cardConditions = [
  "mint",
  "near mint",
  "lightly played",
  "moderately played",
  "heavily played",
  "damaged"
] as const;

export type CardCondition = (typeof cardConditions)[number] | string;

export type CardInventoryItem = {
  cardId: string;
  name: string;
  setId: string;
  setName: string;
  cardNumber: string;
  variant: CardVariant;
  quantity: number;
  condition: CardCondition;
  language: string;
  location: string;
  dateAcquired: string;
  notes: string;
  imageUrl: string;
  favorite: boolean;
  forTrade: boolean;
  rowNumber?: number;
};

export type FoundCardInput = {
  cardId: string;
  name?: string;
  setId?: string;
  setName?: string;
  cardNumber?: string;
  variant?: CardVariant;
  quantity?: number;
  condition?: CardCondition;
  language?: string;
  location?: string;
  dateAcquired?: string;
  notes?: string;
  imageUrl?: string;
  favorite?: boolean;
  forTrade?: boolean;
};

export type CardInventoryUpdateInput = Partial<
  Pick<
    CardInventoryItem,
    | "cardId"
    | "name"
    | "setId"
    | "setName"
    | "cardNumber"
    | "variant"
    | "quantity"
    | "condition"
    | "language"
    | "location"
    | "dateAcquired"
    | "notes"
    | "imageUrl"
    | "favorite"
    | "forTrade"
  >
>;

export type InventoryMatchInput = {
  cardId: string;
  variant?: string;
  condition?: string;
  language?: string;
};

export type CardInventorySheetColumn =
  | "card_id"
  | "name"
  | "set_id"
  | "set_name"
  | "card_number"
  | "variant"
  | "quantity"
  | "condition"
  | "language"
  | "location"
  | "date_acquired"
  | "notes"
  | "image_url"
  | "favorite"
  | "for_trade";

export type ExternalPokemonCard = {
  id: string;
  name: string;
  setId: string;
  setName: string;
  number: string;
  rarity?: string;
  imageUrl?: string;
  variants?: CardVariant[];
  variantDetails?: CardVariantDetail[];
  variantsIncomplete?: boolean;
};

export type PokemonSet = {
  id: string;
  name: string;
  series?: string;
  printedTotal?: number;
  total?: number;
  releaseDate?: string;
  logoUrl?: string;
  symbolUrl?: string;
};

export type CollectionSortKey = "set" | "cardNumber" | "name" | "dateAcquired";

export type CollectionFilters = {
  search: string;
  setId: string;
  variant: string;
  condition: string;
  ownership: "all" | "owned" | "forTrade" | "favorites";
  sortBy: CollectionSortKey;
};
