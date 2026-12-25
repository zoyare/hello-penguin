// 成就徽章共享判定模块：正式版与 Muse 云端版共用同一套定义/规则，
// 避免两边徽章墙不一致。纯函数，不读 env、不访问网络。
// 数据来源是共用 Store：打卡日期、学习日志、Pengu 等级、
// 自测答对累计（stats.quizCorrect）、专注完成累计（stats.focusCount）。
// 解锁记录存 Store.badges（id -> 解锁日期），防重复庆祝；
// 能从历史数据推导的解锁日期（打卡/日志类）优先用推导值。

export interface BadgeMetrics {
  checkins: string[]; // YYYY-MM-DD 数组
  logDates: string[]; // 学习日志日期数组
  level: number;
  quizCorrect: number;
  focusCount: number;
}

export interface BadgeView {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  unlocked: boolean;
  progress: number;
  goal: number;
  unlockedAt?: string;
}

interface BadgeDef {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  goal: number;
  value: (m: BadgeMetrics) => number;
  /** 从历史数据推导解锁日期（能推导才返回）。 */
  derivedDate?: (m: BadgeMetrics) => string | undefined;
}

function sortedDates(dates: string[]): string[] {
  return [...new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
}
function addDaysStr(dateStr: string, n: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** 历史最长连续打卡天数，以及首次达到 goal 天连续的日期。 */
export function maxStreakInfo(dates: string[]): { max: number; reachedAt: (goal: number) => string | undefined } {
  const sorted = sortedDates(dates);
  let max = 0;
  let run = 0;
  let prev = "";
  const reached = new Map<number, string>();
  for (const d of sorted) {
    run = prev && addDaysStr(prev, 1) === d ? run + 1 : 1;
    prev = d;
    if (run > max) max = run;
    if (!reached.has(run)) reached.set(run, d);
  }
  return {
    max,
    reachedAt: (goal) => {
      for (let g = goal; g <= max; g++) {
        const at = reached.get(g);
        if (at) return at;
      }
      return undefined;
    },
  };
}

export const BADGE_DEFS: BadgeDef[] = [
  { id: "first-checkin", name: "初次打卡", emoji: "🐣", desc: "完成第一次学习打卡", goal: 1,
    value: (m) => sortedDates(m.checkins).length,
    derivedDate: (m) => sortedDates(m.checkins)[0] },
  { id: "streak-3", name: "三日小火苗", emoji: "🔥", desc: "连续打卡 3 天", goal: 3,
    value: (m) => maxStreakInfo(m.checkins).max,
    derivedDate: (m) => maxStreakInfo(m.checkins).reachedAt(3) },
  { id: "streak-7", name: "一周不熄火", emoji: "🌋", desc: "连续打卡 7 天", goal: 7,
    value: (m) => maxStreakInfo(m.checkins).max,
    derivedDate: (m) => maxStreakInfo(m.checkins).reachedAt(7) },
  { id: "streak-30", name: "月度冰川行者", emoji: "🧊", desc: "连续打卡 30 天", goal: 30,
    value: (m) => maxStreakInfo(m.checkins).max,
    derivedDate: (m) => maxStreakInfo(m.checkins).reachedAt(30) },
  { id: "total-10", name: "十日积累", emoji: "📚", desc: "累计打卡 10 天", goal: 10,
    value: (m) => sortedDates(m.checkins).length,
    derivedDate: (m) => sortedDates(m.checkins)[9] },
  { id: "total-50", name: "五十日长跑", emoji: "🏃", desc: "累计打卡 50 天", goal: 50,
    value: (m) => sortedDates(m.checkins).length,
    derivedDate: (m) => sortedDates(m.checkins)[49] },
  { id: "logs-1", name: "第一篇日志", emoji: "✏️", desc: "写下第一篇学习日志", goal: 1,
    value: (m) => m.logDates.length,
    derivedDate: (m) => sortedDates(m.logDates)[0] },
  { id: "logs-10", name: "笔记小达人", emoji: "📓", desc: "写满 10 篇学习日志", goal: 10,
    value: (m) => m.logDates.length,
    derivedDate: (m) => sortedDates(m.logDates)[9] },
  { id: "logs-30", name: "知识库馆长", emoji: "🏛️", desc: "写满 30 篇学习日志，Pengu 的知识库成型", goal: 30,
    value: (m) => m.logDates.length,
    derivedDate: (m) => sortedDates(m.logDates)[29] },
  { id: "level-2", name: "Pengu 长大啦", emoji: "🐧", desc: "Pengu 升到 Lv.2", goal: 2,
    value: (m) => m.level },
  { id: "level-5", name: "冰原小能手", emoji: "⭐", desc: "Pengu 升到 Lv.5", goal: 5,
    value: (m) => m.level },
  { id: "level-10", name: "南极大学者", emoji: "🎓", desc: "Pengu 升到 Lv.10", goal: 10,
    value: (m) => m.level },
  { id: "quiz-10", name: "复习小状元", emoji: "🧠", desc: "复习自测累计答对 10 题", goal: 10,
    value: (m) => m.quizCorrect },
  { id: "focus-10", name: "专注十连", emoji: "🍅", desc: "陪学专注完成 10 次", goal: 10,
    value: (m) => m.focusCount },
];

/** 只读判定徽章墙：已解锁彩色+日期，未解锁灰色+进度。 */
export function evaluateBadges(
  metrics: BadgeMetrics,
  recorded: Record<string, string> = {},
): BadgeView[] {
  return BADGE_DEFS.map((def) => {
    const raw = Math.max(0, Math.floor(def.value(metrics) || 0));
    const unlocked = raw >= def.goal;
    return {
      id: def.id, name: def.name, emoji: def.emoji, desc: def.desc,
      unlocked,
      progress: Math.min(raw, def.goal),
      goal: def.goal,
      unlockedAt: unlocked ? (recorded[def.id] ?? def.derivedDate?.(metrics)) : undefined,
    };
  });
}

/**
 * 把新解锁徽章写入解锁记录（调用方负责持久化 Store）。
 * 已记录的不重复返回，避免重复庆祝；返回本次新解锁列表。
 */
export function syncBadgeUnlocks(
  metrics: BadgeMetrics,
  recorded: Record<string, string> | undefined,
  today: string,
): { recorded: Record<string, string>; newly: BadgeView[] } {
  const next: Record<string, string> = { ...(recorded ?? {}) };
  const newly: BadgeView[] = [];
  for (const badge of evaluateBadges(metrics, next)) {
    if (badge.unlocked && !next[badge.id]) {
      next[badge.id] = badge.unlockedAt ?? today;
      newly.push({ ...badge, unlockedAt: next[badge.id] });
    }
  }
  return { recorded: next, newly };
}
