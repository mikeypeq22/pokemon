declare namespace NodeJS {
  interface ProcessEnv {
    GOOGLE_SHEETS_SPREADSHEET_ID?: string;
    GOOGLE_SHEETS_CLIENT_EMAIL?: string;
    GOOGLE_SHEETS_PRIVATE_KEY?: string;
    GOOGLE_SHEETS_SHEET_NAME?: string;
    POKEMON_TCG_API_KEY?: string;
  }
}
