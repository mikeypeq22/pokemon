import { AlertCircle, AlertTriangle, Archive, ArrowRight, Layers3 } from "lucide-react";
import Link from "next/link";
import { readInventoryRows } from "@/lib/google-sheets";
import { getSets } from "@/lib/pokemon-tcg";
import type { CardInventoryItem, PokemonSet } from "@/types/cards";

type SetSummary = {
  id: string;
  name: string;
  series: string;
  logoUrl: string;
  symbolUrl: string;
  representedRows: number;
  ownedQuantity: number;
  ownedUniqueCards: number;
  totalCards: number | null;
  completionPercent: number | null;
  canOpen: boolean;
};

export const dynamic = "force-dynamic";

export default async function SetsPage() {
  const { items, inventoryError } = await readInventorySafely();
  const { sets, setsError } = await readExternalSetsSafely();
  const summaries = buildSetSummaries(items, sets);
  const unassignedCount = items.filter((item) => !item.setId && !item.setName).length;
  const totals = getSummaryTotals(summaries);

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase text-binder-teal">Sets</p>
          <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">Set Completion</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
            Set progress is estimated from your Google Sheet, then matched against
            Pokemon TCG set totals when a set id or recognizable set name is available.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[560px]">
          <StatCard label="Sets" value={summaries.length} />
          <StatCard label="Owned qty" value={totals.ownedQuantity} />
          <StatCard label="Unique owned" value={totals.ownedUniqueCards} />
          <StatCard label="Avg complete" value={`${totals.averageCompletion}%`} />
        </div>
      </div>

      {inventoryError ? <ErrorState message={inventoryError} title="Could not sync inventory." /> : null}
      {setsError ? <ErrorState message={setsError} title="Could not load external set totals." /> : null}

      {unassignedCount > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="leading-6">
              {unassignedCount.toLocaleString()} spreadsheet rows do not have a set id or set name yet,
              so they cannot appear in set completion.
            </p>
          </div>
        </div>
      ) : null}

      {summaries.length === 0 && !inventoryError ? (
        <EmptyState
          description="Add set_id or set_name values to your sheet rows, then this page will become your completion dashboard."
          title="No sets found in the spreadsheet yet"
        />
      ) : null}

      {summaries.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {summaries.map((summary) => (
            <SetSummaryCard key={summary.id || summary.name} summary={summary} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

async function readInventorySafely() {
  try {
    return {
      items: await readInventoryRows(),
      inventoryError: ""
    };
  } catch (error) {
    return {
      items: [],
      inventoryError:
        error instanceof Error ? error.message : "The collection could not be loaded from Google Sheets."
    };
  }
}

async function readExternalSetsSafely() {
  try {
    return {
      sets: await getSets(),
      setsError: ""
    };
  } catch (error) {
    return {
      sets: [],
      setsError:
        error instanceof Error ? error.message : "Pokemon set metadata could not be loaded."
    };
  }
}

function buildSetSummaries(items: CardInventoryItem[], externalSets: PokemonSet[]): SetSummary[] {
  const groups = new Map<string, CardInventoryItem[]>();
  const setsById = new Map(externalSets.map((set) => [normalize(set.id), set]));
  const setsByName = new Map(externalSets.map((set) => [normalize(set.name), set]));

  items.forEach((item) => {
    const key = getInventorySetKey(item);

    if (!key) {
      return;
    }

    groups.set(key, [...(groups.get(key) ?? []), item]);
  });

  return Array.from(groups.entries())
    .map(([key, groupItems]) => {
      const firstItem = groupItems[0];
      const externalSet =
        setsById.get(normalize(firstItem.setId)) ?? setsByName.get(normalize(firstItem.setName));
      const setId = externalSet?.id || firstItem.setId;
      const totalCards = externalSet?.total ?? externalSet?.printedTotal ?? null;
      const ownedQuantity = groupItems.reduce((total, item) => total + item.quantity, 0);
      const ownedUniqueCards = countOwnedUniqueCards(groupItems);
      const completionPercent = totalCards
        ? Math.min(100, Math.round((ownedUniqueCards / totalCards) * 100))
        : null;

      return {
        id: setId || key,
        name: externalSet?.name || firstItem.setName || firstItem.setId || "Unassigned set",
        series: externalSet?.series || "Series pending",
        logoUrl: externalSet?.logoUrl || "",
        symbolUrl: externalSet?.symbolUrl || "",
        representedRows: groupItems.length,
        ownedQuantity,
        ownedUniqueCards,
        totalCards,
        completionPercent,
        canOpen: Boolean(setId)
      };
    })
    .sort((first, second) => {
      if (first.completionPercent !== null && second.completionPercent !== null) {
        return second.completionPercent - first.completionPercent || compareText(first.name, second.name);
      }

      if (first.completionPercent !== null) {
        return -1;
      }

      if (second.completionPercent !== null) {
        return 1;
      }

      return compareText(first.name, second.name);
    });
}

function countOwnedUniqueCards(items: CardInventoryItem[]) {
  const ownedKeys = new Set<string>();

  items.forEach((item) => {
    if (item.quantity <= 0) {
      return;
    }

    ownedKeys.add(getInventoryCardKey(item));
  });

  return ownedKeys.size;
}

function getSummaryTotals(summaries: SetSummary[]) {
  const summariesWithCompletion = summaries.filter((summary) => summary.completionPercent !== null);
  const completionTotal = summariesWithCompletion.reduce(
    (total, summary) => total + (summary.completionPercent ?? 0),
    0
  );

  return {
    ownedQuantity: summaries.reduce((total, summary) => total + summary.ownedQuantity, 0),
    ownedUniqueCards: summaries.reduce((total, summary) => total + summary.ownedUniqueCards, 0),
    averageCompletion:
      summariesWithCompletion.length === 0
        ? 0
        : Math.round(completionTotal / summariesWithCompletion.length)
  };
}

function SetSummaryCard({ summary }: { summary: SetSummary }) {
  const progressWidth = `${summary.completionPercent ?? 0}%`;
  const card = (
    <article className="flex h-full flex-col rounded-lg p-5 transition hover:-translate-y-1 hover:border-binder-teal hover:shadow-xl binder-card">
      <div className="flex items-start gap-4">
        <SetMark summary={summary} />
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-lg font-black text-binder-ink">{summary.name}</h2>
          <p className="mt-1 line-clamp-1 text-sm font-semibold text-slate-600">{summary.series}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <MiniMetric label="Owned" value={summary.ownedUniqueCards} />
        <MiniMetric label="Qty" value={summary.ownedQuantity} />
        <MiniMetric label="Rows" value={summary.representedRows} />
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between gap-3 text-sm font-bold text-slate-700">
          <span>
            {summary.totalCards
              ? `${summary.ownedUniqueCards} / ${summary.totalCards} cards`
              : `${summary.ownedUniqueCards} owned cards`}
          </span>
          <span>{summary.completionPercent === null ? "Unknown" : `${summary.completionPercent}%`}</span>
        </div>
        <div
          aria-label={summary.completionPercent === null ? "Completion unknown" : `${summary.completionPercent}% complete`}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={summary.completionPercent ?? 0}
          className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
        >
          <div className="h-full rounded-full bg-binder-teal" style={{ width: progressWidth }} />
        </div>
      </div>

      <div className="mt-5 flex flex-1 items-end">
        {summary.canOpen ? (
          <span className="inline-flex min-h-10 items-center gap-2 rounded-md bg-binder-ink px-3 py-2 text-sm font-black text-white transition group-hover:bg-binder-teal">
            Open set
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </span>
        ) : (
          <span className="text-sm font-semibold text-slate-500">Add a set_id to open this set</span>
        )}
      </div>
    </article>
  );

  if (!summary.canOpen) {
    return card;
  }

  return (
    <Link className="group block h-full" href={`/sets/${encodeURIComponent(summary.id)}`}>
      {card}
    </Link>
  );
}

function SetMark({ summary }: { summary: SetSummary }) {
  const imageUrl = summary.logoUrl || summary.symbolUrl;

  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-binder-paper">
      {imageUrl ? (
        <img alt="" className="max-h-14 max-w-14 object-contain" src={imageUrl} />
      ) : (
        <Layers3 aria-hidden="true" className="h-8 w-8 text-binder-teal" />
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md px-3 py-3 binder-card">
      <div className="text-xl font-black text-binder-ink">{typeof value === "number" ? value.toLocaleString() : value}</div>
      <div className="mt-1 text-xs font-bold uppercase text-slate-500">{label}</div>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-binder-paper px-2 py-2 text-center">
      <div className="text-base font-black text-binder-ink">{value.toLocaleString()}</div>
      <div className="mt-1 text-[11px] font-bold uppercase text-slate-500">{label}</div>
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

function getInventorySetKey(item: CardInventoryItem) {
  return normalize(item.setId || item.setName);
}

function getInventoryCardKey(item: CardInventoryItem) {
  return normalize(item.cardId || [item.setId || item.setName, item.cardNumber, item.name].join("|"));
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
