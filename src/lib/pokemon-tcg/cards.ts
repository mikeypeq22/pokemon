import { getOptionalServerEnv } from "@/lib/env";
import {
  dedupeVariantDetails,
  getVariantValues,
  titleCase
} from "@/lib/card-variants";
import type { CardVariantDetail, ExternalPokemonCard, PokemonSet } from "@/types/cards";

const pokemonTcgApiBaseUrl = "https://api.pokemontcg.io/v2";
const defaultCardPageSize = 24;
const maxApiPageSize = 250;

type PokemonTcgListResponse<T> = {
  data?: T[];
  page?: number;
  pageSize?: number;
  count?: number;
  totalCount?: number;
  error?: {
    message?: string;
  };
};

type PokemonTcgSingleResponse<T> = {
  data?: T;
  error?: {
    message?: string;
  };
};

type PokemonTcgCard = {
  id: string;
  name: string;
  number: string;
  rarity?: string;
  set?: {
    id?: string;
    name?: string;
    series?: string;
    releaseDate?: string;
  };
  images?: {
    small?: string;
    large?: string;
  };
  tcgplayer?: {
    prices?: Record<string, unknown>;
  };
};

type PokemonTcgSet = {
  id: string;
  name: string;
  series?: string;
  printedTotal?: number;
  total?: number;
  releaseDate?: string;
  images?: {
    symbol?: string;
    logo?: string;
  };
};

export type SearchCardsOptions = {
  page?: number;
  pageSize?: number;
  orderBy?: string;
};

export type SearchCardsResult = {
  cards: ExternalPokemonCard[];
  page: number;
  pageSize: number;
  count: number;
  totalCount: number;
};

export type GetSetsOptions = {
  query?: string;
  page?: number;
  pageSize?: number;
  orderBy?: string;
};

export type GetCardsBySetOptions = {
  page?: number;
  pageSize?: number;
  orderBy?: string;
  fetchAll?: boolean;
};

export class PokemonTcgApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "PokemonTcgApiError";
    this.status = status;
  }
}

export async function searchCards(query: string, options: SearchCardsOptions = {}) {
  const result = await searchCardsPage(query, options);

  return result.cards;
}

export async function searchCardsPage(query: string, options: SearchCardsOptions = {}): Promise<SearchCardsResult> {
  const trimmedQuery = query.trim();
  const page = normalizePage(options.page);
  const pageSize = normalizePageSize(options.pageSize, defaultCardPageSize);

  if (!isSearchableQuery(trimmedQuery)) {
    return {
      cards: [],
      count: 0,
      page,
      pageSize,
      totalCount: 0
    };
  }

  const params = new URLSearchParams({
    q: buildSearchQuery(trimmedQuery),
    page: page.toString(),
    pageSize: pageSize.toString(),
    orderBy: options.orderBy ?? "set.name,number",
    select: getCardSelectFields()
  });

  const payload = await requestPokemonTcgList<PokemonTcgCard>("/cards", params, 60 * 60);
  const cards = (payload.data ?? []).map(toExternalPokemonCard);

  return {
    cards,
    count: payload.count ?? cards.length,
    page: payload.page ?? page,
    pageSize: payload.pageSize ?? pageSize,
    totalCount: payload.totalCount ?? cards.length
  };
}

export async function getCardById(cardId: string) {
  const normalizedCardId = cardId.trim();

  if (!normalizedCardId) {
    return null;
  }

  const params = new URLSearchParams({
    select: getCardSelectFields()
  });
  const payload = await requestPokemonTcgSingle<PokemonTcgCard>(
    `/cards/${encodeURIComponent(normalizedCardId)}`,
    params,
    60 * 60,
    { notFoundOk: true }
  );

  return payload.data ? toExternalPokemonCard(payload.data) : null;
}

export async function getSets(options: GetSetsOptions = {}) {
  const params = new URLSearchParams({
    page: normalizePage(options.page).toString(),
    pageSize: normalizePageSize(options.pageSize, maxApiPageSize).toString(),
    orderBy: options.orderBy ?? "-releaseDate,name",
    select: "id,name,series,printedTotal,total,releaseDate,images"
  });
  const query = options.query?.trim();

  if (query) {
    params.set("q", buildSetSearchQuery(query));
  }

  const payload = await requestPokemonTcgList<PokemonTcgSet>("/sets", params, 24 * 60 * 60);

  return (payload.data ?? []).map(toPokemonSet);
}

export async function getCardsBySet(setId: string, options: GetCardsBySetOptions = {}) {
  const normalizedSetId = setId.trim();

  if (!normalizedSetId) {
    return [];
  }

  const pageSize = normalizePageSize(options.pageSize, maxApiPageSize);
  const params = new URLSearchParams({
    q: `set.id:${escapeQueryValue(normalizedSetId)}`,
    page: normalizePage(options.page).toString(),
    pageSize: pageSize.toString(),
    orderBy: options.orderBy ?? "number",
    select: getCardSelectFields()
  });

  if (options.fetchAll === false || options.page !== undefined) {
    const payload = await requestPokemonTcgList<PokemonTcgCard>("/cards", params, 24 * 60 * 60);

    return (payload.data ?? []).map(toExternalPokemonCard);
  }

  const cards: PokemonTcgCard[] = [];
  let page = 1;
  let totalCount: number | undefined;

  do {
    params.set("page", page.toString());

    const payload = await requestPokemonTcgList<PokemonTcgCard>("/cards", params, 24 * 60 * 60);
    const pageCards = payload.data ?? [];

    cards.push(...pageCards);
    totalCount = payload.totalCount;

    if (pageCards.length < pageSize) {
      break;
    }

    page += 1;
  } while (totalCount === undefined || cards.length < totalCount);

  return cards.map(toExternalPokemonCard);
}

export async function getCardVariants(cardId: string) {
  const card = await getCardById(cardId);

  return card?.variants ?? [];
}

export async function getCardVariantDetails(cardId: string) {
  const card = await getCardById(cardId);

  return card?.variantDetails ?? [];
}

export function isSearchablePokemonTcgQuery(query: string) {
  return isSearchableQuery(query.trim());
}

export const searchPokemonTcgCards = searchCards;

function isSearchableQuery(query: string) {
  return query.length >= 2 || /^\d+[a-z_]*$/i.test(query);
}

function buildSearchQuery(query: string) {
  const parsedQuery = parseCardSearchQuery(query);

  if (/^[a-z0-9_-]+-\d+[a-z_]*$/i.test(query)) {
    return `id:${escapeQueryValue(query)}`;
  }

  if (parsedQuery.cardNumber && parsedQuery.nameTokens.length > 0) {
    return [...toNameClauses(parsedQuery.nameTokens), `number:${escapeQueryValue(parsedQuery.cardNumber)}`].join(" ");
  }

  if (parsedQuery.cardNumber) {
    const safeQuery = escapeQueryValue(parsedQuery.cardNumber);

    return `(number:${safeQuery} OR name:${safeQuery}*)`;
  }

  if (parsedQuery.nameTokens.length > 1) {
    const nameClauses = toNameClauses(parsedQuery.nameTokens).join(" ");
    const setClauses = toSetClauses(parsedQuery.nameTokens).join(" ");
    const safeQuery = escapeQueryValue(query);

    return `(${nameClauses} OR ${setClauses} OR name:"${safeQuery}" OR set.name:"${safeQuery}")`;
  }

  const safeQuery = escapeQueryValue(query);

  return `(name:${safeQuery}* OR set.name:${safeQuery}* OR number:${safeQuery})`;
}

function parseCardSearchQuery(query: string) {
  const trimmedQuery = query.trim();
  const fractionMatch = trimmedQuery.match(/\b(\d+[a-z_]*)\s*\/\s*\d+[a-z_]*\b/i);
  const trailingNumberMatch = trimmedQuery.match(/\b(\d+[a-z_]*)\b\s*$/i);
  const cardNumber = fractionMatch?.[1] ?? (trailingNumberMatch && /\s/.test(trimmedQuery) ? trailingNumberMatch[1] : "");
  const queryWithoutNumber = cardNumber
    ? trimmedQuery
        .replace(/\b\d+[a-z_]*\s*\/\s*\d+[a-z_]*\b/i, " ")
        .replace(/\b\d+[a-z_]*\b\s*$/i, " ")
    : trimmedQuery;
  const nameTokens = queryWithoutNumber
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length > 0 && !/^\d+[a-z_]*$/i.test(token));

  return {
    cardNumber,
    nameTokens
  };
}

function toNameClauses(tokens: string[]) {
  return tokens.map((token) => `name:${escapeQueryValue(token)}*`);
}

function toSetClauses(tokens: string[]) {
  return tokens.map((token) => `set.name:${escapeQueryValue(token)}*`);
}

function buildSetSearchQuery(query: string) {
  const safeQuery = escapeQueryValue(query);

  if (/^[a-z0-9_-]+$/i.test(query)) {
    return `(id:${safeQuery} OR name:${safeQuery}* OR series:${safeQuery}*)`;
  }

  return `(name:"${safeQuery}" OR series:"${safeQuery}")`;
}

function toExternalPokemonCard(card: PokemonTcgCard): ExternalPokemonCard {
  const variantDetails = getVariantDetails(card);

  return {
    id: card.id,
    name: card.name,
    setId: card.set?.id ?? "",
    setName: card.set?.name ?? "",
    number: card.number,
    rarity: card.rarity,
    imageUrl: card.images?.large ?? card.images?.small ?? "",
    variants: getVariantValues(variantDetails),
    variantDetails,
    variantsIncomplete: hasIncompleteVariantData(card, variantDetails)
  };
}

function toPokemonSet(set: PokemonTcgSet): PokemonSet {
  return {
    id: set.id,
    name: set.name,
    series: set.series,
    printedTotal: set.printedTotal,
    total: set.total,
    releaseDate: set.releaseDate,
    logoUrl: set.images?.logo,
    symbolUrl: set.images?.symbol
  };
}

function getVariantDetails(card: PokemonTcgCard): CardVariantDetail[] {
  const priceKeys = Object.keys(card.tcgplayer?.prices ?? {});
  const details = priceKeys.map(priceKeyToVariantDetail);

  if (card.rarity?.toLowerCase().includes("promo")) {
    details.push({
      value: "promo",
      label: "Promo",
      source: "pokemon-tcg-rarity",
      confidence: "medium",
      rawName: card.rarity,
      note: "Inferred from the card rarity."
    });
  }

  if (details.length === 0) {
    details.push(inferVariantFromRarity(card.rarity));
  }

  return dedupeVariantDetails(details);
}

function priceKeyToVariantDetail(priceKey: string): CardVariantDetail {
  const normalizedKey = priceKey.toLowerCase();
  const label = getPriceKeyLabel(priceKey);
  const note = getPriceKeyNote(priceKey);

  if (normalizedKey.includes("reverse")) {
    return {
      value: "reverse holo",
      label,
      source: "pokemon-tcg-prices",
      confidence: "high",
      rawName: priceKey,
      note
    };
  }

  if (normalizedKey.includes("holo")) {
    return {
      value: "holo",
      label,
      source: "pokemon-tcg-prices",
      confidence: "high",
      rawName: priceKey,
      note
    };
  }

  if (normalizedKey.includes("normal")) {
    return {
      value: "normal",
      label,
      source: "pokemon-tcg-prices",
      confidence: "high",
      rawName: priceKey,
      note
    };
  }

  return {
    value: "other",
    label,
    source: "pokemon-tcg-prices",
    confidence: "low",
    rawName: priceKey,
    note: "Pokemon TCG returned a price key the app cannot confidently map yet. Manual entry is safest."
  };
}

function inferVariantFromRarity(rarity = ""): CardVariantDetail {
  const normalizedRarity = rarity.toLowerCase();

  if (normalizedRarity.includes("holo")) {
    return {
      value: "holo",
      label: "Holo",
      source: "pokemon-tcg-rarity",
      confidence: "low",
      rawName: rarity,
      note: "Inferred from rarity because no variant pricing keys were available."
    };
  }

  return {
    value: "normal",
    label: "Normal",
    source: "fallback",
    confidence: "low",
    rawName: rarity,
    note: "Default fallback because the external API did not provide variant pricing keys."
  };
}

function hasIncompleteVariantData(card: PokemonTcgCard, details: CardVariantDetail[]) {
  const priceKeys = Object.keys(card.tcgplayer?.prices ?? {});

  return priceKeys.length === 0 || details.some((detail) => detail.confidence === "low" || detail.value === "other");
}

function getPriceKeyLabel(priceKey: string) {
  const readableKey = priceKey
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/1st Edition/i, "1st edition")
    .replace(/reverse Holofoil/i, "reverse holo")
    .replace(/holofoil/i, "holo")
    .replace(/unlimited/i, "unlimited");

  return titleCase(readableKey);
}

function getPriceKeyNote(priceKey: string) {
  const normalizedKey = priceKey.toLowerCase();

  if (normalizedKey.includes("1stedition")) {
    return "Detected as a 1st Edition pricing key. Save with manual entry if you want to track edition separately.";
  }

  if (normalizedKey.includes("unlimited")) {
    return "Detected as an unlimited pricing key. Save with manual entry if you want to track edition separately.";
  }

  return "Detected from Pokemon TCG pricing data.";
}

async function requestPokemonTcgList<T>(
  path: string,
  params: URLSearchParams,
  revalidateSeconds: number
) {
  return requestPokemonTcg<PokemonTcgListResponse<T>>(path, params, revalidateSeconds);
}

async function requestPokemonTcgSingle<T>(
  path: string,
  params: URLSearchParams,
  revalidateSeconds: number,
  options?: {
    notFoundOk?: boolean;
  }
) {
  return requestPokemonTcg<PokemonTcgSingleResponse<T>>(path, params, revalidateSeconds, options);
}

async function requestPokemonTcg<T extends { error?: { message?: string } }>(
  path: string,
  params: URLSearchParams,
  revalidateSeconds: number,
  options?: {
    notFoundOk?: boolean;
  }
) {
  const response = await fetch(`${pokemonTcgApiBaseUrl}${path}?${params.toString()}`, {
    headers: getPokemonTcgHeaders(),
    next: {
      revalidate: revalidateSeconds
    }
  });
  const payload = (await response.json()) as T;

  if (response.status === 404 && options?.notFoundOk) {
    return {} as T;
  }

  if (!response.ok) {
    throw new PokemonTcgApiError(
      getReadablePokemonTcgErrorMessage(response.status, payload.error?.message),
      response.status
    );
  }

  return payload;
}

function getPokemonTcgHeaders(): Record<string, string> {
  const apiKey = getOptionalServerEnv("POKEMON_TCG_API_KEY");

  if (!apiKey) {
    return {};
  }

  return {
    "X-Api-Key": apiKey
  };
}

function getReadablePokemonTcgErrorMessage(status: number, apiMessage?: string) {
  if (status === 401 || status === 403) {
    return "Pokemon TCG API authentication failed. Check POKEMON_TCG_API_KEY, or leave it blank to use unauthenticated rate limits.";
  }

  if (status === 429) {
    return "Pokemon TCG API rate limits were reached. Add POKEMON_TCG_API_KEY for higher limits or wait before retrying.";
  }

  if (status === 404) {
    return "Pokemon TCG API did not find the requested card or set.";
  }

  return apiMessage ?? "The Pokemon TCG API request failed.";
}

function getCardSelectFields() {
  return "id,name,number,rarity,set,images,tcgplayer";
}

function normalizePage(value: number | undefined) {
  if (!value || !Number.isFinite(value)) {
    return 1;
  }

  return Math.max(1, Math.trunc(value));
}

function normalizePageSize(value: number | undefined, fallback: number) {
  if (!value || !Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(maxApiPageSize, Math.max(1, Math.trunc(value)));
}

function escapeQueryValue(value: string) {
  return value.replace(/[\\"]/g, "\\$&").trim();
}
