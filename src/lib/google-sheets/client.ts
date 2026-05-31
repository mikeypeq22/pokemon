import { google } from "googleapis";
import type { sheets_v4 } from "googleapis";
import { getOptionalServerEnv } from "@/lib/env";

const GOOGLE_SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

export type GoogleSheetsConfig = {
  spreadsheetId: string;
  clientEmail: string;
  privateKey: string;
  sheetName: string;
};

export class GoogleSheetsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleSheetsConfigError";
  }
}

export class GoogleSheetsServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleSheetsServiceError";
  }
}

export function getGoogleSheetsConfig(): GoogleSheetsConfig {
  const spreadsheetId = getOptionalServerEnv("GOOGLE_SHEETS_SPREADSHEET_ID");
  const clientEmail = getOptionalServerEnv("GOOGLE_SHEETS_CLIENT_EMAIL");
  const privateKey = getOptionalServerEnv("GOOGLE_SHEETS_PRIVATE_KEY").replace(/\\n/g, "\n");
  const sheetName = getOptionalServerEnv("GOOGLE_SHEETS_SHEET_NAME");
  const missingKeys = [
    ["GOOGLE_SHEETS_SPREADSHEET_ID", spreadsheetId],
    ["GOOGLE_SHEETS_CLIENT_EMAIL", clientEmail],
    ["GOOGLE_SHEETS_PRIVATE_KEY", privateKey],
    ["GOOGLE_SHEETS_SHEET_NAME", sheetName]
  ]
    .filter(([, value]) => !value.trim())
    .map(([key]) => key);

  if (missingKeys.length > 0) {
    throw new GoogleSheetsConfigError(
      `Missing required Google Sheets environment variable${missingKeys.length === 1 ? "" : "s"}: ${missingKeys.join(", ")}.`
    );
  }

  return {
    spreadsheetId,
    clientEmail,
    privateKey,
    sheetName
  };
}

export function createGoogleSheetsClient() {
  const config = getGoogleSheetsConfig();
  const auth = new google.auth.JWT({
    email: config.clientEmail,
    key: config.privateKey,
    scopes: [GOOGLE_SHEETS_SCOPE]
  });

  return google.sheets({
    version: "v4",
    auth
  });
}

export function getReadableSheetsError(error: unknown, action: string) {
  if (error instanceof GoogleSheetsConfigError) {
    return error;
  }

  const apiError = error as {
    code?: number;
    message?: string;
    response?: {
      status?: number;
      data?: {
        error?: {
          message?: string;
        };
      };
    };
  };

  const status = apiError.response?.status ?? apiError.code;
  const apiMessage = apiError.response?.data?.error?.message ?? apiError.message;

  if (status === 403) {
    return new GoogleSheetsServiceError(
      `Could not ${action}. The Google service account may not have access to this spreadsheet. Share the sheet with GOOGLE_SHEETS_CLIENT_EMAIL and try again.`
    );
  }

  if (status === 401 || apiMessage?.toLowerCase().includes("invalid_grant")) {
    return new GoogleSheetsServiceError(
      `Could not ${action}. Check GOOGLE_SHEETS_CLIENT_EMAIL and GOOGLE_SHEETS_PRIVATE_KEY. If the key was copied from JSON, keep the private key wrapped in quotes and preserve \\n line breaks.`
    );
  }

  if (status === 400 && apiMessage?.toLowerCase().includes("range")) {
    return new GoogleSheetsServiceError(
      `Could not ${action}. Check GOOGLE_SHEETS_SHEET_NAME. It must match the spreadsheet tab name exactly.`
    );
  }

  if (status === 404) {
    return new GoogleSheetsServiceError(
      `Could not ${action}. Check GOOGLE_SHEETS_SPREADSHEET_ID and GOOGLE_SHEETS_SHEET_NAME.`
    );
  }

  if (status === 429) {
    return new GoogleSheetsServiceError(
      `Could not ${action}. Google Sheets rate limits were reached. Wait a minute and try again.`
    );
  }

  return new GoogleSheetsServiceError(`Could not ${action}.${apiMessage ? ` ${apiMessage}` : ""}`);
}

export type GoogleSheetsClient = sheets_v4.Sheets;
