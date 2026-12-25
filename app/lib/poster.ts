// 每周学习海报数据汇总：只用真实状态数据，不编造。
export interface WeekStats {
  start: string; end: string;
  checkinDays: number; logCount: number; logTitles: string[];
  badgesUnlocked: number; badgesThisWeek: string[];
  coins: number; streak: number; level: number;
}
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function weekStats(input: {
  today: string; checkins: string[];
  logs: { date: string; title: string }[];
  badges: { name: string; unlocked: boolean; unlockedAt?: string }[];
  coins: number; streak: number; level: number;
}): WeekStats {
  const end = input.today;
  const start = addDays(end, -6);
  const inWeek = (d: string) => d >= start && d <= end;
  const logs = input.logs.filter((l) => inWeek(l.date));
  return {
    start, end,
    checkinDays: input.checkins.filter(inWeek).length,
    logCount: logs.length,
    logTitles: logs.map((l) => l.title).slice(0, 4),
    badgesUnlocked: input.badges.filter((b) => b.unlocked).length,
    badgesThisWeek: input.badges.filter((b) => b.unlocked && inWeek(b.unlockedAt ?? "")).map((b) => b.name),
    coins: input.coins, streak: input.streak, level: input.level,
  };
}
