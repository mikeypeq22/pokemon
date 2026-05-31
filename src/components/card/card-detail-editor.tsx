"use client";

import {
  Check,
  Heart,
  ImageOff,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Star
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import type { CardInventoryItem, CardInventoryUpdateInput } from "@/types/cards";

type CardDetailEditorProps = {
  cardId: string;
  entries: CardInventoryItem[];
};

type EditableCardFields = {
  name: string;
  setId: string;
  setName: string;
  cardNumber: string;
  variant: string;
  quantity: number;
  condition: string;
  language: string;
  location: string;
  dateAcquired: string;
  notes: string;
  imageUrl: string;
  favorite: boolean;
  forTrade: boolean;
};

export function CardDetailEditor({ cardId, entries }: CardDetailEditorProps) {
  const sortedEntries = useMemo(() => [...entries].sort(sortEntries), [entries]);
  const [selectedRowNumber, setSelectedRowNumber] = useState(sortedEntries[0]?.rowNumber ?? 0);
  const selectedEntry =
    sortedEntries.find((entry) => entry.rowNumber === selectedRowNumber) ?? sortedEntries[0];
  const [form, setForm] = useState<EditableCardFields>(() => toEditableFields(selectedEntry));
  const [savedItem, setSavedItem] = useState<CardInventoryItem>(selectedEntry);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const totalQuantity = sortedEntries.reduce((total, entry) => total + entry.quantity, 0);
  const displayItem = {
    ...savedItem,
    ...form
  };
  const imageUrl = form.imageUrl || selectedEntry.imageUrl;

  function selectEntry(rowNumber: number) {
    const nextEntry = sortedEntries.find((entry) => entry.rowNumber === rowNumber);

    if (!nextEntry) {
      return;
    }

    setSelectedRowNumber(rowNumber);
    setSavedItem(nextEntry);
    setForm(toEditableFields(nextEntry));
    setStatus("idle");
    setMessage("");
  }

  function updateField<Key extends keyof EditableCardFields>(key: Key, value: EditableCardFields[Key]) {
    setForm((currentForm) => ({
      ...currentForm,
      [key]: value
    }));
    setStatus("idle");
  }

  function saveChanges() {
    if (!selectedEntry.rowNumber) {
      setStatus("error");
      setMessage("This spreadsheet row is missing a row number, so it cannot be saved.");
      return;
    }

    const payload: CardInventoryUpdateInput = {
      name: form.name,
      setId: form.setId,
      setName: form.setName,
      cardNumber: form.cardNumber,
      variant: form.variant,
      quantity: form.quantity,
      condition: form.condition,
      language: form.language,
      location: form.location,
      dateAcquired: form.dateAcquired,
      notes: form.notes,
      imageUrl: form.imageUrl,
      favorite: form.favorite,
      forTrade: form.forTrade
    };

    startTransition(async () => {
      try {
        const response = await fetch(`/api/inventory/${selectedEntry.rowNumber}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });
        const result = (await response.json()) as {
          message?: string;
          updatedItem?: CardInventoryItem;
        };

        if (!response.ok) {
          throw new Error(result.message ?? "The card could not be saved.");
        }

        const updatedItem = result.updatedItem ?? {
          ...savedItem,
          ...form
        };

        setSavedItem(updatedItem);
        setForm(toEditableFields(updatedItem));
        setStatus("saved");
        setMessage("Saved to Google Sheets.");
      } catch (error) {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "The card could not be saved.");
      }
    });
  }

  return (
    <section className="grid gap-8 lg:grid-cols-[minmax(280px,420px)_1fr]">
      <div className="space-y-4">
        <div className="rounded-lg p-4 binder-card">
          <div className="aspect-[63/88] overflow-hidden rounded-md border border-slate-200 binder-slot">
            {imageUrl ? (
              <img alt={displayItem.name || cardId} className="h-full w-full object-cover" src={imageUrl} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center text-slate-500">
                <ImageOff aria-hidden="true" className="h-10 w-10" />
                <span className="text-sm font-black uppercase">Image pending</span>
              </div>
            )}
          </div>
        </div>

        {sortedEntries.length > 1 ? (
          <div className="rounded-lg p-4 binder-card">
            <h2 className="text-sm font-black uppercase text-slate-600">Inventory entries</h2>
            <div className="mt-3 grid gap-2">
              {sortedEntries.map((entry) => (
                <button
                  className={[
                    "rounded-md border px-3 py-2 text-left text-sm font-semibold transition",
                    entry.rowNumber === selectedEntry.rowNumber
                      ? "border-binder-teal bg-binder-teal text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-binder-teal"
                  ].join(" ")}
                  key={entry.rowNumber}
                  onClick={() => selectEntry(entry.rowNumber ?? 0)}
                  type="button"
                >
                  Row {entry.rowNumber}: {entry.variant || "Variant pending"} · {entry.condition || "Condition pending"} · Qty {entry.quantity}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-6">
        <div>
          <p className="text-sm font-semibold uppercase text-binder-teal">Card Detail</p>
          <h1 className="mt-2 text-4xl font-bold text-binder-ink sm:text-5xl">
            {displayItem.name || cardId}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">
            Editing spreadsheet row {selectedEntry.rowNumber}. Total quantity across
            this detail view: <strong>{totalQuantity}</strong>.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <DetailStat label="Set" value={form.setName || form.setId || "Pending"} />
          <DetailStat label="Card number" value={form.cardNumber || "Pending"} />
          <DetailStat label="Variant" value={form.variant || "Pending"} />
          <DetailStat label="Quantity owned" value={String(form.quantity)} />
        </div>

        <div className="rounded-lg p-4 binder-surface">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-black text-binder-ink">Inventory controls</h2>
              <p className="mt-1 text-sm text-slate-600">Quantity cannot go below zero.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:border-binder-red hover:text-binder-red"
                onClick={() => updateField("quantity", Math.max(0, form.quantity - 1))}
                type="button"
              >
                <Minus aria-hidden="true" className="h-4 w-4" />
                Decrement
              </button>
              <button
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:border-binder-teal hover:text-binder-teal"
                onClick={() => updateField("quantity", form.quantity + 1)}
                type="button"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Increment
              </button>
              <ToggleButton
                active={form.favorite}
                icon="favorite"
                label="Favorite"
                onClick={() => updateField("favorite", !form.favorite)}
              />
              <ToggleButton
                active={form.forTrade}
                icon="trade"
                label="For trade"
                onClick={() => updateField("forTrade", !form.forTrade)}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 rounded-lg p-4 binder-surface md:grid-cols-2">
          <TextField label="Name" onChange={(value) => updateField("name", value)} value={form.name} />
          <TextField label="Set name" onChange={(value) => updateField("setName", value)} value={form.setName} />
          <TextField label="Set ID" onChange={(value) => updateField("setId", value)} value={form.setId} />
          <TextField label="Card number" onChange={(value) => updateField("cardNumber", value)} value={form.cardNumber} />
          <TextField label="Variant" onChange={(value) => updateField("variant", value)} value={form.variant} />
          <TextField label="Condition" onChange={(value) => updateField("condition", value)} value={form.condition} />
          <TextField label="Language" onChange={(value) => updateField("language", value)} value={form.language} />
          <TextField label="Location" onChange={(value) => updateField("location", value)} value={form.location} />
          <NumberField label="Quantity" onChange={(value) => updateField("quantity", value)} value={form.quantity} />
          <TextField
            label="Date acquired"
            onChange={(value) => updateField("dateAcquired", value)}
            placeholder="YYYY-MM-DD"
            value={form.dateAcquired}
          />
          <TextField
            className="md:col-span-2"
            label="Image URL"
            onChange={(value) => updateField("imageUrl", value)}
            value={form.imageUrl}
          />
          <label className="grid gap-2 md:col-span-2">
            <span className="text-xs font-bold uppercase text-slate-600">Notes</span>
            <textarea
              className="min-h-28 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
              onChange={(event) => updateField("notes", event.target.value)}
              value={form.notes}
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 rounded-lg p-4 binder-surface sm:flex-row sm:items-center sm:justify-between">
          <div aria-live="polite" className="text-sm font-semibold">
            {status === "saved" ? (
              <span className="inline-flex items-center gap-2 text-binder-teal">
                <Check aria-hidden="true" className="h-4 w-4" />
                {message}
              </span>
            ) : null}
            {status === "error" ? <span className="text-binder-red">{message}</span> : null}
            {status === "idle" ? <span className="text-slate-600">Unsaved edits stay local until you save.</span> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:border-binder-red hover:text-binder-red"
              onClick={() => {
                setForm(toEditableFields(savedItem));
                setStatus("idle");
                setMessage("");
              }}
              type="button"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Reset
            </button>
            <button
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-binder-ink px-4 py-2 text-sm font-black text-white shadow-sm transition hover:bg-binder-teal disabled:cursor-not-allowed disabled:opacity-60"
              aria-busy={isPending}
              disabled={isPending}
              onClick={saveChanges}
              type="button"
            >
              <Save aria-hidden="true" className="h-4 w-4" />
              {isPending ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function toEditableFields(item: CardInventoryItem): EditableCardFields {
  return {
    name: item.name,
    setId: item.setId,
    setName: item.setName,
    cardNumber: item.cardNumber,
    variant: item.variant,
    quantity: Math.max(0, item.quantity),
    condition: item.condition,
    language: item.language,
    location: item.location,
    dateAcquired: item.dateAcquired,
    notes: item.notes,
    imageUrl: item.imageUrl,
    favorite: item.favorite,
    forTrade: item.forTrade
  };
}

function sortEntries(first: CardInventoryItem, second: CardInventoryItem) {
  return (first.rowNumber ?? 0) - (second.rowNumber ?? 0);
}

function DetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md p-4 binder-card">
      <div className="text-xs font-bold uppercase text-slate-500">{label}</div>
      <div className="mt-1 truncate text-base font-semibold text-binder-ink">{value}</div>
    </div>
  );
}

function ToggleButton({
  active,
  icon,
  label,
  onClick
}: {
  active: boolean;
  icon: "favorite" | "trade";
  label: string;
  onClick: () => void;
}) {
  const Icon = icon === "favorite" ? Star : Heart;

  return (
    <button
      aria-pressed={active}
      className={[
        "inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-sm font-bold transition",
        active
          ? "border-binder-gold bg-binder-gold text-binder-ink"
          : "border-slate-300 bg-white text-slate-700 hover:border-binder-teal hover:text-binder-teal"
      ].join(" ")}
      onClick={onClick}
      type="button"
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      {label}
    </button>
  );
}

function TextField({
  className = "",
  label,
  onChange,
  placeholder,
  value
}: {
  className?: string;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <label className={`grid gap-2 ${className}`}>
      <span className="text-xs font-bold uppercase text-slate-600">{label}</span>
      <input
        className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition placeholder:text-slate-400 focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        value={value}
      />
    </label>
  );
}

function NumberField({
  label,
  onChange,
  value
}: {
  label: string;
  onChange: (value: number) => void;
  value: number;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-xs font-bold uppercase text-slate-600">{label}</span>
      <input
        className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-binder-ink outline-none transition focus:border-binder-teal focus:ring-2 focus:ring-binder-teal/20"
        min={0}
        onChange={(event) => onChange(Math.max(0, Number.parseInt(event.target.value || "0", 10)))}
        type="number"
        value={value}
      />
    </label>
  );
}
