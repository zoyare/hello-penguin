// 访问统计（隐私友好）：只存页面计数与日期分布，不存 IP/UA/访客标识。
// 数据放 Supabase pet_state 独立行 zoyare-analytics，主人 Cookie 才能读。
import { serviceRoleKey, supabaseUrl } from "./pet-auth.ts";

export const ANALYTICS_PAGES = ["home", "projects", "log", "about"] as const;
export type AnalyticsPage = (typeof ANALYTICS_PAGES)[number];
export interface AnalyticsData {
  total: number;
  pages: Record<AnalyticsPage, number>;
  days: Record<string, number>;
  updatedAt: string;
}
export function emptyAnalytics(): AnalyticsData {
  return { total: 0, pages: { home: 0, projects: 0, log: 0, about: 0 }, days: {}, updatedAt: "" };
}
export function normalizeAnalytics(raw: unknown): AnalyticsData {
  const a = emptyAnalytics();
  if (!raw || typeof raw !== "object") return a;
  const r = raw as Record<string, unknown>;
  a.total = Math.max(0, Math.floor(Number(r.total) || 0));
  const pages = (r.pages ?? {}) as Record<string, unknown>;
  for (const p of ANALYTICS_PAGES) a.pages[p] = Math.max(0, Math.floor(Number(pages[p]) || 0));
  const days = (r.days ?? {}) as Record<string, unknown>;
  for (const [d, n] of Object.entries(days)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) a.days[d] = Math.max(0, Math.floor(Number(n) || 0));
  }
  a.updatedAt = typeof r.updatedAt === "string" ? r.updatedAt : "";
  return a;
}
export function recordView(a: AnalyticsData, page: AnalyticsPage, day: string): AnalyticsData {
  const next = normalizeAnalytics(JSON.parse(JSON.stringify(a)));
  next.total += 1;
  next.pages[page] += 1;
  next.days[day] = (next.days[day] ?? 0) + 1;
  // 只保留最近 90 天分布
  const keys = Object.keys(next.days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 90))) delete next.days[k];
  next.updatedAt = new Date().toISOString();
  return next;
}
export function shanghaiDay(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date(now));
}

function headers(key: string, extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { apikey: key, "Content-Type": "application/json", ...extra };
  if (!key.startsWith("sb_")) h.Authorization = `Bearer ${key}`;
  return h;
}
async function readRow(key: string): Promise<{ state: unknown; updated_at: string | null } | null> {
  const res = await fetch(`${supabaseUrl().replace(/\/$/, "")}/rest/v1/pet_state?id=eq.zoyare-analytics&select=state,updated_at`, {
    headers: headers(key), cache: "no-store",
  });
  if (!res.ok) throw new Error("analytics_read_failed");
  const rows = await res.json();
  return rows[0] ?? null;
}
export async function readAnalytics(): Promise<AnalyticsData> {
  const key = serviceRoleKey();
  if (!supabaseUrl() || !key) return emptyAnalytics();
  const row = await readRow(key);
  return normalizeAnalytics(row?.state);
}
export async function incrementAnalytics(page: AnalyticsPage): Promise<boolean> {
  const key = serviceRoleKey();
  if (!supabaseUrl() || !key) return false;
  const base = supabaseUrl().replace(/\/$/, "");
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await readRow(key);
    const next = recordView(normalizeAnalytics(row?.state), page, shanghaiDay());
    const nowIso = new Date().toISOString();
    let res: Response;
    if (!row) {
      res = await fetch(`${base}/rest/v1/pet_state?select=id`, {
        method: "POST", headers: headers(key, { Prefer: "return=representation" }),
        body: JSON.stringify({ id: "zoyare-analytics", state: next, updated_at: nowIso }),
      });
    } else {
      const q = row.updated_at
        ? `pet_state?id=eq.zoyare-analytics&updated_at=eq.${encodeURIComponent(row.updated_at)}&select=id`
        : "pet_state?id=eq.zoyare-analytics&select=id";
      res = await fetch(`${base}/rest/v1/${q}`, {
        method: "PATCH", headers: headers(key, { Prefer: "return=representation" }),
        body: JSON.stringify({ state: next, updated_at: nowIso }),
      });
    }
    if (!res.ok) return false;
    const rows = await res.json().catch(() => []);
    if (Array.isArray(rows) && rows.length > 0) return true;
    // CAS 未命中：重读重试
  }
  return false;
}
