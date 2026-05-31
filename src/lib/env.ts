export const envKeys = [
  "APP_AUTH_PASSWORD",
  "GOOGLE_SHEETS_SPREADSHEET_ID",
  "GOOGLE_SHEETS_CLIENT_EMAIL",
  "GOOGLE_SHEETS_PRIVATE_KEY",
  "GOOGLE_SHEETS_SHEET_NAME",
  "POKEMON_TCG_API_KEY"
] as const;

export type EnvKey = (typeof envKeys)[number];

export function getOptionalServerEnv(key: EnvKey) {
  return process.env[key] ?? "";
}

export function getRequiredServerEnv(key: EnvKey) {
  const value = getOptionalServerEnv(key);

  if (!value.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}
