#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { google } = require("googleapis");

const INVENTORY_COLUMNS = [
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

const COLUMN_ALIASES = {
  name: ["pokemon", "pokémon"],
  card_number: ["no.", "no", "number", "#"],
  variant: ["card type", "red book - card type"],
  notes: ["notes"]
};

const sourceSheetName = process.argv[2] || "Pokedex";
const targetSheetName = process.argv[3] || "Inventory";
const cwd = process.cwd();
const env = loadEnvFile(path.join(cwd, ".env.local"));

async function main() {
  const config = getConfig();
  const sheets = createSheetsClient(config);

  await ensureSheetExists(sheets, config.spreadsheetId, targetSheetName);

  const sourceRows = await readValues(sheets, config.spreadsheetId, sourceSheetName);
  const sourceHeaders = normalizeHeaderRow(sourceRows[0] ?? []);
  const sourceItems = normalizeInventoryRows(sourceHeaders, sourceRows.slice(1));
  const ownedItems = sourceItems.filter((item) => item.quantity > 0);
  const targetRows = await readValues(sheets, config.spreadsheetId, targetSheetName);
  const targetHeaders = normalizeHeaderRow(targetRows[0] ?? []);
  const targetItems = normalizeInventoryRows(targetHeaders, targetRows.slice(1));
  const existingKeys = new Set(targetItems.map(createInventoryMatchKey));
  const rowsToCopy = ownedItems
    .filter((item) => item.cardId)
    .filter((item) => !existingKeys.has(createInventoryMatchKey(item)));

  await writeInventoryHeaders(sheets, config.spreadsheetId, targetSheetName);

  if (rowsToCopy.length > 0) {
    await appendInventoryRows(sheets, config.spreadsheetId, targetSheetName, rowsToCopy);
  }

  console.log(`Inventory sheet ready: ${targetSheetName}`);
  console.log(`Source sheet scanned: ${sourceSheetName}`);
  console.log(`Owned source rows found: ${ownedItems.length}`);
  console.log(`New rows copied: ${rowsToCopy.length}`);

  if (ownedItems.length > rowsToCopy.length) {
    console.log("Some owned rows were already present in Inventory or did not have card_id.");
  }
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(".env.local was not found. Copy .env.example to .env.local first.");
  }

  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .reduce((values, line) => {
      const trimmedLine = line.trim();

      if (!trimmedLine || trimmedLine.startsWith("#")) {
        return values;
      }

      const equalsIndex = trimmedLine.indexOf("=");

      if (equalsIndex === -1) {
        return values;
      }

      const key = trimmedLine.slice(0, equalsIndex);
      let value = trimmedLine.slice(equalsIndex + 1);

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      values[key] = value;
      return values;
    }, {});
}

function getConfig() {
  const spreadsheetId = env.GOOGLE_SHEETS_SPREADSHEET_ID || process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  const clientEmail = env.GOOGLE_SHEETS_CLIENT_EMAIL || process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
  const privateKey = (env.GOOGLE_SHEETS_PRIVATE_KEY || process.env.GOOGLE_SHEETS_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  const missing = [
    ["GOOGLE_SHEETS_SPREADSHEET_ID", spreadsheetId],
    ["GOOGLE_SHEETS_CLIENT_EMAIL", clientEmail],
    ["GOOGLE_SHEETS_PRIVATE_KEY", privateKey]
  ].filter(([, value]) => !String(value || "").trim());

  if (missing.length > 0) {
    throw new Error(`Missing required environment variable(s): ${missing.map(([key]) => key).join(", ")}`);
  }

  return {
    spreadsheetId,
    clientEmail,
    privateKey
  };
}

function createSheetsClient(config) {
  const auth = new google.auth.JWT({
    email: config.clientEmail,
    key: config.privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  });

  return google.sheets({
    version: "v4",
    auth
  });
}

async function ensureSheetExists(sheets, spreadsheetId, sheetName) {
  const spreadsheet = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "sheets.properties.title"
  });
  const exists = spreadsheet.data.sheets?.some((sheet) => sheet.properties?.title === sheetName);

  if (exists) {
    return;
  }

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          addSheet: {
            properties: {
              title: sheetName
            }
          }
        }
      ]
    }
  });
}

async function readValues(sheets, spreadsheetId, sheetName) {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `${quoteSheetName(sheetName)}!A:ZZ`
    });

    return response.data.values ?? [];
  } catch (error) {
    const status = error.response?.status ?? error.code;

    if (status === 400 || status === 404) {
      return [];
    }

    throw error;
  }
}

async function writeInventoryHeaders(sheets, spreadsheetId, sheetName) {
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${quoteSheetName(sheetName)}!A1:${getColumnLetter(INVENTORY_COLUMNS.length - 1)}1`,
    valueInputOption: "RAW",
    requestBody: {
      values: [INVENTORY_COLUMNS]
    }
  });
}

async function appendInventoryRows(sheets, spreadsheetId, sheetName, items) {
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${quoteSheetName(sheetName)}!A:${getColumnLetter(INVENTORY_COLUMNS.length - 1)}`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: items.map(inventoryItemToSheetRow)
    }
  });
}

function normalizeInventoryRows(headers, rows) {
  const headerMap = createHeaderMap(headers);

  return rows
    .filter((row) => row.some((cell) => String(cell ?? "").trim()))
    .map((row) => ({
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
      forTrade: normalizeBoolean(getCell(row, headerMap, "for_trade"))
    }));
}

function createHeaderMap(headers) {
  const normalizedHeaders = headers.map(normalizeHeaderName);
  const headerMap = {};

  INVENTORY_COLUMNS.forEach((columnName) => {
    const aliases = COLUMN_ALIASES[columnName] ?? [];
    const exactIndexes = getHeaderIndexes(normalizedHeaders, [columnName]);
    const aliasIndexes = getHeaderIndexes(normalizedHeaders, aliases);
    const preferredCanonicalIndex = exactIndexes.at(-1);

    headerMap[columnName] = [
      ...(preferredCanonicalIndex === undefined ? [] : [preferredCanonicalIndex]),
      ...aliasIndexes,
      ...exactIndexes.slice(0, -1)
    ];
  });

  return headerMap;
}

function normalizeHeaderRow(row) {
  return row.map((cell) => String(cell ?? "").trim());
}

function normalizeHeaderName(value) {
  return String(value ?? "").trim().toLowerCase();
}

function getHeaderIndexes(headers, names) {
  return headers.reduce((indexes, header, index) => {
    if (names.includes(header)) {
      indexes.push(index);
    }

    return indexes;
  }, []);
}

function getCell(row, headerMap, column) {
  const columnIndexes = headerMap[column] ?? [];

  for (const columnIndex of columnIndexes) {
    const value = String(row[columnIndex] ?? "").trim();

    if (value) {
      return value;
    }
  }

  return "";
}

function inventoryItemToSheetRow(item) {
  return [
    item.cardId,
    item.name,
    item.setId,
    item.setName,
    item.cardNumber,
    item.variant,
    item.quantity,
    item.condition,
    item.language,
    item.location,
    item.dateAcquired,
    item.notes,
    item.imageUrl,
    item.favorite ? "TRUE" : "FALSE",
    item.forTrade ? "TRUE" : "FALSE"
  ];
}

function createInventoryMatchKey(item) {
  return [item.cardId, item.variant, item.condition, item.language]
    .map((value) => String(value ?? "").trim().toLowerCase())
    .join("|");
}

function normalizeQuantity(value) {
  const quantity = Number.parseInt(String(value ?? "").trim(), 10);

  return Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
}

function normalizeBoolean(value) {
  return ["true", "yes", "y", "1", "favorite", "for trade"].includes(
    String(value ?? "").trim().toLowerCase()
  );
}

function quoteSheetName(sheetName) {
  return `'${sheetName.replaceAll("'", "''")}'`;
}

function getColumnLetter(columnIndex) {
  let index = columnIndex + 1;
  let columnLetter = "";

  while (index > 0) {
    const remainder = (index - 1) % 26;
    columnLetter = String.fromCharCode(65 + remainder) + columnLetter;
    index = Math.floor((index - 1) / 26);
  }

  return columnLetter;
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
