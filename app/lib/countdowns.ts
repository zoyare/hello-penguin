// 重要日期倒计时：内置节点（与云端一致）+ 主人自定义，访客只看。
export interface CountdownItem { id: string; title: string; date: string; note: string; builtin: boolean }
export interface CountdownView extends CountdownItem { days: number; label: string }

export const BUILTIN_COUNTDOWNS: CountdownItem[] = [
  { id: "plan-start", title: "12 周计划开工", date: "2026-12-28", note: "Python 工程化第一周", builtin: true },
  { id: "two-week", title: "两周验收", date: "2027-01-10", note: "AI 小应用可演示 + GitHub + README", builtin: true },
  { id: "exam-score", title: "考研成绩公布（预计）", date: "2027-01-31", note: "预计 1 月底，以官方通知为准", builtin: true },
  { id: "rag-start", title: "RAG 主项目启动", date: "2027-02-08", note: "第 7 周：知识库问答主项目", builtin: true },
  { id: "plan-end", title: "计划收官 · 开始投递", date: "2027-03-21", note: "12 周结束，简历与实习投递", builtin: true },
  { id: "pengu-birthday", title: "Pengu 生日", date: "2026-12-25", note: "2026 年 12 月 25 日 20:00 出生", builtin: true },
];

export function normalizeCountdowns(raw: unknown): CountdownItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({
      id: typeof x.id === "string" ? x.id.slice(0, 40) : "",
      title: typeof x.title === "string" ? x.title.trim().slice(0, 40) : "",
      date: typeof x.date === "string" ? x.date : "",
      note: typeof x.note === "string" ? x.note.trim().slice(0, 80) : "",
      builtin: false,
    }))
    .filter((x) => x.id && x.title && /^\d{4}-\d{2}-\d{2}$/.test(x.date))
    .slice(0, 20);
}

function daysBetween(today: string, date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

export function countdownViews(custom: CountdownItem[], today: string): CountdownView[] {
  const items = [...BUILTIN_COUNTDOWNS, ...normalizeCountdowns(custom)].map((item) => {
    let date = item.date;
    // Pengu 生日每年循环：过了今年就倒数到下一年
    if (item.id === "pengu-birthday" && date < today) {
      const year = Number(today.slice(0, 4)) + (today.slice(5) > "12-25" ? 1 : 0);
      date = `${Math.max(year, 2027)}-12-25`;
    }
    const days = daysBetween(today, date);
    const label = days > 0 ? `还有 ${days} 天` : days === 0 ? "就是今天 🎉" : `已过 ${-days} 天`;
    return { ...item, date, days, label };
  });
  return items.sort((a, b) => (a.days < 0 ? 1 : 0) - (b.days < 0 ? 1 : 0) || Math.abs(a.days) - Math.abs(b.days));
}
