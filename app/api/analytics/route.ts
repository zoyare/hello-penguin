import { ANALYTICS_PAGES, incrementAnalytics, readAnalytics, type AnalyticsPage } from "../../lib/analytics";
import { isOwnerRequest } from "../../lib/pet-auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST：记录一次页面访问（只计数，不存 IP/UA）。GET：仅主人可见统计。
export async function POST(req: Request): Promise<Response> {
  let body: { page?: unknown };
  try { body = await req.json(); } catch { body = {}; }
  const page = body.page as AnalyticsPage;
  if (!ANALYTICS_PAGES.includes(page)) {
    return Response.json({ ok: false, code: "bad_page" }, { status: 400 });
  }
  const ok = await incrementAnalytics(page).catch(() => false);
  return Response.json({ ok });
}
export async function GET(req: Request): Promise<Response> {
  if (!isOwnerRequest(req)) {
    return Response.json({ ok: false, code: "unauthorized", message: "访问统计只有主人能看。" }, { status: 401 });
  }
  const data = await readAnalytics().catch(() => null);
  if (!data) return Response.json({ ok: false, code: "unavailable" }, { status: 503 });
  return Response.json({ ok: true, data }, { headers: { "Cache-Control": "no-store" } });
}
