import type {
  CardInventoryItem,
  CardInventorySheetColumn,
  FoundCardInput
} from "@/types/cards";
import type { CardInventoryUpdateInput } from "@/types/cards";

export const INVENTORY_COLUMNS: CardInventorySheetColumn[] = [
  "card_id",
  "name",
  "set_id",
  "set_name",
  "card_number",
  "variant",
  "quantity",
  "condition",
  "language",
  "location",
  "date_acquired",
  "notes",
  "image_url",
  "favorite",
  "for_trade"
];

export type HeaderIndexMap = Partial<Record<CardInventorySheetColumn, number[]>>;

type SheetCell = string | number | boolean | null | undefined;

export type SheetRow = SheetCell[];

const COLUMN_ALIASES: Partial<Record<CardInventorySheetColumn, string[]>> = {
  name: ["pokemon", "pokémon"],
  card_number: ["no.", "no", "number", "#"],
  variant: ["card type", "red book - card type"],
  notes: ["notes"]
};

export function normalizeHeaderName(value: SheetCell) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

export function normalizeHeaderRow(row: SheetRow) {
  return row.map((cell) => String(cell ?? "").trim());
}

export function createHeaderMap(headers: string[]): HeaderIndexMap {
  const headerMap: HeaderIndexMap = {};
  const normalizedHeaders = headers.map((header) => normalizeHeaderName(header));

  INVENTORY_COLUMNS.forEach((columnName) => {
    const aliases = COLUMN_ALIASES[columnName] ?? [];
    const exactIndexes = getHeaderIndexes(normalizedHeaders, [columnName]);
    const aliasIndexes = getHeaderIndexes(normalizedHeaders, aliases);
    const preferredCanonicalIndex = exactIndexes.at(-1);
    const olderExactIndexes = exactIndexes.slice(0, -1);

    headerMap[columnName] = [
      ...(preferredCanonicalIndex === undefined ? [] : [preferredCanonicalIndex]),
      ...aliasIndexes,
      ...olderExactIndexes
    ];
  });

  return headerMap;
}

export function getMissingColumns(headerMap: HeaderIndexMap): CardInventorySheetColumn[] {
  return INVENTORY_COLUMNS.filter((column) => !headerMap[column]?.length);
}

export function getMissingCanonicalColumns(headers: string[]): CardInventorySheetColumn[] {
  return INVENTORY_COLUMNS.filter((column) => {
    return !headers.some((header) => normalizeHeaderName(header) === column);
  });
}

export function addMissingColumns(headers: string[], missingColumns: CardInventorySheetColumn[]) {
  return [...headers, ...missingColumns];
}

export function getColumnLetter(columnIndex: number) {
  let index = columnIndex + 1;
  let columnLetter = "";

  while (index > 0) {
    const remainder = (index - 1) % 26;
    columnLetter = String.fromCharCode(65 + remainder) + columnLetter;
    index = Math.floor((index - 1) / 26);
  }

  return columnLetter;
}

export function quoteSheetName(sheetName: string) {
  return `'${sheetName.replaceAll("'", "''")}'`;
}

export function normalizeInventoryRows(
  headers: string[],
  rows: SheetRow[],
  firstDataRowNumber = 2
): CardInventoryItem[] {
  const headerMap = createHeaderMap(headers);

  return rows
    .map((row, index) => normalizeInventoryRow(row, headerMap, firstDataRowNumber + index))
    .filter((item) => item !== null);
}

export function normalizeInventoryRow(
  row: SheetRow,
  headerMap: HeaderIndexMap,
  rowNumber?: number
): CardInventoryItem | null {
  if (isBlankRow(row)) {
    return null;
  }

  return {
    cardId: getCell(row, headerMap, "card_id"),
    name: getCell(row, headerMap, "name"),
    setId: getCell(row, headerMap, "set_id"),
    setName: getCell(row, headerMap, "set_name"),
    cardNumber: getCell(row, headerMap, "card_number"),
    variant: getCell(row, headerMap, "variant"),
    quantity: normalizeQuantity(getCell(row, headerMap, "quantity")),
    condition: getCell(row, headerMap, "condition"),
    language: getCell(row, headerMap, "language"),
    location: getCell(row, headerMap, "location"),
    dateAcquired: getCell(row, headerMap, "date_acquired"),
    notes: getCell(row, headerMap, "notes"),
    imageUrl: getCell(row, headerMap, "image_url"),
    favorite: normalizeBoolean(getCell(row, headerMap, "favorite")),
    forTrade: normalizeBoolean(getCell(row, headerMap, "for_trade")),
    rowNumber
  };
}

export function foundCardInputToInventoryItem(input: FoundCardInput): CardInventoryItem {
  return {
    cardId: input.cardId,
    name: input.name ?? "",
    setId: input.setId ?? "",
    setName: input.setName ?? "",
    cardNumber: input.cardNumber ?? "",
    variant: input.variant ?? "",
    quantity: normalizePositiveQuantity(input.quantity),
    condition: input.condition ?? "",
    language: input.language ?? "",
    location: input.location ?? "",
    dateAcquired: input.dateAcquired ?? "",
    notes: input.notes ?? "",
    imageUrl: input.imageUrl ?? "",
    favorite: input.favorite ?? false,
    forTrade: input.forTrade ?? false
  };
}

export function inventoryItemToSheetRow(item: CardInventoryItem, headers: string[]): SheetRow {
  const valuesByColumn: Record<CardInventorySheetColumn, SheetCell> = {
    card_id: item.cardId,
    name: item.name,
    set_id: item.setId,
    set_name: item.setName,
    card_number: item.cardNumber,
    variant: item.variant,
    quantity: item.quantity,
    condition: item.condition,
    language: item.language,
    location: item.location,
    date_acquired: item.dateAcquired,
    notes: item.notes,
    image_url: item.imageUrl,
    favorite: item.favorite ? "TRUE" : "FALSE",
    for_trade: item.forTrade ? "TRUE" : "FALSE"
  };

  const row: SheetRow = Array.from({ length: headers.length }, () => "");

  INVENTORY_COLUMNS.forEach((columnName) => {
    const writeColumnIndex = getWriteColumnIndex(headers, columnName);

    if (writeColumnIndex !== undefined) {
      row[writeColumnIndex] = valuesByColumn[columnName] ?? "";
    }
  });

  return row;
}

export function inventoryUpdateToSheetValues(
  update: CardInventoryUpdateInput,
  headers: string[]
) {
  const valuesByColumn: Partial<Record<CardInventorySheetColumn, SheetCell>> = {};

  if (update.cardId !== undefined) valuesByColumn.card_id = update.cardId;
  if (update.name !== undefined) valuesByColumn.name = update.name;
  if (update.setId !== undefined) valuesByColumn.set_id = update.setId;
  if (update.setName !== undefined) valuesByColumn.set_name = update.setName;
  if (update.cardNumber !== undefined) valuesByColumn.card_number = update.cardNumber;
  if (update.variant !== undefined) valuesByColumn.variant = update.variant;
  if (update.quantity !== undefined) valuesByColumn.quantity = normalizeQuantity(update.quantity);
  if (update.condition !== undefined) valuesByColumn.condition = update.condition;
  if (update.language !== undefined) valuesByColumn.language = update.language;
  if (update.location !== undefined) valuesByColumn.location = update.location;
  if (update.dateAcquired !== undefined) valuesByColumn.date_acquired = update.dateAcquired;
  if (update.notes !== undefined) valuesByColumn.notes = update.notes;
  if (update.imageUrl !== undefined) valuesByColumn.image_url = update.imageUrl;
  if (update.favorite !== undefined) valuesByColumn.favorite = update.favorite ? "TRUE" : "FALSE";
  if (update.forTrade !== undefined) valuesByColumn.for_trade = update.forTrade ? "TRUE" : "FALSE";

  return INVENTORY_COLUMNS.flatMap((columnName) => {
    const columnIndex = getWriteColumnIndex(headers, columnName);
    const value = valuesByColumn[columnName];

    if (columnIndex === undefined || value === undefined) {
      return [];
    }

    return [
      {
        columnName,
        columnIndex,
        value
      }
    ];
  });
}

export function getWriteColumnIndex(headers: string[], column: CardInventorySheetColumn) {
  let writeColumnIndex: number | undefined;

  headers.forEach((header, index) => {
    if (normalizeHeaderName(header) === column) {
      writeColumnIndex = index;
    }
  });

  return writeColumnIndex;
}

export function normalizeQuantity(value: SheetCell) {
  const parsedQuantity = Number.parseInt(String(value ?? "").trim(), 10);

  if (!Number.isFinite(parsedQuantity) || parsedQuantity < 0) {
    return 0;
  }

  return parsedQuantity;
}

export function normalizePositiveQuantity(value: SheetCell) {
  const parsedQuantity = normalizeQuantity(value);
  return parsedQuantity > 0 ? parsedQuantity : 1;
}

export function normalizeBoolean(value: SheetCell) {
  const normalizedValue = String(value ?? "")
    .trim()
    .toLowerCase();

  return ["true", "yes", "y", "1", "favorite", "for trade"].includes(normalizedValue);
}

export function createInventoryMatchKey({
  cardId,
  variant,
  condition,
  language
}: {
  cardId: string;
  variant?: string;
  condition?: string;
  language?: string;
}) {
  return [cardId, variant, condition, language]
    .map((value) => String(value ?? "").trim().toLowerCase())
    .join("|");
}

function getCell(row: SheetRow, headerMap: HeaderIndexMap, column: CardInventorySheetColumn) {
  const columnIndexes = headerMap[column] ?? [];

  if (columnIndexes.length === 0) {
    return "";
  }

  for (const columnIndex of columnIndexes) {
    const value = String(row[columnIndex] ?? "").trim();

    if (value) {
      return value;
    }
  }

  return "";
}

function isBlankRow(row: SheetRow) {
  return row.every((cell) => String(cell ?? "").trim() === "");
}

function getHeaderIndexes(headers: string[], names: string[]) {
  return headers.reduce<number[]>((indexes, header, index) => {
    if (names.includes(header)) {
      indexes.push(index);
    }

    return indexes;
  }, []);
}
