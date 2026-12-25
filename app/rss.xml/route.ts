import { readPetState } from "../lib/pet-db";
import { buildRss } from "../lib/rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 公开 RSS：只有学习日志（访客本来就能看），不含聊天与宠物数据。
export async function GET(): Promise<Response> {
  const state = await readPetState(false).catch(() => null);
  const xml = buildRss(state?.logs ?? []);
  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600, s-maxage=600",
    },
  });
}
