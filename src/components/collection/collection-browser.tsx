"use client";

import { AlertCircle, Archive, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CollectionCard } from "@/components/collection/collection-card";
import type { CardInventoryItem, CollectionFilters, CollectionSortKey } from "@/types/cards";

type CollectionBrowserProps = {
  initialItems: CardInventoryItem[];
  errorMessage?: string;
};

type SelectOption = {
  label: string;
  value: string;
};

const initialFilters: CollectionFilters = {
  search: "",
  setId: "all",
  variant: "all",
  condition: "all",
  ownership: "owned",
  sortBy: "cardNumber"
};

const pageSize = 60;

const sortOptions: Array<{ label: string; value: CollectionSortKey }> = [
  { label: "Card number", value: "cardNumber" },
  { label: "Name", value: "name" },
  { label: "Set", value: "set" },
  { label: "Date acquired", value: "dateAcquired" }
];

export function CollectionBrowser({ initialItems, errorMessage }: CollectionBrowserProps) {
  const [filters, setFilters] = useState<CollectionFilters>(initialFilters);
  const [visibleCount, setVisibleCount] = useState(pageSize);

  const visibleItems = useMemo(() => {
    return sortItems(filterItems(initialItems, filters), filters.sortBy);
  }, [filters, initialItems]);
  const renderedItems = visibleItems.slice(0, visibleCount);
  const hasMoreItems = visibleCount < visibleItems.length;

  const stats = useMemo(() => getCollectionStats(initialItems), [initialItems]);
  const setOptions = useMemo(() => getSetOptions(initialItems), [initialItems]);
  const variantOptions = useMemo(() => getValueOptions(initialItems, "variant"), [initialItems]);
  const conditionOptions = useMemo(() => getValueOptions(initialItems, "condition"), [initialItems]);
  const hasActiveFilters = JSON.stringify(filters) !== JSON.stringify(initialFilters);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [filters]);

  function updateFilter<Key extends keyof CollectionFilters>(key: Key, value: CollectionFilters[Key]) {
    setFilters((currentFilters) => ({
      ...currentFilters,
      [key]: value
    }));
  }

  return (
    <section className="space-y-6 sm:space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase text-binder-teal">Collection</p>
          <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">Digital Binder</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
            Synced from Google Sheets. Use the filters to scan your binder, find gaps,
            and focus on owned cards as quantities are filled in.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[520px]">
          <StatCard label="Owned rows" value={stats.ownedRows} />
          <StatCard label="Owned qty" value={stats.totalQuantity} />
          <StatCard label="Favorites" value={stats.favoriteCount} />
          <StatCard label="For trade" value={stats.forTradeCount} />
        </div>
      </div>

      {errorMessage ? <ErrorState message={errorMessage} /> : null}

      <div className="rounded-lg p-4 binder-surface">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end">
          <label className="grid gap-2 xl:min-w-[280px] xl:flex-1">
            <span className="text-xs font-bold uppercase text-slate-600">Search</span>
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                className="min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-binder-ink outline-none transition placeholder:text-slate-400 focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                onChange={(event) => updateFilter("search", event.target.value)}
                placeholder="Search by name, number, set, or location"
                type="search"
                value={filters.search}
              />
            </span>
          </label>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:flex-wrap">
            <FilterSelect
              label="Set"
              onChange={(value) => updateFilter("setId", value)}
              options={setOptions}
              value={filters.setId}
            />
            <FilterSelect
              label="Variant"
              onChange={(value) => updateFilter("variant", value)}
              options={variantOptions}
              value={filters.variant}
            />
            <FilterSelect
              label="Condition"
              onChange={(value) => updateFilter("condition", value)}
              options={conditionOptions}
              value={filters.condition}
            />
            <label className="grid gap-2">
              <span className="text-xs font-bold uppercase text-slate-600">Show</span>
              <select
                className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                onChange={(event) =>
                  updateFilter("ownership", event.target.value as CollectionFilters["ownership"])
                }
                value={filters.ownership}
              >
                <option value="owned">Owned only</option>
                <option value="all">All spreadsheet rows</option>
                <option value="favorites">Favorites</option>
                <option value="forTrade">For trade</option>
              </select>
            </label>
            <label className="grid gap-2">
              <span className="text-xs font-bold uppercase text-slate-600">Sort</span>
              <select
                className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
                onChange={(event) => updateFilter("sortBy", event.target.value as CollectionSortKey)}
                value={filters.sortBy}
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div aria-live="polite" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4 text-binder-teal" />
            Showing {visibleItems.length} of {getResultTotalLabel(initialItems.length, filters.ownership)}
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

      {initialItems.length === 0 && !errorMessage ? (
        <EmptyState
          title="No spreadsheet rows yet"
          description="Once the Inventory sheet has owned card rows, they will appear here as binder tiles."
        />
      ) : null}

      {initialItems.length > 0 && visibleItems.length === 0 ? (
        <EmptyState
          title={getEmptyStateTitle(filters)}
          description={getEmptyStateDescription(filters, stats.ownedRows)}
        />
      ) : null}

      {visibleItems.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {renderedItems.map((item) => (
            <CollectionCard item={item} key={getItemKey(item)} />
          ))}
        </div>
      ) : null}

      {hasMoreItems ? (
        <div className="flex justify-center">
          <button
            className="min-h-11 rounded-md bg-binder-ink px-5 py-2 text-sm font-black text-white shadow-sm transition hover:bg-binder-teal"
            onClick={() => setVisibleCount((currentCount) => currentCount + pageSize)}
            type="button"
          >
            Load more cards ({renderedItems.length} of {visibleItems.length})
          </button>
        </div>
      ) : null}
    </section>
  );
}

function filterItems(items: CardInventoryItem[], filters: CollectionFilters) {
  const normalizedSearch = normalize(filters.search);

  return items.filter((item) => {
    const searchableText = normalize(
      [
        item.name,
        item.cardNumber,
        item.setName,
        item.setId,
        item.variant,
        item.condition,
        item.location,
        item.notes
      ].join(" ")
    );

    if (normalizedSearch && !searchableText.includes(normalizedSearch)) {
      return false;
    }

    if (filters.setId !== "all" && getSetFilterValue(item) !== filters.setId) {
      return false;
    }

    if (filters.variant !== "all" && normalize(item.variant) !== filters.variant) {
      return false;
    }

    if (filters.condition !== "all" && normalize(item.condition) !== filters.condition) {
      return false;
    }

    if (filters.ownership === "owned" && item.quantity <= 0) {
      return false;
    }

    if (filters.ownership === "favorites" && !item.favorite) {
      return false;
    }

    if (filters.ownership === "forTrade" && !item.forTrade) {
      return false;
    }

    return true;
  });
}

function sortItems(items: CardInventoryItem[], sortBy: CollectionSortKey) {
  return [...items].sort((first, second) => {
    if (sortBy === "set") {
      return compareText(first.setName || first.setId, second.setName || second.setId) || compareCardNumber(first, second);
    }

    if (sortBy === "name") {
      return compareText(first.name, second.name) || compareCardNumber(first, second);
    }

    if (sortBy === "dateAcquired") {
      return compareDate(second.dateAcquired, first.dateAcquired) || compareText(first.name, second.name);
    }

    return compareCardNumber(first, second) || compareText(first.name, second.name);
  });
}

function compareCardNumber(first: CardInventoryItem, second: CardInventoryItem) {
  const firstNumber = Number.parseInt(first.cardNumber, 10);
  const secondNumber = Number.parseInt(second.cardNumber, 10);

  if (Number.isFinite(firstNumber) && Number.isFinite(secondNumber) && firstNumber !== secondNumber) {
    return firstNumber - secondNumber;
  }

  return compareText(first.cardNumber, second.cardNumber);
}

function compareText(first: string, second: string) {
  return first.localeCompare(second, undefined, {
    numeric: true,
    sensitivity: "base"
  });
}

function compareDate(first: string, second: string) {
  const firstTime = Date.parse(first);
  const secondTime = Date.parse(second);

  if (!Number.isFinite(firstTime) && !Number.isFinite(secondTime)) {
    return 0;
  }

  if (!Number.isFinite(firstTime)) {
    return 1;
  }

  if (!Number.isFinite(secondTime)) {
    return -1;
  }

  return firstTime - secondTime;
}

function getCollectionStats(items: CardInventoryItem[]) {
  return {
    totalRows: items.length,
    ownedRows: items.filter((item) => item.quantity > 0).length,
    totalQuantity: items.reduce((total, item) => total + item.quantity, 0),
    favoriteCount: items.filter((item) => item.favorite).length,
    forTradeCount: items.filter((item) => item.forTrade).length
  };
}

function getSetOptions(items: CardInventoryItem[]): SelectOption[] {
  const options = new Map<string, string>();

  items.forEach((item) => {
    const value = getSetFilterValue(item);
    const label = item.setName || item.setId || "Unassigned set";
    options.set(value, label);
  });

  return [
    { label: "All sets", value: "all" },
    ...Array.from(options.entries())
      .map(([value, label]) => ({ label, value }))
      .sort((first, second) => compareText(first.label, second.label))
  ];
}

function getValueOptions(items: CardInventoryItem[], key: "variant" | "condition"): SelectOption[] {
  const values = new Map<string, string>();

  items.forEach((item) => {
    const value = String(item[key] ?? "").trim();

    if (value) {
      values.set(normalize(value), value);
    }
  });

  const label = key === "variant" ? "All variants" : "All conditions";

  return [
    { label, value: "all" },
    ...Array.from(values.entries())
      .map(([value, optionLabel]) => ({ label: optionLabel, value }))
      .sort((first, second) => compareText(first.label, second.label))
  ];
}

function getSetFilterValue(item: CardInventoryItem) {
  return normalize(item.setId || item.setName || "unassigned-set");
}

function getItemKey(item: CardInventoryItem) {
  return [item.cardId, item.rowNumber, item.name, item.cardNumber, item.variant].join("-");
}

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function getResultTotalLabel(totalRows: number, ownership: CollectionFilters["ownership"]) {
  if (ownership === "all") {
    return `${totalRows} spreadsheet rows`;
  }

  return `${totalRows} synced rows`;
}

function getEmptyStateTitle(filters: CollectionFilters) {
  if (filters.ownership === "owned" && !hasNonOwnershipFilters(filters)) {
    return "No owned cards marked yet";
  }

  return "No cards match these filters";
}

function getEmptyStateDescription(filters: CollectionFilters, ownedRows: number) {
  if (filters.ownership === "owned" && ownedRows === 0) {
    return "The sheet has rows, but none have quantity greater than 0 yet. Use Add Card for new finds, or choose All spreadsheet rows to audit the checklist.";
  }

  if (filters.ownership === "owned") {
    return "Try clearing a filter or choose All spreadsheet rows to audit checklist rows that are not marked owned.";
  }

  return "Try clearing a filter or switching the Show menu back to Owned only.";
}

function hasNonOwnershipFilters(filters: CollectionFilters) {
  return (
    filters.search.trim() !== "" ||
    filters.setId !== "all" ||
    filters.variant !== "all" ||
    filters.condition !== "all" ||
    filters.sortBy !== initialFilters.sortBy
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md px-3 py-3 binder-card">
      <div className="text-xl font-black text-binder-ink">{value.toLocaleString()}</div>
      <div className="mt-1 text-xs font-bold uppercase text-slate-500">{label}</div>
    </div>
  );
}

function FilterSelect({
  label,
  onChange,
  options,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  options: SelectOption[];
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

function EmptyState({ description, title }: { description: string; title: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white/90 p-8 text-center shadow-sm">
      <Archive aria-hidden="true" className="mx-auto h-10 w-10 text-binder-teal" />
      <h2 className="mt-3 text-xl font-black text-binder-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900 shadow-sm" role="alert">
      <div className="flex items-start gap-3">
        <AlertCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <strong className="font-black">Could not sync collection.</strong>
          <p className="mt-1 leading-6">{message}</p>
        </div>
      </div>
    </div>
  );
}
