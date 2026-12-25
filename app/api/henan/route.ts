// 河南队赛程比分接口（访客可看）：服务端缓存 6 小时，失败回退旧数据。
import { getHenanData } from "../../lib/henan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const data = await getHenanData();
  return new Response(JSON.stringify({ ok: true, data }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400",
    },
  });
}
