import type {
  CardInventoryItem,
  CardInventorySheetColumn,
  CardInventoryUpdateInput,
  FoundCardInput,
  InventoryMatchInput
} from "@/types/cards";
import {
  addMissingColumns,
  createInventoryMatchKey,
  foundCardInputToInventoryItem,
  getColumnLetter,
  getMissingCanonicalColumns,
  getWriteColumnIndex,
  INVENTORY_COLUMNS,
  inventoryItemToSheetRow,
  inventoryUpdateToSheetValues,
  normalizeHeaderRow,
  normalizeInventoryRows,
  normalizePositiveQuantity,
  quoteSheetName
} from "@/lib/google-sheets/columns";
import {
  createGoogleSheetsClient,
  getGoogleSheetsConfig,
  getReadableSheetsError,
  type GoogleSheetsClient
} from "@/lib/google-sheets/client";

export type InventorySheetSnapshot = {
  headers: string[];
  items: CardInventoryItem[];
  missingColumns: CardInventorySheetColumn[];
};

export type MarkCardFoundResult =
  | {
      action: "incremented";
      item: CardInventoryItem;
      quantityAdded: number;
      previousQuantity: number;
      newQuantity: number;
    }
  | {
      action: "appended";
      item: CardInventoryItem;
      quantityAdded: number;
    };

export type UpdateInventoryRowResult = {
  rowNumber: number;
  updatedItem?: CardInventoryItem;
};

export async function readInventoryRows() {
  const snapshot = await readInventorySheet();
  return snapshot.items;
}

export async function readInventorySheet(): Promise<InventorySheetSnapshot> {
  try {
    const client = createGoogleSheetsClient();
    return await readInventorySheetWithClient(client);
  } catch (error) {
    throw getReadableSheetsError(error, "read inventory rows from Google Sheets");
  }
}

export async function readInventoryRowsByCardId(cardId: string) {
  const normalizedCardId = normalizeKey(cardId);
  const rows = await readInventoryRows();

  return rows.filter((item) => normalizeKey(item.cardId) === normalizedCardId);
}

export async function readInventoryRowByRowNumber(rowNumber: number) {
  const rows = await readInventoryRows();
  return rows.find((item) => item.rowNumber === rowNumber);
}

export async function updateInventoryQuantity(rowNumber: number, quantity: number) {
  try {
    const client = createGoogleSheetsClient();
    const writableSheet = await getWritableInventorySheet(client);
    const updatedQuantity = Math.max(0, Math.trunc(quantity));

    await updateQuantityWithClient(client, writableSheet, rowNumber, updatedQuantity);

    return updatedQuantity;
  } catch (error) {
    throw getReadableSheetsError(error, "update inventory quantity in Google Sheets");
  }
}

export async function updateInventoryRow(
  rowNumber: number,
  update: CardInventoryUpdateInput
): Promise<UpdateInventoryRowResult> {
  try {
    const client = createGoogleSheetsClient();
    const writableSheet = await getWritableInventorySheet(client);

    await updateInventoryRowWithClient(client, writableSheet, rowNumber, update);

    const updatedSnapshot = await readInventorySheetWithClient(client);
    const updatedItem = updatedSnapshot.items.find((item) => item.rowNumber === rowNumber);

    return {
      rowNumber,
      updatedItem
    };
  } catch (error) {
    throw getReadableSheetsError(error, "update inventory details in Google Sheets");
  }
}

export async function appendNewInventoryRow(input: FoundCardInput) {
  try {
    const client = createGoogleSheetsClient();
    const writableSheet = await getWritableInventorySheet(client);
    const item = foundCardInputToInventoryItem(input);

    await appendInventoryItemWithClient(client, writableSheet, item);

    return item;
  } catch (error) {
    throw getReadableSheetsError(error, "append a new inventory row to Google Sheets");
  }
}

export async function markCardAsFound(input: FoundCardInput): Promise<MarkCardFoundResult> {
  try {
    const client = createGoogleSheetsClient();
    const writableSheet = await getWritableInventorySheet(client);
    const quantityAdded = normalizePositiveQuantity(input.quantity);
    const existingItem = findMatchingInventoryItem(writableSheet.items, input);

    if (existingItem?.rowNumber) {
      const previousQuantity = existingItem.quantity;
      const newQuantity = previousQuantity + quantityAdded;

      await updateQuantityWithClient(client, writableSheet, existingItem.rowNumber, newQuantity);

      return {
        action: "incremented",
        item: {
          ...existingItem,
          quantity: newQuantity
        },
        quantityAdded,
        previousQuantity,
        newQuantity
      };
    }

    const appendedItem = foundCardInputToInventoryItem({
      ...input,
      quantity: quantityAdded
    });

    await appendInventoryItemWithClient(client, writableSheet, appendedItem);

    return {
      action: "appended",
      item: appendedItem,
      quantityAdded
    };
  } catch (error) {
    throw getReadableSheetsError(error, "mark a card as found in Google Sheets");
  }
}

export function findMatchingInventoryItem(
  items: CardInventoryItem[],
  matchInput: InventoryMatchInput
) {
  const targetKey = createInventoryMatchKey(matchInput);
  return items.find((item) => createInventoryMatchKey(item) === targetKey);
}

async function readInventorySheetWithClient(client: GoogleSheetsClient): Promise<InventorySheetSnapshot> {
  const config = getGoogleSheetsConfig();
  const response = await client.spreadsheets.values.get({
    spreadsheetId: config.spreadsheetId,
    range: `${quoteSheetName(config.sheetName)}!A:ZZ`
  });

  const values = response.data.values ?? [];
  const headers = normalizeHeaderRow(values[0] ?? []);
  const rows = values.slice(1);

  return {
    headers,
    items: normalizeInventoryRows(headers, rows),
    missingColumns: getMissingCanonicalColumns(headers)
  };
}

async function getWritableInventorySheet(client: GoogleSheetsClient) {
  const snapshot = await readInventorySheetWithClient(client);

  if (snapshot.headers.length === 0) {
    await writeHeaderRow(client, INVENTORY_COLUMNS);

    return {
      ...snapshot,
      headers: [...INVENTORY_COLUMNS],
      missingColumns: []
    };
  }

  if (snapshot.missingColumns.length > 0) {
    const completeHeaders = addMissingColumns(snapshot.headers, snapshot.missingColumns);
    await writeHeaderRow(client, completeHeaders);

    return {
      ...snapshot,
      headers: completeHeaders,
      missingColumns: []
    };
  }

  return snapshot;
}

async function writeHeaderRow(client: GoogleSheetsClient, headers: string[]) {
  const config = getGoogleSheetsConfig();
  const lastColumnLetter = getColumnLetter(headers.length - 1);

  await client.spreadsheets.values.update({
    spreadsheetId: config.spreadsheetId,
    range: `${quoteSheetName(config.sheetName)}!A1:${lastColumnLetter}1`,
    valueInputOption: "RAW",
    requestBody: {
      values: [headers]
    }
  });
}

async function updateQuantityWithClient(
  client: GoogleSheetsClient,
  snapshot: InventorySheetSnapshot,
  rowNumber: number,
  quantity: number
) {
  if (rowNumber < 2) {
    throw new Error("Inventory row updates must target a data row, not the header row.");
  }

  const config = getGoogleSheetsConfig();
  const quantityColumnIndex = getWriteColumnIndex(snapshot.headers, "quantity");

  if (quantityColumnIndex === undefined) {
    throw new Error("The inventory sheet is missing a quantity column.");
  }

  const quantityColumnLetter = getColumnLetter(quantityColumnIndex);

  await client.spreadsheets.values.update({
    spreadsheetId: config.spreadsheetId,
    range: `${quoteSheetName(config.sheetName)}!${quantityColumnLetter}${rowNumber}`,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[Math.max(0, Math.trunc(quantity))]]
    }
  });
}

async function updateInventoryRowWithClient(
  client: GoogleSheetsClient,
  snapshot: InventorySheetSnapshot,
  rowNumber: number,
  update: CardInventoryUpdateInput
) {
  if (rowNumber < 2) {
    throw new Error("Inventory row updates must target a data row, not the header row.");
  }

  const config = getGoogleSheetsConfig();
  const updateValues = inventoryUpdateToSheetValues(
    {
      ...update,
      quantity: update.quantity === undefined ? undefined : Math.max(0, Math.trunc(update.quantity))
    },
    snapshot.headers
  );

  if (updateValues.length === 0) {
    return;
  }

  await client.spreadsheets.values.batchUpdate({
    spreadsheetId: config.spreadsheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data: updateValues.map((item) => {
        const columnLetter = getColumnLetter(item.columnIndex);

        return {
          range: `${quoteSheetName(config.sheetName)}!${columnLetter}${rowNumber}`,
          values: [[item.value]]
        };
      })
    }
  });
}

async function appendInventoryItemWithClient(
  client: GoogleSheetsClient,
  snapshot: InventorySheetSnapshot,
  item: CardInventoryItem
) {
  const config = getGoogleSheetsConfig();
  const lastColumnLetter = getColumnLetter(snapshot.headers.length - 1);

  await client.spreadsheets.values.append({
    spreadsheetId: config.spreadsheetId,
    range: `${quoteSheetName(config.sheetName)}!A:${lastColumnLetter}`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: [inventoryItemToSheetRow(item, snapshot.headers)]
    }
  });
}

function normalizeKey(value: string) {
  return value.trim().toLowerCase();
}
