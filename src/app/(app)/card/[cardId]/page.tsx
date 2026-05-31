import Link from "next/link";
import { CardDetailEditor } from "@/components/card/card-detail-editor";
import { readInventoryRowByRowNumber, readInventoryRowsByCardId } from "@/lib/google-sheets";

type CardDetailPageProps = {
  params: Promise<{
    cardId: string;
  }>;
};

export const dynamic = "force-dynamic";

export default async function CardDetailPage({ params }: CardDetailPageProps) {
  const { cardId: encodedCardId } = await params;
  const cardId = decodeURIComponent(encodedCardId);

  try {
    const rowNumber = getRowNumberFromFallbackId(cardId);
    const entries =
      rowNumber === null
        ? await readInventoryRowsByCardId(cardId)
        : await readFallbackEntryByRowNumber(rowNumber);

    if (entries.length === 0) {
      return <CardNotFound cardId={cardId} />;
    }

    return <CardDetailEditor cardId={cardId} entries={entries} />;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The card detail could not be loaded from Google Sheets.";

    return (
      <section className="space-y-6">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase text-binder-teal">Card Detail</p>
          <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">{cardId}</h1>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900 shadow-sm">
          <strong className="font-black">Could not load this card.</strong>
          <p className="mt-1 leading-6">{message}</p>
        </div>
      </section>
    );
  }
}

function CardNotFound({ cardId }: { cardId: string }) {
  return (
    <section className="space-y-6">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase text-binder-teal">Card Detail</p>
        <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">{cardId}</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
          I could not find a spreadsheet row for this card. Future inventory rows use
          `card_id`; existing Pokédex checklist rows can also be opened through their
          exact spreadsheet row number.
        </p>
      </div>
      <Link
        className="inline-flex min-h-11 items-center rounded-md bg-binder-ink px-4 py-2 text-sm font-black text-white transition hover:bg-binder-teal"
        href="/collection"
      >
        Back to collection
      </Link>
    </section>
  );
}

function getRowNumberFromFallbackId(cardId: string) {
  const match = /^row-(\d+)$/.exec(cardId);

  if (!match) {
    return null;
  }

  const rowNumber = Number.parseInt(match[1], 10);
  return Number.isFinite(rowNumber) ? rowNumber : null;
}

async function readFallbackEntryByRowNumber(rowNumber: number) {
  const item = await readInventoryRowByRowNumber(rowNumber);
  return item ? [item] : [];
}
