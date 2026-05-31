import { NextResponse, type NextRequest } from "next/server";
import { getSets } from "@/lib/pokemon-tcg/cards";

export async function GET(request: NextRequest) {
  try {
    const sets = await getSets({
      query: request.nextUrl.searchParams.get("query") ?? undefined,
      page: getPositiveIntegerParam(request, "page"),
      pageSize: getPositiveIntegerParam(request, "pageSize")
    });

    return NextResponse.json({ sets });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Pokemon sets could not be loaded.";

    return NextResponse.json({ message }, { status: 502 });
  }
}

function getPositiveIntegerParam(request: NextRequest, key: string) {
  const value = request.nextUrl.searchParams.get(key);
  const parsedValue = Number.parseInt(value ?? "", 10);

  return Number.isFinite(parsedValue) && parsedValue > 0 ? parsedValue : undefined;
}
