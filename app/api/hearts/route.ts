// 访客爱心（公开）：GET 读计数，POST 送一颗。
// 防刷：蜜罐 + IP 限流 + 设备哈希每日 5 颗/间隔 2 秒/全站每日上限（core 规则）。
// 只存设备标识的 SHA-256 哈希，不存原始标识与 IP。
import { createHash } from "node:crypto";
import { giveVisitorHeart, readPetState } from "../../lib/pet-db";
import { RateLimiter } from "../../lib/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ipLimiter = new RateLimiter(30, 60 * 60 * 1000); // 每 IP 每小时最多 30 次尝试

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}
function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
}

export async function GET(): Promise<Response> {
  try {
    const state = await readPetState(false);
    return json({ ok: true, hearts: state.hearts });
  } catch {
    return json({ ok: false, message: "爱心计数暂时读不到。" }, 503);
  }
}

export async function POST(req: Request): Promise<Response> {
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ ok: false, message: "请求格式不正确。" }, 400); }
  if (typeof body.website === "string" && body.website) return json({ ok: false, message: "已拦截。" }, 400); // 蜜罐
  const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
  if (deviceId.length < 8 || deviceId.length > 80) return json({ ok: false, message: "设备标识不正确。" }, 400);
  if (!ipLimiter.allow(clientIp(req))) return json({ ok: false, message: "送爱心太频繁啦，过一会儿再来 ❤️" }, 429);
  const deviceHash = createHash("sha256").update(deviceId).digest("hex").slice(0, 32);
  try {
    const result = await giveVisitorHeart(deviceHash);
    return json({ ok: result.ok, message: result.message, hearts: { total: result.total, today: result.todayCount }, remaining: result.remaining }, result.ok ? 200 : 429);
  } catch {
    return json({ ok: false, message: "爱心暂时送不出去，请稍后再试。" }, 503);
  }
}
