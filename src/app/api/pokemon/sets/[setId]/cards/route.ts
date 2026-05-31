import { NextResponse, type NextRequest } from "next/server";
import { getCardsBySet } from "@/lib/pokemon-tcg/cards";

type RouteContext = {
  params: Promise<{
    setId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const { setId: encodedSetId } = await context.params;
  const setId = decodeURIComponent(encodedSetId);

  try {
    const cards = await getCardsBySet(setId, {
      page: getPositiveIntegerParam(request, "page"),
      pageSize: getPositiveIntegerParam(request, "pageSize"),
      fetchAll: false
    });

    return NextResponse.json({ cards });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Pokemon set cards could not be loaded.";

    return NextResponse.json({ message }, { status: 502 });
  }
}

function getPositiveIntegerParam(request: NextRequest, key: string) {
  const value = request.nextUrl.searchParams.get(key);
  const parsedValue = Number.parseInt(value ?? "", 10);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : undefined;
}
