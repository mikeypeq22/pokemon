"use client";

import { AlertCircle, Archive, Check, ImageOff, RotateCcw, Search, SlidersHorizontal, Star, Tag } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import { dedupeVariantDetails, getVariantLabel, titleCase } from "@/lib/card-variants";
import type {
  CardInventoryItem,
  CardVariantDetail,
  ExternalPokemonCard,
  PokemonSet
} from "@/types/cards";

type SetDetailBrowserProps = {
  cards: ExternalPokemonCard[];
  inventoryItems: CardInventoryItem[];
  inventoryError?: string;
  setId: string;
  setInfo?: PokemonSet;
  setLoadError?: string;
};

type OwnershipFilter = "all" | "owned" | "missing";

type SetFilters = {
  search: string;
  ownership: OwnershipFilter;
  variant: string;
  rarity: string;
};

type SetCardView = ExternalPokemonCard & {
  ownedQuantity: number;
  ownedRows: CardInventoryItem[];
  ownedVariants: string[];
};

const initialFilters: SetFilters = {
  search: "",
  ownership: "all",
  variant: "all",
  rarity: "all"
};

export function SetDetailBrowser({
  cards,
  inventoryError,
  inventoryItems,
  setId,
  setInfo,
  setLoadError
}: SetDetailBrowserProps) {
  const [filters, setFilters] = useState<SetFilters>(initialFilters);
  const cardViews = useMemo(
    () => cards.map((card) => toSetCardView(card, inventoryItems, setId)),
    [cards, inventoryItems, setId]
  );
  const filteredCards = useMemo(() => filterCards(cardViews, filters), [cardViews, filters]);
  const stats = useMemo(() => getSetStats(cardViews), [cardViews]);
  const variantOptions = useMemo(() => getVariantOptions(cardViews), [cardViews]);
  const rarityOptions = useMemo(() => getRarityOptions(cardViews), [cardViews]);
  const hasActiveFilters = JSON.stringify(filters) !== JSON.stringify(initialFilters);
  const setName = setInfo?.name || cards[0]?.setName || setId;
  const progressWidth = `${stats.completionPercent}%`;

  function updateFilter<Key extends keyof SetFilters>(key: Key, value: SetFilters[Key]) {
    setFilters((currentFilters) => ({
      ...currentFilters,
      [key]: value
    }));
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase text-binder-teal">Set Detail</p>
          <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">{setName}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
            Browse the full external card list for this set. Owned cards are matched
            from your spreadsheet by card id first, then by set and card number when
            older rows do not have ids yet.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[560px]">
          <StatCard label="Owned" value={stats.ownedCards} />
          <StatCard label="Missing" value={stats.missingCards} />
          <StatCard label="Quantity" value={stats.ownedQuantity} />
          <StatCard label="Complete" value={`${stats.completionPercent}%`} />
        </div>
      </div>

      {setLoadError ? <ErrorState message={setLoadError} title="Could not load full set data." /> : null}
      {inventoryError ? <ErrorState message={inventoryError} title="Could not sync inventory." /> : null}

      <div className="rounded-lg p-4 binder-surface">
        <div className="flex items-center gap-4">
          <SetMark setInfo={setInfo} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="line-clamp-1 text-sm font-bold text-slate-600">
                  {setInfo?.series || "Series pending"}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-700">
                  {stats.ownedCards} / {stats.totalCards} cards owned
                </p>
              </div>
              <div className="text-sm font-black text-binder-ink">{stats.completionPercent}% complete</div>
            </div>
            <div
              aria-label={`${stats.completionPercent}% complete`}
              aria-valuemax={100}
              aria-valuemin={0}
              aria-valuenow={stats.completionPercent}
              className="mt-3 h-4 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
            >
              <div className="h-full rounded-full bg-binder-red" style={{ width: progressWidth }} />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg p-4 binder-surface">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end">
          <label className="grid gap-2 xl:min-w-[300px] xl:flex-1">
            <span className="text-xs font-bold uppercase text-slate-600">Card number or name</span>
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                className="min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-binder-ink outline-none transition placeholder:text-slate-400 focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                onChange={(event) => updateFilter("search", event.target.value)}
                placeholder="Search #4, Charizard, or 4_A"
                type="search"
                value={filters.search}
              />
            </span>
          </label>

          <div className="grid gap-3 sm:grid-cols-3 xl:flex xl:flex-wrap">
            <label className="grid gap-2">
              <span className="text-xs font-bold uppercase text-slate-600">Show</span>
              <select
                className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                onChange={(event) => updateFilter("ownership", event.target.value as OwnershipFilter)}
                value={filters.ownership}
              >
                <option value="all">All cards</option>
                <option value="owned">Owned only</option>
                <option value="missing">Missing only</option>
              </select>
            </label>
            <FilterSelect
              label="Variant"
              onChange={(value) => updateFilter("variant", value)}
              options={variantOptions}
              value={filters.variant}
            />
            <FilterSelect
              label="Rarity"
              onChange={(value) => updateFilter("rarity", value)}
              options={rarityOptions}
              value={filters.rarity}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div aria-live="polite" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4 text-binder-teal" />
            Showing {filteredCards.length} of {cardViews.length} cards
          </div>
          <button
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:border-binder-red hover:text-binder-red disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!hasActiveFilters}
            onClick={() => setFilters(initialFilters)}
            type="button"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            Reset filters
          </button>
        </div>
      </div>

      {cardViews.length === 0 && !setLoadError ? (
        <EmptyState
          description="The external card database did not return cards for this set id."
          title="No cards found for this set"
        />
      ) : null}

      {cardViews.length > 0 && filteredCards.length === 0 ? (
        <EmptyState
          description="Try clearing a filter or switching the view back to all cards."
          title="No cards match these filters"
        />
      ) : null}

      {filteredCards.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {filteredCards.map((card) => (
            <SetCardTile card={card} key={card.id} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function toSetCardView(
  card: ExternalPokemonCard,
  inventoryItems: CardInventoryItem[],
  setId: string
): SetCardView {
  const ownedRows = inventoryItems.filter((item) => isInventoryMatchForCard(item, card, setId));
  const ownedQuantity = ownedRows.reduce((total, item) => total + item.quantity, 0);
  const ownedVariants = Array.from(
    new Set(ownedRows.map((item) => normalize(item.variant)).filter(Boolean))
  );

  return {
    ...card,
    ownedQuantity,
    ownedRows,
    ownedVariants
  };
}

function isInventoryMatchForCard(item: CardInventoryItem, card: ExternalPokemonCard, setId: string) {
  if (item.quantity <= 0) {
    return false;
  }

  if (normalize(item.cardId) && normalize(item.cardId) === normalize(card.id)) {
    return true;
  }

  const sameSet =
    normalize(item.setId) === normalize(card.setId || setId) ||
    normalize(item.setName) === normalize(card.setName);

  return sameSet && normalize(item.cardNumber) === normalize(card.number);
}

function filterCards(cards: SetCardView[], filters: SetFilters) {
  const normalizedSearch = normalize(filters.search);

  return cards.filter((card) => {
    const isOwned = card.ownedQuantity > 0;
    const searchableText = normalize([card.name, card.number, card.id, card.rarity].join(" "));
    const cardVariants = getCardVariantFilterValues(card);

    if (normalizedSearch && !searchableText.includes(normalizedSearch)) {
      return false;
    }

    if (filters.ownership === "owned" && !isOwned) {
      return false;
    }

    if (filters.ownership === "missing" && isOwned) {
      return false;
    }

    if (filters.variant !== "all" && !cardVariants.includes(filters.variant)) {
      return false;
    }

    if (filters.rarity !== "all" && normalize(card.rarity ?? "") !== filters.rarity) {
      return false;
    }

    return true;
  });
}

function getSetStats(cards: SetCardView[]) {
  const ownedCards = cards.filter((card) => card.ownedQuantity > 0).length;
  const totalCards = cards.length;

  return {
    totalCards,
    ownedCards,
    missingCards: Math.max(0, totalCards - ownedCards),
    ownedQuantity: cards.reduce((total, card) => total + card.ownedQuantity, 0),
    completionPercent: totalCards === 0 ? 0 : Math.round((ownedCards / totalCards) * 100)
  };
}

function SetCardTile({ card }: { card: SetCardView }) {
  const [imageFailed, setImageFailed] = useState(false);
  const isOwned = card.ownedQuantity > 0;
  const hasImage = Boolean(card.imageUrl) && !imageFailed;
  const content = (
    <article
      className={[
        "group flex h-full flex-col rounded-lg p-2 transition hover:-translate-y-1 hover:shadow-xl",
        isOwned ? "binder-card border-binder-teal" : "binder-card opacity-90 hover:border-slate-500"
      ].join(" ")}
    >
      <div className="relative overflow-hidden rounded-md border border-slate-200 binder-slot">
        <div className="aspect-[63/88]">
          {hasImage ? (
            <img
              alt={card.name}
              className={[
                "h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]",
                isOwned ? "" : "opacity-35 grayscale"
              ].join(" ")}
              loading="lazy"
              onError={() => setImageFailed(true)}
              src={card.imageUrl}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-3 text-center text-slate-500">
              <ImageOff aria-hidden="true" className="h-8 w-8" />
              <span className="text-xs font-bold uppercase leading-5">Image pending</span>
            </div>
          )}
        </div>
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {isOwned ? <Badge tone="teal">Owned {card.ownedQuantity}</Badge> : <Badge tone="slate">Missing</Badge>}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-1 py-3">
        <div>
          <h2 className="line-clamp-2 text-sm font-black leading-5 text-binder-ink sm:text-base">{card.name}</h2>
          <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-600">{card.rarity || "Rarity pending"}</p>
        </div>
        <div className="grid gap-2 text-xs font-semibold text-slate-700">
          <MetaLine icon="number" label={`#${card.number}`} />
          <MetaLine icon="variant" label={formatCardVariants(card)} />
          {isOwned ? <MetaLine icon="owned" label={formatOwnedRows(card.ownedRows)} /> : null}
        </div>
      </div>
    </article>
  );

  if (!isOwned) {
    return content;
  }

  return (
    <Link aria-label={`Open ${card.name}`} className="block h-full" href={`/card/${encodeURIComponent(card.id)}`}>
      {content}
    </Link>
  );
}

function SetMark({ setInfo }: { setInfo?: PokemonSet }) {
  const imageUrl = setInfo?.logoUrl || setInfo?.symbolUrl;

  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-binder-paper">
      {imageUrl ? (
        <img alt="" className="max-h-14 max-w-14 object-contain" src={imageUrl} />
      ) : (
        <Star aria-hidden="true" className="h-8 w-8 text-binder-teal" />
      )}
    </div>
  );
}

function getVariantOptions(cards: SetCardView[]) {
  const values = new Map<string, string>();

  cards.forEach((card) => {
    getCardVariantDetailsForDisplay(card).forEach((detail) => {
      values.set(normalize(detail.value), detail.label || getVariantLabel(detail.value));
    });
  });

  return [
    { label: "All variants", value: "all" },
    ...Array.from(values.entries())
      .map(([value, label]) => ({ label, value }))
      .sort((first, second) => compareText(first.label, second.label))
  ];
}

function getRarityOptions(cards: SetCardView[]) {
  const values = new Map<string, string>();

  cards.forEach((card) => {
    if (card.rarity) {
      values.set(normalize(card.rarity), card.rarity);
    }
  });

  return [
    { label: "All rarities", value: "all" },
    ...Array.from(values.entries())
      .map(([value, label]) => ({ label, value }))
      .sort((first, second) => compareText(first.label, second.label))
  ];
}

function FilterSelect({
  label,
  onChange,
  options,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
  value: string;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-bold uppercase text-slate-600">{label}</span>
      <select
        className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border border-slate-300 bg-white px-3 py-3 shadow-sm">
      <div className="text-xl font-black text-binder-ink">{typeof value === "number" ? value.toLocaleString() : value}</div>
      <div className="mt-1 text-xs font-bold uppercase text-slate-500">{label}</div>
    </div>
  );
}

function Badge({ children, tone }: { children: ReactNode; tone: "slate" | "teal" }) {
  const toneClass = tone === "teal" ? "bg-binder-teal text-white" : "bg-slate-800 text-white";

  return <span className={`rounded-full px-2 py-1 text-[11px] font-black uppercase shadow-sm ${toneClass}`}>{children}</span>;
}

function MetaLine({ icon, label }: { icon: "number" | "owned" | "variant"; label: string }) {
  const Icon = icon === "owned" ? Check : Tag;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-binder-teal" />
      <span className="truncate">{label}</span>
    </div>
  );
}

function EmptyState({ description, title }: { description: string; title: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white/90 p-8 text-center shadow-sm">
      <Archive aria-hidden="true" className="mx-auto h-10 w-10 text-binder-teal" />
      <h2 className="mt-3 text-xl font-black text-binder-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}

function ErrorState({ message, title }: { message: string; title: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900 shadow-sm" role="alert">
      <div className="flex items-start gap-3">
        <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <strong className="font-black">{title}</strong>
          <p className="mt-1 leading-6">{message}</p>
        </div>
      </div>
    </div>
  );
}

function getCardVariantDetailsForDisplay(card: SetCardView) {
  const apiDetails =
    card.variantDetails ??
    card.variants?.map((variant) => ({
      value: variant,
      label: getVariantLabel(variant),
      source: "pokemon-tcg-prices" as const,
      confidence: "medium" as const
    })) ??
    [];
  const ownedDetails: CardVariantDetail[] = card.ownedVariants.map((variant) => ({
    value: variant,
    label: getVariantLabel(variant),
    source: "manual",
    confidence: "high"
  }));

  return dedupeVariantDetails([...apiDetails, ...ownedDetails]);
}

function getCardVariantFilterValues(card: SetCardView) {
  return getCardVariantDetailsForDisplay(card).map((detail) => normalize(detail.value));
}

function formatCardVariants(card: SetCardView) {
  const details = getCardVariantDetailsForDisplay(card);

  if (!details.length) {
    return "Variant pending";
  }

  const labels = details.slice(0, 2).map((detail) => detail.label || getVariantLabel(detail.value));
  const suffix = details.length > 2 ? ` +${details.length - 2}` : "";

  return `${labels.join(", ")}${suffix}${card.variantsIncomplete ? " · best effort" : ""}`;
}

function formatOwnedRows(rows: CardInventoryItem[]) {
  const variants = Array.from(new Set(rows.map((row) => row.variant).filter(Boolean)));

  if (variants.length === 0) {
    return "Owned in sheet";
  }

  return variants.map(titleCase).join(", ");
}

function compareText(first: string, second: string) {
  return first.localeCompare(second, undefined, {
    numeric: true,
    sensitivity: "base"
  });
}

function normalize(value: string) {
  return value.trim().toLowerCase();
}
