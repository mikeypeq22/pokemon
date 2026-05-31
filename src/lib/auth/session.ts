export const authCookieName = "pokemon_tracker_session";

const sessionLengthDays = 14;
const encoder = new TextEncoder();

export function getAuthPassword() {
  return process.env.APP_AUTH_PASSWORD?.trim() ?? "";
}

export function isAuthConfigured() {
  return getAuthPassword().length > 0;
}

export function getReturnToPath(value: unknown) {
  const returnTo = String(value ?? "").trim();

  if (!returnTo || !returnTo.startsWith("/") || returnTo.startsWith("//")) {
    return "/collection";
  }

  return returnTo;
}

export async function verifyPassword(input: unknown) {
  const configuredPassword = getAuthPassword();
  const candidate = String(input ?? "");

  if (!configuredPassword) {
    return false;
  }

  return timingSafeEqual(candidate, configuredPassword);
}

export async function createSessionToken() {
  const secret = getAuthPassword();

  if (!secret) {
    throw new Error("Missing APP_AUTH_PASSWORD. Add it to .env.local before signing in.");
  }

  const expiresAt = Date.now() + sessionLengthDays * 24 * 60 * 60 * 1000;
  const signature = await signValue(String(expiresAt), secret);

  return {
    expiresAt,
    token: `${expiresAt}.${signature}`
  };
}

export async function verifySessionToken(token: string | undefined) {
  const secret = getAuthPassword();

  if (!secret || !token) {
    return false;
  }

  const [expiresAtRaw, signature] = token.split(".");
  const expiresAt = Number.parseInt(expiresAtRaw ?? "", 10);

  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() || !signature) {
    return false;
  }

  const expectedSignature = await signValue(String(expiresAt), secret);
  return timingSafeEqual(signature, expectedSignature);
}

async function signValue(value: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    {
      hash: "SHA-256",
      name: "HMAC"
    },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));

  return toHex(signature);
}

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(left: string, right: string) {
  if (left.length !== right.length) {
    return false;
  }

  let result = 0;

  for (let index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }

  return result === 0;
}
