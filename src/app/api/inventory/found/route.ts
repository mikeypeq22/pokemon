import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { markCardAsFound } from "@/lib/google-sheets";
import type { FoundCardInput } from "@/types/cards";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const input = sanitizeFoundCardInput(body);
    const result = await markCardAsFound(input);

    revalidatePath("/collection");
    revalidatePath(`/card/${encodeURIComponent(input.cardId)}`);

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The found card could not be saved.";

    return NextResponse.json({ message }, { status: 500 });
  }
}

function sanitizeFoundCardInput(body: Record<string, unknown>): FoundCardInput {
  const cardId = stringValue(body.cardId);

  if (!cardId) {
    throw new Error("A card_id is required before saving a found card.");
  }

  return {
    cardId,
    name: stringValue(body.name),
    setId: stringValue(body.setId),
    setName: stringValue(body.setName),
    cardNumber: stringValue(body.cardNumber),
    variant: stringValue(body.variant) || "normal",
    quantity: normalizeQuantity(body.quantity),
    condition: stringValue(body.condition) || "near mint",
    language: stringValue(body.language) || "English",
    location: stringValue(body.location),
    dateAcquired: stringValue(body.dateAcquired),
    notes: stringValue(body.notes),
    imageUrl: stringValue(body.imageUrl),
    favorite: Boolean(body.favorite),
    forTrade: Boolean(body.forTrade)
  };
}

function stringValue(value: unknown) {
  return String(value ?? "").trim();
}

function normalizeQuantity(value: unknown) {
  const quantity = Number.parseInt(String(value ?? "1"), 10);
  return Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
}
