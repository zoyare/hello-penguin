// 学习进度可视化：只用真实打卡/日志/统计推导，不编造技能水平。
export interface WeekProgress { week: number; start: string; end: string; checkins: number; logs: number; percent: number; state: "done" | "current" | "future" | "missed" }
export interface SkillAxis { label: string; value: number; basis: string }

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function weeklyProgress(planStart: string, checkins: string[], logs: { date: string }[], today: string): WeekProgress[] {
  const checked = new Set(checkins);
  return Array.from({ length: 12 }, (_, w) => {
    const start = addDays(planStart, w * 7), end = addDays(start, 6);
    let c = 0;
    for (let d = 0; d < 7; d++) if (checked.has(addDays(start, d))) c++;
    const l = logs.filter((x) => x.date >= start && x.date <= end).length;
    const percent = Math.min(100, Math.round((c / 7) * 100));
    const state = today > end ? (c >= 6 ? "done" : "missed") : today >= start ? "current" : "future";
    return { week: w + 1, start, end, checkins: c, logs: l, percent, state };
  });
}
export function overallProgress(weeks: WeekProgress[]): number {
  return Math.round(weeks.reduce((n, w) => n + w.checkins, 0) / 84 * 100);
}
const cap = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
export function skillRadar(input: {
  logs: { tags: string; title?: string; body?: string }[];
  stats?: { focusCount?: number; quizCorrect?: number };
  badges?: { unlocked: boolean }[];
  mistakes?: { status: string }[];
  totalCheckins?: number;
}): SkillAxis[] {
  const text = input.logs.map((l) => `${l.tags} ${l.title ?? ""} ${l.body ?? ""}`).join("\n").toLowerCase();
  const hits = (words: string[]) => words.reduce((n, w) => n + (text.split(w).length - 1), 0);
  const logCount = input.logs.length;
  const resolved = (input.mistakes ?? []).filter((m) => m.status === "resolved").length;
  const unlocked = (input.badges ?? []).filter((b) => b.unlocked).length;
  return [
    { label: "Python", value: cap(hits(["python"]) * 14 + logCount * 2), basis: "Python 相关日志" },
    { label: "FastAPI", value: cap(hits(["fastapi"]) * 16), basis: "FastAPI 相关日志" },
    { label: "AI / RAG", value: cap(hits(["rag", "大模型", "embedding", "prompt"]) * 12 + hits(["ai"]) * 4), basis: "AI/RAG 相关日志" },
    { label: "C++ 算法", value: cap(hits(["c++", "算法", "二分", "哈希"]) * 13 + resolved * 6), basis: "算法日志 + 已解决卡点" },
    { label: "工程化", value: cap(hits(["git", "github", "部署", "测试", "数据库", "sql"]) * 11 + unlocked * 3), basis: "工程日志 + 徽章" },
    { label: "复盘自测", value: cap(hits(["复盘"]) * 14 + (input.stats?.quizCorrect ?? 0) * 8 + (input.stats?.focusCount ?? 0) * 4 + (input.totalCheckins ?? 0)), basis: "复盘日志 + 自测/专注/打卡" },
  ];
}
