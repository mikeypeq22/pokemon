import { NextResponse, type NextRequest } from "next/server";
import { updateInventoryRow } from "@/lib/google-sheets";
import type { CardInventoryUpdateInput } from "@/types/cards";

type RouteContext = {
  params: Promise<{
    rowNumber: string;
  }>;
};

const editableStringFields = [
  "name",
  "setId",
  "setName",
  "cardNumber",
  "variant",
  "condition",
  "language",
  "location",
  "dateAcquired",
  "notes",
  "imageUrl"
] as const;

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { rowNumber: rowNumberParam } = await context.params;
    const rowNumber = Number.parseInt(rowNumberParam, 10);

    if (!Number.isFinite(rowNumber) || rowNumber < 2) {
      return NextResponse.json({ message: "A valid spreadsheet data row is required." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const update = sanitizeInventoryUpdate(body);

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ message: "No supported inventory fields were provided." }, { status: 400 });
    }

    const result = await updateInventoryRow(rowNumber, update);

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The inventory row could not be updated.";

    return NextResponse.json({ message }, { status: 500 });
  }
}

function sanitizeInventoryUpdate(body: Record<string, unknown>): CardInventoryUpdateInput {
  const update: CardInventoryUpdateInput = {};

  editableStringFields.forEach((field) => {
    if (body[field] !== undefined) {
      update[field] = String(body[field] ?? "").trim();
    }
  });

  if (body.quantity !== undefined) {
    const quantity = Number.parseInt(String(body.quantity), 10);
    update.quantity = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
  }

  if (body.favorite !== undefined) {
    update.favorite = Boolean(body.favorite);
  }

  if (body.forTrade !== undefined) {
    update.forTrade = Boolean(body.forTrade);
  }

  return update;
}
