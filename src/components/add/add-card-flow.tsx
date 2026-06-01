"use client";

import {
  Check,
  ImageOff,
  Loader2,
  PackagePlus,
  RotateCcw,
  Search,
  Star,
  Tags
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState, useTransition } from "react";
import {
  dedupeVariantDetails,
  getManualVariantDetail,
  getVariantLabel,
  titleCase
} from "@/lib/card-variants";
import {
  cardConditions,
  cardVariants,
  type CardVariantDetail,
  type ExternalPokemonCard
} from "@/types/cards";

type AddCardForm = {
  variant: string;
  customVariant: string;
  condition: string;
  language: string;
  quantity: number;
  location: string;
  notes: string;
  favorite: boolean;
  forTrade: boolean;
};

type SaveResult = {
  action: "incremented" | "appended";
  quantityAdded: number;
  previousQuantity?: number;
  newQuantity?: number;
  item?: {
    cardId?: string;
    name?: string;
  };
};

type SearchPayload = {
  cards?: ExternalPokemonCard[];
  count?: number;
  hasMore?: boolean;
  message?: string;
  page?: number;
  pageSize?: number;
  totalCount?: number;
};

const defaultForm: AddCardForm = {
  variant: "normal",
  customVariant: "",
  condition: "near mint",
  language: "English",
  quantity: 1,
  location: "",
  notes: "",
  favorite: false,
  forTrade: false
};

const searchResultsPageSize = 24;

export function AddCardFlow() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExternalPokemonCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<ExternalPokemonCard | null>(null);
  const [form, setForm] = useState<AddCardForm>(defaultForm);
  const [searchStatus, setSearchStatus] = useState<"idle" | "loading" | "error" | "done">("idle");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMoreResults, setHasMoreResults] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const variantOptions = useMemo(() => getVariantOptions(selectedCard), [selectedCard]);

  async function searchCards(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isSearchableQuery(query)) {
      setSearchStatus("error");
      setMessage("Enter at least 2 characters, or search by a card number.");
      return;
    }

    setSearchStatus("loading");
    setSaveStatus("idle");
    setMessage("");
    setCurrentPage(1);
    setTotalCount(0);
    setHasMoreResults(false);

    try {
      const payload = await fetchSearchResults(query, 1);
      const cards = payload.cards ?? [];

      setResults(cards);
      setSelectedCard(null);
      setSearchStatus("done");
      setCurrentPage(payload.page ?? 1);
      setTotalCount(payload.totalCount ?? cards.length);
      setHasMoreResults(Boolean(payload.hasMore));
      setMessage(cards.length ? "" : "No matching cards found. Try a card number like 35/149 or a set name.");
    } catch (error) {
      setResults([]);
      setSelectedCard(null);
      setSearchStatus("error");
      setCurrentPage(1);
      setTotalCount(0);
      setHasMoreResults(false);
      setMessage(error instanceof Error ? error.message : "Card search failed.");
    }
  }

  async function loadMoreResults() {
    if (!hasMoreResults || searchStatus === "loading") {
      return;
    }

    const nextPage = currentPage + 1;

    setSearchStatus("loading");
    setMessage("");

    try {
      const payload = await fetchSearchResults(query, nextPage);
      const nextCards = payload.cards ?? [];

      setResults((currentResults) => mergeCardsById(currentResults, nextCards));
      setCurrentPage(payload.page ?? nextPage);
      setTotalCount(payload.totalCount ?? totalCount);
      setHasMoreResults(Boolean(payload.hasMore));
      setSearchStatus("done");
    } catch (error) {
      setSearchStatus("error");
      setMessage(error instanceof Error ? error.message : "More cards could not be loaded.");
    }
  }

  function chooseCard(card: ExternalPokemonCard) {
    setSelectedCard(card);
    setForm({
      ...defaultForm,
      variant: getDefaultVariant(card)
    });
    setSaveStatus("idle");
    setMessage("");
  }

  function saveFoundCard() {
    if (!selectedCard) {
      setSaveStatus("error");
      setMessage("Choose a card before saving.");
      return;
    }

    const selectedVariant = form.customVariant.trim() || form.variant;

    setSaveStatus("saving");
    setMessage("");

    startTransition(async () => {
      try {
        const response = await fetch("/api/inventory/found", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            cardId: selectedCard.id,
            name: selectedCard.name,
            setId: selectedCard.setId,
            setName: selectedCard.setName,
            cardNumber: selectedCard.number,
            variant: selectedVariant,
            condition: form.condition,
            language: form.language,
            quantity: form.quantity,
            location: form.location,
            notes: form.notes,
            imageUrl: selectedCard.imageUrl,
            favorite: form.favorite,
            forTrade: form.forTrade
          })
        });
        const result = (await response.json()) as SaveResult & { message?: string };

        if (!response.ok) {
          throw new Error(result.message ?? "The card could not be saved.");
        }

        router.refresh();
        setSaveStatus("saved");
        setMessage(getSaveMessage(result, selectedCard.name));
      } catch (error) {
        setSaveStatus("error");
        setMessage(error instanceof Error ? error.message : "The card could not be saved.");
      }
    });
  }

  function resetFlow() {
    setQuery("");
    setResults([]);
    setSelectedCard(null);
    setForm(defaultForm);
    setSearchStatus("idle");
    setCurrentPage(1);
    setTotalCount(0);
    setHasMoreResults(false);
    setSaveStatus("idle");
    setMessage("");
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase text-binder-teal">Add Card</p>
          <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">Mark Found</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
            Search the Pokemon TCG API, choose the exact card, then save it to your
            Google Sheet. Exact matches increment quantity; new combinations append a row.
          </p>
        </div>
        <button
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:border-binder-red hover:text-binder-red"
          onClick={resetFlow}
          type="button"
        >
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          Reset flow
        </button>
      </div>

      <form
        className="grid gap-3 rounded-lg p-4 binder-surface lg:grid-cols-[1fr_auto]"
        onSubmit={searchCards}
      >
        <label className="grid gap-2">
          <span className="text-xs font-bold uppercase text-slate-600">Search card database</span>
          <span className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className="min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-binder-ink outline-none transition placeholder:text-slate-400 focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by card name, set name, card number, or card id"
              type="search"
              value={query}
            />
          </span>
          <span className="text-xs leading-5 text-slate-500">
            Tip: exact card numbers like 35/149 narrow large Pokemon searches quickly.
          </span>
        </label>
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-binder-red px-5 py-2 text-sm font-black text-white shadow-sm transition hover:bg-binder-ink disabled:cursor-not-allowed disabled:opacity-60 lg:self-end"
          disabled={searchStatus === "loading"}
          type="submit"
        >
          {searchStatus === "loading" ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Search aria-hidden="true" className="h-4 w-4" />}
          Search
        </button>
      </form>

      {message && saveStatus !== "saved" ? (
        <StatusMessage tone={searchStatus === "error" || saveStatus === "error" ? "error" : "info"} message={message} />
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-black text-binder-ink">Search results</h2>
            <span className="text-sm font-semibold text-slate-600">
              {getSearchResultCountLabel(results.length, totalCount, searchStatus)}
            </span>
          </div>

          {results.length === 0 && searchStatus !== "loading" ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white/90 p-8 text-center shadow-sm">
              <PackagePlus aria-hidden="true" className="mx-auto h-10 w-10 text-binder-teal" />
              <h3 className="mt-3 text-lg font-black text-binder-ink">Search for a card to begin</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
                Try something like Charizard, Base Set, 4, or base1-4.
              </p>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {results.map((card) => (
              <SearchResultCard
                card={card}
                isSelected={selectedCard?.id === card.id}
                key={card.id}
                onSelect={() => chooseCard(card)}
              />
            ))}
          </div>

          {results.length > 0 ? (
            <div className="rounded-lg border border-slate-300 bg-white/90 p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-semibold leading-6 text-slate-700">
                  Showing {results.length.toLocaleString()} of {totalCount.toLocaleString()} matches.
                  {hasMoreResults ? " Load another page when you need more options." : ""}
                </p>
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-black text-binder-ink transition hover:border-binder-teal hover:bg-binder-mint disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={!hasMoreResults || searchStatus === "loading"}
                  onClick={loadMoreResults}
                  type="button"
                >
                  {searchStatus === "loading" && hasMoreResults ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Search aria-hidden="true" className="h-4 w-4" />}
                  {hasMoreResults ? "Load more cards" : "All matches loaded"}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-28 xl:self-start">
          <div className="rounded-lg p-4 binder-surface">
            <h2 className="text-xl font-black text-binder-ink">Found card details</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Choose the condition and storage details before saving to your spreadsheet.
            </p>

            {selectedCard ? (
              <div className="mt-4 flex gap-3 rounded-md border border-slate-200 bg-binder-paper p-3">
                <div className="h-24 w-16 shrink-0 overflow-hidden rounded border border-slate-300 bg-white">
                  {selectedCard.imageUrl ? (
                    <img alt={selectedCard.name} className="h-full w-full object-cover" src={selectedCard.imageUrl} />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-400">
                      <ImageOff aria-hidden="true" className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="line-clamp-2 font-black text-binder-ink">{selectedCard.name}</h3>
                  <p className="mt-1 text-sm font-semibold text-slate-700">{selectedCard.setName || "Set pending"}</p>
                  <p className="mt-1 text-xs font-bold uppercase text-slate-500">
                    #{selectedCard.number} · {selectedCard.rarity || "Rarity pending"}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="mt-4 grid gap-4">
              {selectedCard ? <VariantHintPanel card={selectedCard} /> : null}

              <label className="grid gap-2">
                <span className="text-xs font-bold uppercase text-slate-600">Variant</span>
                <select
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                  disabled={!selectedCard}
                  onChange={(event) => setForm((current) => ({ ...current, variant: event.target.value }))}
                  value={form.variant}
                >
                  {variantOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <TextField
                disabled={!selectedCard}
                label="Manual variant override"
                onChange={(value) => setForm((current) => ({ ...current, customVariant: value }))}
                placeholder="Optional: cracked ice holo, 1st edition holo, etc."
                value={form.customVariant}
              />

              <label className="grid gap-2">
                <span className="text-xs font-bold uppercase text-slate-600">Condition</span>
                <select
                  className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                  disabled={!selectedCard}
                  onChange={(event) => setForm((current) => ({ ...current, condition: event.target.value }))}
                  value={form.condition}
                >
                  {cardConditions.map((condition) => (
                    <option key={condition} value={condition}>
                      {titleCase(condition)}
                    </option>
                  ))}
                </select>
              </label>

              <TextField
                disabled={!selectedCard}
                label="Language"
                onChange={(value) => setForm((current) => ({ ...current, language: value }))}
                value={form.language}
              />
              <NumberField
                disabled={!selectedCard}
                label="Quantity"
                onChange={(value) => setForm((current) => ({ ...current, quantity: value }))}
                value={form.quantity}
              />
              <TextField
                disabled={!selectedCard}
                label="Location"
                onChange={(value) => setForm((current) => ({ ...current, location: value }))}
                placeholder="Binder 1, box, shelf, etc."
                value={form.location}
              />
              <label className="grid gap-2">
                <span className="text-xs font-bold uppercase text-slate-600">Notes</span>
                <textarea
                  className="min-h-24 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition placeholder:text-slate-400 focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20 disabled:bg-slate-100 disabled:text-slate-500"
                  disabled={!selectedCard}
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  placeholder="Optional notes"
                  value={form.notes}
                />
              </label>

              <div className="grid gap-2 sm:grid-cols-2">
                <ToggleButton
                  active={form.favorite}
                  disabled={!selectedCard}
                  label="Favorite"
                  onClick={() => setForm((current) => ({ ...current, favorite: !current.favorite }))}
                />
                <ToggleButton
                  active={form.forTrade}
                  disabled={!selectedCard}
                  label="For trade"
                  onClick={() => setForm((current) => ({ ...current, forTrade: !current.forTrade }))}
                />
              </div>

              <button
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-binder-ink px-4 py-2 text-sm font-black text-white shadow-sm transition hover:bg-binder-teal disabled:cursor-not-allowed disabled:opacity-60"
                aria-busy={saveStatus === "saving" || isPending}
                disabled={!selectedCard || saveStatus === "saving" || isPending}
                onClick={saveFoundCard}
                type="button"
              >
                {saveStatus === "saving" || isPending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <PackagePlus aria-hidden="true" className="h-4 w-4" />}
                Save to spreadsheet
              </button>
            </div>
          </div>

          {saveStatus === "saved" ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 shadow-sm" role="status">
              <div className="flex items-center gap-2 font-black">
                <Check aria-hidden="true" className="h-4 w-4" />
                Saved
              </div>
              <p className="mt-2 leading-6">{message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="rounded-md bg-emerald-700 px-3 py-2 text-sm font-black text-white" href="/collection">
                  View collection
                </Link>
                {selectedCard ? (
                  <Link className="rounded-md border border-emerald-300 bg-white px-3 py-2 text-sm font-black text-emerald-900" href={`/card/${encodeURIComponent(selectedCard.id)}`}>
                    Open card detail
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </section>
  );
}

async function fetchSearchResults(query: string, page: number) {
  const params = new URLSearchParams({
    page: page.toString(),
    pageSize: searchResultsPageSize.toString(),
    query
  });
  const response = await fetch(`/api/pokemon/cards?${params.toString()}`);
  const payload = (await response.json()) as SearchPayload;

  if (!response.ok) {
    throw new Error(payload.message ?? "Card search failed.");
  }

  return payload;
}

function mergeCardsById(currentCards: ExternalPokemonCard[], nextCards: ExternalPokemonCard[]) {
  const seenIds = new Set(currentCards.map((card) => card.id));
  const mergedCards = [...currentCards];

  nextCards.forEach((card) => {
    if (!seenIds.has(card.id)) {
      seenIds.add(card.id);
      mergedCards.push(card);
    }
  });

  return mergedCards;
}

function getSearchResultCountLabel(resultCount: number, totalCount: number, searchStatus: string) {
  if (searchStatus === "loading" && resultCount === 0) {
    return "Searching...";
  }

  if (totalCount > resultCount) {
    return `${resultCount.toLocaleString()} of ${totalCount.toLocaleString()} cards`;
  }

  return `${resultCount.toLocaleString()} cards`;
}

function SearchResultCard({
  card,
  isSelected,
  onSelect
}: {
  card: ExternalPokemonCard;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      aria-pressed={isSelected}
      className={[
        "group h-full rounded-lg p-2 text-left transition hover:-translate-y-1 hover:shadow-xl",
        isSelected ? "binder-card border-binder-red ring-2 ring-binder-red/20" : "binder-card hover:border-binder-teal"
      ].join(" ")}
      onClick={onSelect}
      type="button"
    >
      <div className="aspect-[63/88] overflow-hidden rounded-md border border-slate-200 binder-slot">
        {card.imageUrl ? (
          <img alt={card.name} className="h-full w-full object-cover transition group-hover:scale-[1.03]" loading="lazy" src={card.imageUrl} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center text-slate-500">
            <ImageOff aria-hidden="true" className="h-8 w-8" />
            <span className="text-xs font-black uppercase">Image pending</span>
          </div>
        )}
      </div>
      <div className="space-y-2 px-1 py-3">
        <h3 className="line-clamp-2 text-sm font-black text-binder-ink">{card.name}</h3>
        <p className="line-clamp-1 text-xs font-semibold text-slate-600">{card.setName || "Set pending"}</p>
        <div className="flex flex-wrap gap-1">
          <SmallBadge icon="number" label={`#${card.number}`} />
          {card.rarity ? <SmallBadge icon="rarity" label={card.rarity} /> : null}
          {getSearchResultVariantLabels(card).map((variantLabel) => (
            <SmallBadge icon="variant" key={variantLabel} label={variantLabel} />
          ))}
        </div>
      </div>
    </button>
  );
}

function TextField({
  disabled,
  label,
  onChange,
  placeholder,
  value
}: {
  disabled?: boolean;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-bold uppercase text-slate-600">{label}</span>
      <input
        className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition placeholder:text-slate-400 focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20 disabled:bg-slate-100 disabled:text-slate-500"
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        value={value}
      />
    </label>
  );
}

function NumberField({
  disabled,
  label,
  onChange,
  value
}: {
  disabled?: boolean;
  label: string;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-bold uppercase text-slate-600">{label}</span>
      <input
        className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20 disabled:bg-slate-100 disabled:text-slate-500"
        disabled={disabled}
        min={1}
        onChange={(event) => onChange(Math.max(1, Number.parseInt(event.target.value || "1", 10)))}
        type="number"
        value={value}
      />
    </label>
  );
}

function ToggleButton({
  active,
  disabled,
  label,
  onClick
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={[
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "border-binder-gold bg-binder-gold text-binder-ink"
          : "border-slate-300 bg-white text-slate-700 hover:border-binder-teal hover:text-binder-teal"
      ].join(" ")}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <Star aria-hidden="true" className="h-4 w-4" />
      {label}
    </button>
  );
}

function SmallBadge({ icon, label }: { icon: "number" | "rarity" | "variant"; label: string }) {
  const Icon = icon === "number" || icon === "variant" ? Tags : Star;

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black uppercase text-slate-700">
      <Icon aria-hidden="true" className="h-3 w-3 text-binder-teal" />
      {label}
    </span>
  );
}

function StatusMessage({ message, tone }: { message: string; tone: "error" | "info" }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={[
        "rounded-lg border p-4 text-sm shadow-sm",
        tone === "error"
          ? "border-red-200 bg-red-50 text-red-900"
          : "border-slate-300 bg-white text-slate-700"
      ].join(" ")}
    >
      {message}
    </div>
  );
}

function getVariantOptions(card: ExternalPokemonCard | null) {
  return getDisplayVariantDetails(card).map((detail) => ({
    label: getVariantOptionLabel(detail),
    value: detail.value
  }));
}

function getDisplayVariantDetails(card: ExternalPokemonCard | null) {
  const fallbackDetails: CardVariantDetail[] = cardVariants.map((variant) => ({
    value: variant,
    label: getVariantLabel(variant),
    source: "fallback",
    confidence: "low"
  }));
  const apiDetails =
    card?.variantDetails ??
    card?.variants?.map((variant) => ({
      value: variant,
      label: getVariantLabel(variant),
      source: "pokemon-tcg-prices" as const,
      confidence: "medium" as const
    })) ??
    [];

  return sortVariantDetailsForPicker(
    dedupeVariantDetails([...apiDetails, ...fallbackDetails, getManualVariantDetail()])
  );
}

function getDefaultVariant(card: ExternalPokemonCard) {
  return (
    getDisplayVariantDetails(card).find(
      (detail) => detail.source !== "fallback" && detail.source !== "manual" && detail.value !== "other"
    )?.value ?? "normal"
  );
}

function sortVariantDetailsForPicker(details: CardVariantDetail[]) {
  const sourceRank: Record<CardVariantDetail["source"], number> = {
    "pokemon-tcg-prices": 0,
    "pokemon-tcg-rarity": 1,
    fallback: 2,
    manual: 3
  };

  return [...details].sort((first, second) => {
    const sourceComparison = sourceRank[first.source] - sourceRank[second.source];

    if (sourceComparison !== 0) {
      return sourceComparison;
    }

    return first.label.localeCompare(second.label, undefined, {
      numeric: true,
      sensitivity: "base"
    });
  });
}

function getVariantOptionLabel(detail: CardVariantDetail) {
  const canonicalLabel = getVariantLabel(detail.value);

  if (detail.source === "manual") {
    return detail.label;
  }

  if (detail.source === "fallback") {
    return canonicalLabel;
  }

  if (detail.label !== canonicalLabel && detail.value !== "other") {
    return `${detail.label} (${canonicalLabel})`;
  }

  return detail.label;
}

function getSearchResultVariantLabels(card: ExternalPokemonCard) {
  return getDisplayVariantDetails(card)
    .filter((detail) => detail.source !== "fallback" && detail.source !== "manual")
    .slice(0, 2)
    .map((detail) => detail.label);
}

function VariantHintPanel({ card }: { card: ExternalPokemonCard }) {
  const detectedDetails = getDisplayVariantDetails(card).filter(
    (detail) => detail.source !== "fallback" && detail.source !== "manual"
  );

  return (
    <div className="rounded-md border border-slate-200 bg-binder-paper p-3" role="note">
      <div className="text-xs font-bold uppercase text-slate-600">Variant hints</div>
      {detectedDetails.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {detectedDetails.map((detail) => (
            <span
              className="rounded-full bg-white px-2 py-1 text-[11px] font-black uppercase text-slate-700 shadow-sm"
              key={`${detail.value}-${detail.source}-${detail.rawName ?? detail.label}`}
              title={detail.note}
            >
              {detail.label} · {detail.confidence}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm leading-6 text-slate-600">
          No reliable external variant hints were found for this card.
        </p>
      )}
      {card.variantsIncomplete ? (
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Variant data is best effort. Use the manual override if your copy has a finish
          or edition that is not listed.
        </p>
      ) : null}
    </div>
  );
}

function getSaveMessage(result: SaveResult, cardName: string) {
  if (result.action === "incremented") {
    return `${cardName} already existed with this variant, condition, and language. Added ${result.quantityAdded}; quantity is now ${result.newQuantity}.`;
  }

  return `${cardName} was added as a new spreadsheet row with quantity ${result.quantityAdded}.`;
}

function isSearchableQuery(query: string) {
  const trimmedQuery = query.trim();

  return trimmedQuery.length >= 2 || /^\d+[a-z]?$/i.test(trimmedQuery);
}
