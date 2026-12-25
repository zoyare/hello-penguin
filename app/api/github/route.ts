// GitHub 公开动态接口（访客可看）：服务端缓存 1 小时，失败回退旧数据。
import { getGithubActivity } from "../../lib/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const data = await getGithubActivity();
  return new Response(JSON.stringify({ ok: true, data }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
