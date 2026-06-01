import { NextResponse, type NextRequest } from "next/server";
import {
  isSearchablePokemonTcgQuery,
  searchCardsPage
} from "@/lib/pokemon-tcg/cards";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("query") ?? "";

  if (!isSearchablePokemonTcgQuery(query)) {
    return NextResponse.json({ cards: [] });
  }

  try {
    const result = await searchCardsPage(query, {
      page: getPositiveIntegerParam(request, "page"),
      pageSize: getPositiveIntegerParam(request, "pageSize")
    });

    return NextResponse.json({
      ...result,
      hasMore: result.page * result.pageSize < result.totalCount
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Pokemon card search failed.";

    return NextResponse.json({ message }, { status: 502 });
  }
}

function getPositiveIntegerParam(request: NextRequest, key: string) {
  const value = request.nextUrl.searchParams.get(key);
  const parsedValue = Number.parseInt(value ?? "", 10);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : undefined;
}
