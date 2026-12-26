// AI 周报：只汇总最近 7 天真实数据生成 Markdown，不编造未记录的内容。
export interface WeeklyReportInput {
  today: string;
  checkins: string[];
  logs: { date: string; title: string; tags: string }[];
  badges?: { name: string; unlocked: boolean; unlockedAt?: string | null }[];
  stats?: { focusCount?: number; quizCorrect?: number };
  mistakes?: { title: string; status: string }[];
  hearts?: { total: number; today: number };
  pet?: { level: number; coins: number; streak: number };
  courses?: { title: string; progress: number; status: string }[];
}
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function weeklyReport(input: WeeklyReportInput): string {
  const start = addDays(input.today, -6);
  const inWeek = (d: string) => d >= start && d <= input.today;
  const checkins = input.checkins.filter(inWeek).sort();
  const logs = input.logs.filter((l) => inWeek(l.date)).sort((a, b) => a.date.localeCompare(b.date));
  const newBadges = (input.badges ?? []).filter((b) => b.unlocked && b.unlockedAt && inWeek(b.unlockedAt));
  const openMistakes = (input.mistakes ?? []).filter((m) => m.status === "open");
  const tagCount = new Map<string, number>();
  for (const l of logs) for (const t of l.tags.split(/[,，]/).map((x) => x.trim()).filter(Boolean)) {
    tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  }
  const topTags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const lines: string[] = [
    `# zoyare 学习周报（${start} ~ ${input.today}）`,
    "",
    `> Pengu 根据真实打卡与学习日志自动汇总，未记录的内容不会编造。`,
    "",
    "## 本周概览",
    `- 学习打卡：${checkins.length} / 7 天${checkins.length ? `（${checkins.join("、")}）` : ""}`,
    `- 学习日志：${logs.length} 篇`,
  ];
  if (input.pet) lines.push(`- Pengu 等级 Lv.${input.pet.level} · 金币 ${input.pet.coins} · 连续打卡 ${input.pet.streak} 天`);
  if (input.stats) lines.push(`- 累计专注 ${input.stats.focusCount ?? 0} 次 · 复习自测答对 ${input.stats.quizCorrect ?? 0} 题`);
  if (input.hearts) lines.push(`- 访客爱心累计 ${input.hearts.total} 颗（今天 ${input.hearts.today} 颗）`);
  lines.push("", "## 本周学了什么");
  if (logs.length) for (const l of logs) lines.push(`- ${l.date}《${l.title}》${l.tags ? `（${l.tags}）` : ""}`);
  else lines.push("- 本周还没有学习日志记录。");
  if (topTags.length) lines.push("", `高频主题：${topTags.map(([t, n]) => `${t} ×${n}`).join("、")}`);
  lines.push("", "## 成就与卡点");
  lines.push(newBadges.length ? `- 新解锁徽章：${newBadges.map((b) => b.name).join("、")}` : "- 本周没有新解锁徽章。");
  lines.push(openMistakes.length
    ? `- 未解决卡点 ${openMistakes.length} 个：${openMistakes.slice(0, 5).map((m) => m.title).join("、")}`
    : "- 错题卡点本没有未解决项。");
  const doing = (input.courses ?? []).filter((c) => c.status === "doing" || c.progress > 0);
  lines.push("", "## 课程进度");
  if (doing.length) for (const c of doing) lines.push(`- ${c.title}：${c.progress}%`);
  else lines.push("- 课程进度墙还没有开始记录的课程。");
  lines.push("", "## 下周建议");
  lines.push(checkins.length >= 6
    ? "- 打卡很稳，继续保持；周日做一次空白重建复盘。"
    : "- 先把打卡稳住：每天完成独立任务 + 一道 C++ 算法题，卡住 20 分钟只求一个提示。");
  if (openMistakes.length) lines.push(`- 优先复习卡点「${openMistakes[0].title}」，解决后在卡点本标记。`);
  lines.push("- 每篇日志写清知识点、易错点和自测问题，方便 Pengu 复习提问。");
  lines.push("", "---", "Hello, Penguin · https://hello-penguin.vercel.app");
  return lines.join("\n");
}
