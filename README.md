# Pokemon Card Tracker

A spreadsheet-first visual web app for tracking a personal Pokemon card collection.

The `Inventory` tab in Google Sheets is the source of truth for owned-card inventory. The existing `Pokedex` tab can stay as a checklist/reference sheet. The app reads and writes `Inventory`, then layers a visual binder, card detail editor, add-card flow, and set completion views on top. External card data comes from the Pokemon TCG API.

## Current Status

Phase 10 is complete.

Built so far:

- Next.js App Router with TypeScript and Tailwind CSS.
- Mobile-friendly app shell, navigation, loading states, empty states, and error states.
- Google Sheets service layer for inventory reads, row updates, quantity changes, and found-card appends.
- Separate `Inventory` sheet/tab for canonical app data, leaving `Pokedex` as a checklist/reference tab.
- Live `/collection` binder grid with search, filters, sorting, and graceful missing image placeholders.
- `/card/[cardId]` detail editor for quantity, favorite, for-trade, notes, image URL, and inventory fields.
- `/add` mark-found flow using Pokemon TCG API search.
- External Pokemon TCG service functions for card search, card-by-id, sets, cards-by-set, and variants.
- `/sets` and `/sets/[setId]` completion views with owned/missing states.
- Conservative variant support with manual override.
- Documentation and safety notes for setup, spreadsheet behavior, deployment, and troubleshooting.
- Simple password authentication with an HTTP-only session cookie.

Routes:

- `/login`
- `/collection`
- `/sets`
- `/sets/[setId]`
- `/card/[cardId]`
- `/add`
- `/settings`
- `/api/pokemon/cards`
- `/api/pokemon/cards/[cardId]`
- `/api/pokemon/cards/[cardId]/variants`
- `/api/pokemon/sets`
- `/api/pokemon/sets/[setId]/cards`
- `/api/inventory/found`
- `/api/inventory/[rowNumber]`
- `/api/auth/login`
- `/api/auth/logout`

## Important Safety Notes

- The app is protected by one shared app password from `APP_AUTH_PASSWORD`.
- Anyone with the app password can view and edit the collection.
- Treat `.env.local` as secret. It contains a Google service account private key.
- Never commit `.env.local`, service account JSON files, or private keys.
- Back up or duplicate the spreadsheet before testing write flows for the first time.
- Writes preserve existing row data as much as possible, but they still edit the sheet.
- Use a dedicated service account for this app rather than a personal Google account.
- Give the service account access only to the collection spreadsheet it needs.

## Local Setup

Install dependencies:

```bash
npm install
```

Copy the environment template:

```bash
cp .env.example .env.local
```

Fill in `.env.local`, then run:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Useful checks:

```bash
npm run typecheck
npm run build
```

The home route redirects to `/collection`.

## Environment Variables

| Variable | Required | Used for |
| --- | --- | --- |
| `APP_AUTH_PASSWORD` | Yes | The private password required to open the app. |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | Yes | The spreadsheet ID from the Google Sheets URL. |
| `GOOGLE_SHEETS_CLIENT_EMAIL` | Yes | The service account email. Share the sheet with this email. |
| `GOOGLE_SHEETS_PRIVATE_KEY` | Yes | The service account private key. Keep quoted with `\n` line breaks. |
| `GOOGLE_SHEETS_SHEET_NAME` | Yes | The app inventory worksheet/tab name, usually `Inventory`. |
| `POKEMON_TCG_API_KEY` | No | Optional key for higher Pokemon TCG API limits. |

Private key format:

```bash
GOOGLE_SHEETS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

Do not prefix these variables with `NEXT_PUBLIC_`; they must stay server-side.

## App Authentication

This app uses a simple shared password so it can stay private without adding user accounts or a database.

Add a strong password to `.env.local`:

```bash
APP_AUTH_PASSWORD=replace-with-a-long-private-password
```

Then restart the dev server. Visiting `/collection`, `/add`, `/sets`, `/settings`, or protected API routes will redirect to `/login` until you sign in.

How it works:

- The password is checked only on the server.
- A successful login sets an HTTP-only cookie named `pokemon_tracker_session`.
- Sessions last 14 days.
- Changing `APP_AUTH_PASSWORD` signs out existing sessions.
- The logout button clears the session cookie.

This is intentionally lightweight. If you later want multiple users, separate permissions, or Google sign-in, add a full auth provider in a later phase.

## Google Sheets Setup

This app uses a Google Cloud service account to read and write the spreadsheet.

Setup steps:

1. Create or choose a Google Cloud project.
2. Enable the Google Sheets API.
3. Create a service account.
4. Create a JSON key for that service account.
5. Copy `client_email` into `GOOGLE_SHEETS_CLIENT_EMAIL`.
6. Copy `private_key` into `GOOGLE_SHEETS_PRIVATE_KEY`, replacing real line breaks with `\n`.
7. Share the spreadsheet with the service account email.
8. Use Editor access if you want the app to update quantities or append rows.
9. Run `npm run setup:inventory-sheet` once to create the `Inventory` tab and canonical headers.

The service account is separate from your Google user. Sharing the sheet with your own email is not enough.

Official references:

- [Google service account keys](https://docs.cloud.google.com/iam/docs/keys-create-delete)
- [Google service account credentials](https://docs.cloud.google.com/iam/docs/service-account-creds)

## Inventory Sheet Setup

The app should point to the `Inventory` tab:

```bash
GOOGLE_SHEETS_SHEET_NAME=Inventory
```

The one-time setup command is:

```bash
npm run setup:inventory-sheet
```

By default, that script:

- Creates an `Inventory` tab if it does not exist.
- Writes the canonical app headers to row 1.
- Scans `Pokedex` for rows marked owned.
- Copies only owned rows that have a reliable `card_id` and are not already present.
- Leaves `Pokedex` untouched.

You can override the source and target tab names:

```bash
npm run setup:inventory-sheet -- Pokedex Inventory
```

## Spreadsheet Model

Expected app columns:

- `card_id`
- `name`
- `set_id`
- `set_name`
- `card_number`
- `variant`
- `quantity`
- `condition`
- `language`
- `location`
- `date_acquired`
- `notes`
- `image_url`
- `favorite`
- `for_trade`

The `Inventory` tab should have only the canonical app columns above. The app handles blank cells gracefully. If a write helper finds missing canonical columns, it appends those columns to the end of the header row instead of rewriting existing values.

Existing sheet aliases:

| App field | Accepted existing header alias |
| --- | --- |
| `name` | `Pokemon`, `Pokémon` |
| `card_number` | `No.`, `No`, `Number`, `#` |
| `variant` | `Card Type`, `Red Book - Card Type` |
| `notes` | `Notes` |

The `Pokedex` tab already had Pokédex-style checklist columns. It can stay intact as a checklist. Future app writes go to `Inventory`.

Ownership is based on `quantity`. A row with blank or `0` quantity is treated as not owned, even if it appears in the spreadsheet checklist.

## Spreadsheet Write Rules

- Prefer `card_id` as the primary identifier.
- Do not rely on name alone; many cards share the same name across sets.
- When marking a card as found, match on `card_id + variant + condition + language`.
- If the exact combination exists, increment `quantity`.
- If no exact combination exists, append a new row.
- Quantity is clamped at `0` or higher in edit flows.
- The row editor updates only supported inventory columns and preserves the rest of the row.

Before using `/add` heavily, test with one low-risk card and confirm the sheet row looks right.

## External Pokemon API Setup

The app uses the Pokemon TCG API for card search, images, sets, rarities, card numbers, and variant hints.

Local routes:

```text
GET /api/pokemon/cards?query=charizard
GET /api/pokemon/cards/base1-4
GET /api/pokemon/cards/base1-4/variants
GET /api/pokemon/sets?pageSize=24
GET /api/pokemon/sets/base1/cards?pageSize=24
```

External endpoints used:

```text
GET https://api.pokemontcg.io/v2/cards
GET https://api.pokemontcg.io/v2/cards/<id>
GET https://api.pokemontcg.io/v2/sets
```

An API key is optional, but recommended for higher rate limits. If `POKEMON_TCG_API_KEY` is set, the server sends it in the `X-Api-Key` header. The key is never sent to browser code.

Official references:

- [Pokemon TCG API overview](https://docs.pokemontcg.io/)
- [Pokemon TCG API authentication](https://docs.pokemontcg.io/getting-started/authentication/)

## Variant Behavior

The app intentionally keeps the saved variant vocabulary simple:

- `normal`
- `holo`
- `reverse holo`
- `promo`
- `other`

External variant data is best-effort. Pokemon TCG API price keys and rarity are used to infer richer hints, but manual entry is always available in `/add`.

Variant detail fields:

- `value`: simple spreadsheet value unless manually overridden.
- `label`: display label from the API or app.
- `source`: where the hint came from.
- `confidence`: `high`, `medium`, or `low`.
- `rawName`: original external name when available.
- `note`: guidance when data is incomplete or edition-specific.

Manual variant override wins over the dropdown value.

## App Pages

### `/collection`

Reads Google Sheets inventory and displays a responsive binder grid.

The binder defaults to owned cards only. Use the Show menu and choose `All spreadsheet rows` when you want to audit older checklist rows or cards that are not marked owned yet.

Features:

- Search by name, number, set, variant, condition, location, or notes.
- Filter by set, variant, condition, ownership, favorite, or for-trade.
- Sort by set, card number, name, or date acquired.
- Load more cards in batches for larger sheets.
- Clean placeholders for missing images.

### `/card/[cardId]`

Loads all rows matching a `card_id`. Existing rows without `card_id` can still open through row fallback URLs such as `/card/row-2`.

Editable fields:

- Name, set, card number, variant, condition, language, location, date acquired, notes, image URL.
- Quantity, favorite, and for-trade.

### `/add`

Searches the external Pokemon TCG API, lets you choose the exact card, then saves a found card to Google Sheets.

Save behavior:

- Exact match: increment quantity.
- New combination: append a row.

### `/sets`

Groups inventory rows by set and estimates completion where external set totals are available.

### `/sets/[setId]`

Loads all cards in an external set, marks owned cards from your spreadsheet, and shows missing cards as faded binder slots.

Matching behavior:

- Prefer exact `card_id`.
- Fall back to `set_id` or `set_name` plus `card_number`.

## Service Layers

Google Sheets services live in `src/lib/google-sheets`.

```ts
import {
  appendNewInventoryRow,
  markCardAsFound,
  readInventoryRows,
  readInventorySheet,
  updateInventoryQuantity,
  updateInventoryRow
} from "@/lib/google-sheets";
```

Pokemon TCG services live in `src/lib/pokemon-tcg`.

```ts
import {
  getCardById,
  getCardsBySet,
  getCardVariantDetails,
  getCardVariants,
  getSets,
  searchCards
} from "@/lib/pokemon-tcg";
```

Shared variant helpers live in `src/lib/card-variants.ts`.

## Error Handling And Troubleshooting

### Missing environment variables

Symptom:

```text
Missing required Google Sheets environment variable...
```

Fix:

- Confirm `.env.local` exists in the project root.
- Confirm all required `GOOGLE_SHEETS_*` values are filled in.
- Restart `npm run dev` after changing environment variables.

### Google Sheets permission errors

Symptom:

```text
The Google service account may not have access to this spreadsheet.
```

Fix:

- Copy `GOOGLE_SHEETS_CLIENT_EMAIL`.
- Open the Google Sheet.
- Click Share.
- Add the service account email.
- Use Editor permission for writes.

### Invalid private key errors

Symptom:

```text
Check GOOGLE_SHEETS_CLIENT_EMAIL and GOOGLE_SHEETS_PRIVATE_KEY.
```

Fix:

- Keep the private key wrapped in quotes.
- Replace real line breaks with `\n`.
- Include the full `-----BEGIN PRIVATE KEY-----` and `-----END PRIVATE KEY-----` text.
- If in doubt, create a new JSON key and copy again.

### Sheet not found or range errors

Fix:

- Confirm `GOOGLE_SHEETS_SPREADSHEET_ID` is only the ID, not the full URL.
- Confirm `GOOGLE_SHEETS_SHEET_NAME` exactly matches the tab name, including spaces and capitalization.
- Run `npm run setup:inventory-sheet` if the `Inventory` tab does not exist yet.
- Confirm the spreadsheet has not been moved or deleted.

### Pokemon TCG API failures

Fix:

- If search works sometimes but fails under repeated use, add `POKEMON_TCG_API_KEY`.
- If you set a key and get auth errors, confirm the key value and restart the dev server.
- If image URLs are missing or broken, the app shows placeholders and keeps working.

### Empty collection or set pages

Fix:

- Make sure the `Inventory` tab has a header row.
- Confirm `GOOGLE_SHEETS_SHEET_NAME=Inventory`.
- Add `set_id` where possible for better set completion.
- Use `/add` for future rows so `card_id`, `set_id`, and `image_url` are populated automatically.

### Login page says setup is needed

Fix:

- Add `APP_AUTH_PASSWORD` to `.env.local`.
- Restart `npm run dev` after changing `.env.local`.
- In Vercel or another host, add `APP_AUTH_PASSWORD` to production environment variables and redeploy.

## Deployment Notes

Vercel is the simplest deployment target for a Next.js app.

Recommended approach for private use:

1. Push the project to a private Git repository.
2. Import the project into Vercel.
3. Add the same environment variables in Vercel Project Settings, including `APP_AUTH_PASSWORD`.
4. Deploy.
5. Open `/login`, sign in, then verify `/collection` reads from Google Sheets.
6. Add your custom domain or subdomain after the protected login works.

You can still add Vercel deployment protection on top of the in-app password if you want another private-access layer.

Environment variables should be configured in the hosting provider, not committed to the repo. Vercel applies environment variable changes to new deployments, so redeploy after editing them.

Official references:

- [Next.js environment variables](https://nextjs.org/docs/14/pages/building-your-application/configuring/environment-variables)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)

## Project Structure

```text
src/
  app/
    (app)/
      collection/
      sets/
        [setId]/
      card/
        [cardId]/
      add/
      settings/
    api/
    login/
  components/
    add/
    auth/
    card/
    collection/
    sets/
    site/
    ui/
  lib/
    card-variants.ts
    google-sheets/
    pokemon-tcg/
  types/
```

## Next Phase

The app is ready for a private deployment test. Good next improvements would be richer card import/migration from the older `Pokedex` checklist, then optional multi-user sign-in later.
