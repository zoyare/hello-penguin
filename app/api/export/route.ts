import { isOwnerRequest } from "../../lib/pet-auth";
import { readPetState } from "../../lib/pet-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 数据导出备份：仅主人（PIN cookie / 同步密钥）可下载 JSON。
// 含日志/卡点/打卡/宠物概况/留言，不含任何密钥。
export async function GET(req: Request): Promise<Response> {
  if (!isOwnerRequest(req)) {
    return Response.json(
      { ok: false, code: "unauthorized", message: "数据导出只有主人能用，先解锁 PIN。" },
      { status: 401 },
    );
  }
  const state = await readPetState(true).catch(() => null);
  if (!state) {
    return Response.json({ ok: false, code: "unavailable", message: "数据暂时读不到，稍后再试。" }, { status: 503 });
  }
  const today = state.pet.today;
  const payload = {
    exportedAt: new Date().toISOString(),
    site: "Hello, Penguin",
    pet: {
      name: state.pet.name, level: state.pet.level, exp: state.pet.exp,
      coins: state.pet.coins, streak: state.pet.streak, totalCheckins: state.pet.totalCheckins,
    },
    checkins: state.checkins,
    logs: state.logs,
    mistakes: state.mistakes,
    messages: state.messages,
    stats: state.stats,
  };
  if (new URL(req.url).searchParams.get("format") === "md") {
    const md = [
      "# Hello, Penguin 数据备份", "", `导出时间：${payload.exportedAt}`, "",
      `## Pengu`, `- 等级 Lv.${payload.pet.level} · 金币 ${payload.pet.coins} · 累计打卡 ${payload.pet.totalCheckins} 天`, "",
      "## 打卡", ...(payload.checkins.length ? payload.checkins.map((d: string) => `- ${d}`) : ["- 暂无"]), "",
      "## 学习日志",
      ...(payload.logs.length ? payload.logs.flatMap((l: {date:string;title:string;tags:string;body:string}) => [`### ${l.date}《${l.title}》`, l.tags ? `标签：${l.tags}` : "", "", l.body, ""]) : ["暂无日志。"]),
      "## 错题卡点",
      ...(payload.mistakes.length ? payload.mistakes.map((m: {title:string;status:string}) => `- [${m.status === "open" ? " " : "x"}] ${m.title}`) : ["- 暂无"]),
    ].join("\n");
    return new Response(md, { headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="hello-penguin-backup-${today}.md"`,
      "Cache-Control": "no-store",
    }});
  }
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="hello-penguin-backup-${today}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
