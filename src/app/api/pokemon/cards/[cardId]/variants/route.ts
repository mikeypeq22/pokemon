import { NextResponse } from "next/server";
import { getCardById } from "@/lib/pokemon-tcg/cards";

type RouteContext = {
  params: Promise<{
    cardId: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { cardId: encodedCardId } = await context.params;
  const cardId = decodeURIComponent(encodedCardId);

  try {
    const card = await getCardById(cardId);

    if (!card) {
      return NextResponse.json({ message: "Card not found." }, { status: 404 });
    }

    return NextResponse.json({
      variants: card.variants ?? [],
      variantDetails: card.variantDetails ?? [],
      variantsIncomplete: card.variantsIncomplete ?? true
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Pokemon card variants could not be loaded.";

    return NextResponse.json({ message }, { status: 502 });
  }
}
