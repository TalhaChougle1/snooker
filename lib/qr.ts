import { createHmac, createHash, randomBytes, timingSafeEqual } from "crypto";

const secret = () => process.env.SESSION_SECRET ?? process.env.QR_TOKEN_SECRET ?? "development-qr-secret-change-me";

export function qrTokenSecret(tableId: string, nonce: string) {
  return { tableId, nonce, issuedAt: Date.now() };
}

export function signQrToken(tableId: string): { token: string; nonce: string } {
  const nonce = randomBytes(24).toString("base64url");
  const payload = Buffer.from(JSON.stringify(qrTokenSecret(tableId, nonce))).toString("base64url");
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return { token: `${payload}.${signature}`, nonce };
}

export function verifyQrToken(token: string): { tableId: string; nonce: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { tableId?: string; nonce?: string };
    if (!parsed.tableId || !parsed.nonce) return null;
    return { tableId: parsed.tableId, nonce: parsed.nonce };
  } catch {
    return null;
  }
}

export function hashQrToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isValidQrTokenShape(token: string): boolean {
  return typeof token === "string" && token.length >= 40 && token.length <= 512;
}

const publicWindows = new Map<string, { count: number; start: number }>();
export function checkPublicQrRateLimit(key: string, limit = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const row = publicWindows.get(key);
  if (!row || now - row.start > windowMs) {
    publicWindows.set(key, { count: 1, start: now });
    return true;
  }
  if (row.count >= limit) return false;
  row.count++;
  return true;
}

export function resetPublicQrRateLimit(key: string): void {
  publicWindows.delete(key);
}

