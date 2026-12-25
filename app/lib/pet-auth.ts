// 主人 PIN / 同步密钥鉴权。密钥只从服务端 env 读取，绝不下发浏览器。
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "hp_owner";
export const OWNER_COOKIE_MAX_AGE = 90 * 24 * 60 * 60; // 90 天记住设备

export function envValue(name: string): string {
  return (process.env[name] ?? "").trim();
}
export function supabaseUrl(): string {
  return envValue("SUPABASE_URL") || envValue("NEXT_PUBLIC_SUPABASE_URL");
}
export function serviceRoleKey(): string {
  return envValue("SUPABASE_SERVICE_ROLE_KEY") || envValue("SUPABASE_SECRET_KEY");
}
export function publishableKey(): string {
  return envValue("SUPABASE_PUBLISHABLE_KEY")
    || envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY")
    || envValue("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
}
function ownerPin(): string { return envValue("PET_OWNER_PIN"); }
function syncSecret(): string { return envValue("PET_SYNC_SECRET"); }
function cookieSecret(): string { return envValue("PET_COOKIE_SECRET") || syncSecret(); }

export function configStatus(): { writeConfigured: boolean; authConfigured: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!supabaseUrl()) missing.push("SUPABASE_URL");
  if (!serviceRoleKey()) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!ownerPin()) missing.push("PET_OWNER_PIN");
  if (!syncSecret()) missing.push("PET_SYNC_SECRET");
  const authConfigured = Boolean(ownerPin() && cookieSecret());
  const writeConfigured = Boolean(supabaseUrl() && serviceRoleKey() && (authConfigured || syncSecret()));
  return { writeConfigured, authConfigured, missing };
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}
export function secretEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  return timingSafeEqual(digest(a), digest(b));
}
export function verifyOwnerPin(pin: string): boolean {
  const expected = ownerPin();
  return Boolean(expected) && secretEquals(pin, expected);
}
export function verifySyncSecret(req: Request): boolean {
  const expected = syncSecret();
  const given = req.headers.get("x-pet-sync-secret") ?? "";
  return Boolean(expected) && secretEquals(given, expected);
}

function sign(payload: string): string {
  return createHmac("sha256", cookieSecret()).update(payload).digest("base64url");
}
export function createOwnerCookieValue(now = Date.now()): string {
  const exp = Math.floor(now / 1000) + OWNER_COOKIE_MAX_AGE;
  const payload = `v1.${exp}`;
  return `${payload}.${sign(payload)}`;
}
export function verifyOwnerCookieValue(value: string | undefined | null, now = Date.now()): boolean {
  if (!value || !cookieSecret()) return false;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp <= Math.floor(now / 1000)) return false;
  const expected = sign(`v1.${parts[1]}`);
  const a = Buffer.from(parts[2] ?? "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function cookieFromRequest(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      try { return decodeURIComponent(rest.join("=")); } catch { return rest.join("="); }
    }
  }
  return null;
}
export function isOwnerRequest(req: Request): boolean {
  return verifySyncSecret(req) || verifyOwnerCookieValue(cookieFromRequest(req, OWNER_COOKIE));
}
export function ownerCookieHeader(value: string): string {
  return `${OWNER_COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${OWNER_COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`;
}

/* PIN 限流：单实例内存计数（serverless 多实例下是尽力而为，配合失败延迟）。 */
const failures = new Map<string, { count: number; resetAt: number }>();
export function pinRateLimited(ip: string, now = Date.now()): boolean {
  const row = failures.get(ip);
  return Boolean(row && row.resetAt > now && row.count >= 5);
}
export function recordPinFailure(ip: string, now = Date.now()): void {
  const row = failures.get(ip);
  if (!row || row.resetAt <= now) failures.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  else row.count += 1;
}
export function clearPinFailures(ip: string): void { failures.delete(ip); }
export function requestIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim()
    || req.headers.get("x-real-ip")
    || "unknown";
}
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
