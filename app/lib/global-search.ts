// 全站搜索：日志 / 项目 / 卡点 / 课程 / 徽章一处直达。
// 纯函数索引与匹配，数据来自共用 State 与静态项目清单，不编造。

export type SearchKind = "log" | "project" | "mistake" | "course" | "badge";
export type SearchPage = "home" | "projects" | "log" | "about";

export interface SearchItem {
  kind: SearchKind;
  title: string;
  sub: string;
  body: string;
  page: SearchPage;
  anchor?: string;
  projectId?: string;
}

export const SEARCH_KIND_LABEL: Record<SearchKind, string> = {
  log: "学习日志",
  project: "项目",
  mistake: "错题卡点",
  course: "课程",
  badge: "成就徽章",
};

interface LogLike { id: number; date: string; title: string; body: string; tags: string; checkText: string }
interface PlanLike { date: string; label: string; title: string; tags: string[]; body: string; check: string }
interface MistakeLike { id: number; title: string; detail: string; solution: string; tags: string; status: string }
interface CourseLike { id: number; title: string; provider: string; progress: number; note: string }
interface BadgeLike { id: string; name: string; desc: string; unlocked: boolean }
export interface ProjectLike { id: string; name: string; status: string; intro: string; stack: readonly string[]; highlights?: readonly string[] }

export function buildSearchIndex(input: {
  logs: LogLike[];
  planNotes: PlanLike[];
  mistakes: MistakeLike[];
  courses: CourseLike[];
  badges: BadgeLike[];
  projects: ProjectLike[];
}): SearchItem[] {
  const items: SearchItem[] = [];
  const realDates = new Set(input.logs.map((l) => l.date));
  for (const l of input.logs) {
    items.push({
      kind: "log", title: l.title, sub: `${l.date}${l.tags ? ` · ${l.tags}` : ""}`,
      body: `${l.body} ${l.checkText} ${l.tags}`, page: "log", anchor: `log-${l.id}`,
    });
  }
  for (const n of input.planNotes) {
    if (realDates.has(n.date)) continue; // 真实日志已替代同日计划
    items.push({
      kind: "log", title: n.title, sub: `${n.label} · 计划${n.tags.length ? ` · ${n.tags.join(" / ")}` : ""}`,
      body: `${n.body} ${n.check} ${n.tags.join(" ")}`, page: "log", anchor: `plan-${n.date}`,
    });
  }
  for (const p of input.projects) {
    items.push({
      kind: "project", title: p.name, sub: p.status,
      body: `${p.intro} ${p.stack.join(" ")} ${(p.highlights ?? []).join(" ")}`,
      page: "projects", projectId: p.id,
    });
  }
  for (const m of input.mistakes) {
    items.push({
      kind: "mistake", title: m.title,
      sub: `${m.status === "resolved" ? "已解决" : "待解决"}${m.tags ? ` · ${m.tags}` : ""}`,
      body: `${m.detail} ${m.solution} ${m.tags}`, page: "log", anchor: `mistake-${m.id}`,
    });
  }
  for (const c of input.courses) {
    items.push({
      kind: "course", title: c.title, sub: `${c.provider} · 进度 ${c.progress}%`,
      body: `${c.provider} ${c.note}`, page: "log", anchor: `course-${c.id}`,
    });
  }
  for (const b of input.badges) {
    items.push({
      kind: "badge", title: b.name, sub: b.unlocked ? "已解锁" : "未解锁",
      body: b.desc, page: "about", anchor: `badge-${b.id}`,
    });
  }
  return items;
}

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** 多关键词 AND 匹配；标题命中权重最高，其次副标题，最后正文。 */
export function searchItems(items: SearchItem[], query: string, limit = 30): SearchItem[] {
  const tokens = norm(query).split(" ").filter(Boolean);
  if (!tokens.length) return [];
  const scored: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    const title = norm(item.title);
    const sub = norm(item.sub);
    const body = norm(item.body);
    let score = 0;
    let ok = true;
    for (const t of tokens) {
      if (title === t) score += 100;
      else if (title.startsWith(t)) score += 60;
      else if (title.includes(t)) score += 40;
      else if (sub.includes(t)) score += 15;
      else if (body.includes(t)) score += 5;
      else { ok = false; break; }
    }
    if (ok) scored.push({ item, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title, "zh"))
    .slice(0, limit)
    .map((s) => s.item);
}
