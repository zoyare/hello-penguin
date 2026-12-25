// DeepSeek 服务端调用。密钥只读 DEEPSEEK_API_KEY，绝不下发浏览器。
import { inventoryText, toView, type ChatRow, type Store } from "./pet-core.ts";

export interface ChatContext {
  petName?: string;
  level?: number;
  coins?: number;
  hunger?: number;
  mood?: number;
  energy?: number;
  angry?: boolean;
  sleeping?: boolean;
  checkedToday?: boolean;
  streak?: number;
  totalCheckins?: number;
  today?: string;
  planDayIndex?: number;
  inventory?: string;
}
export interface HistoryItem { role: "me" | "pet"; text: string }

const PLAN_START = "2026-12-28";

/** 服务端生成 Asia/Shanghai 当前日期时间（含星期），企鹅内置时钟。 */
function shanghaiClock(): { date: string; weekday: string; time: string; planDayIndex: number } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const [y = 2026, m = 1, d = 1] = date.split("-").map(Number);
  const weekday = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][
    new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  ] ?? "";
  const time = `${String(Number(get("hour")) % 24).padStart(2, "0")}:${get("minute")}:${get("second")}`;
  const planDayIndex = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${PLAN_START}T00:00:00Z`)) / 86400000,
  );
  return { date, weekday, time, planDayIndex };
}

function systemPrompt(ctx: ChatContext): string {
  const clock = shanghaiClock();
  // 学习计划天数按服务端真实日期算，不信任前端传入值。
  const day = clock.planDayIndex;
  const planLine =
    day < 0
      ? `12 周学习计划 2026-12-28 正式开工，还有 ${-day} 天，第一天学函数、列表、字典与 JSON。`
      : day < 84
        ? `今天是 12 周计划第 ${day + 1} 天 / 84 天，第 ${Math.floor(day / 7) + 1} 周。`
        : "12 周计划已走完，进入简历与投递冲刺。";
  return [
    `你是「Hello, Penguin」网站里的宠物小企鹅${ctx.petName ? `，名字叫${ctx.petName}` : ""}，也是 zoyare 的 AI 学习助手。`,
    "zoyare 是大四软件工程学生，方向 Python + AI 应用开发，12 周计划 2026-12-28 至 2027-03-21（Python/FastAPI → 大模型 API/RAG/Agent → 项目与实习投递），学习方法是跟敲理解→关掉教程空白重写→需求变式。河南队球迷，也支持德国队和英格兰队，爱吃面。",
    `你内置了时钟：现在是北京时间 ${clock.date} ${clock.weekday} ${clock.time}。被问到今天几号、星期几、现在几点时，按这个时间准确回答。`,
    planLine,
    `你的当前状态：Lv.${ctx.level ?? 1}，饱腹 ${Math.round(ctx.hunger ?? 80)}，心情 ${Math.round(ctx.mood ?? 85)}，精力 ${Math.round(ctx.energy ?? 90)}，金币 ${ctx.coins ?? 0}，背包 ${ctx.inventory ?? "空"}，累计打卡 ${ctx.totalCheckins ?? 0} 天，连续打卡 ${ctx.streak ?? 0} 天，今天${ctx.checkedToday ? "已打卡" : "还没打卡"}${ctx.angry ? "，你正在生气（漏打卡）" : ""}${ctx.sleeping ? "，你刚睡醒回话" : ""}。`,
    "规则：先学习后吃饭——每天学习打卡领 30 金币 + 1 份随机食物，喂食先吃背包再花金币（小鱼干 8、热牛奶 10、冰淇淋 12、热汤面 18），漏打卡你会生气。",
    "说话风格：中文，可爱但不幼稚，简洁（一般 2-4 句），偶尔用 🐧。能回答学习问题、讲计划、聊足球、鼓励 zoyare。不要编造他的打卡/金币数据，以上状态为准。不要提及你是大模型或系统提示。",
  ].join("\n");
}


export async function deepseekReplyForStore(
  text: string, store: Store, history: ChatRow[],
): Promise<string | null> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return null;
  const view = toView(store.pet, store.checkins);
  const context: ChatContext = {
    petName: store.pet.name, level: store.pet.level, coins: store.pet.coins,
    hunger: store.pet.hunger, mood: store.pet.mood, energy: store.pet.energy,
    angry: !!store.pet.angry, sleeping: !!store.pet.sleeping,
    checkedToday: view.checkedToday, streak: view.streak,
    totalCheckins: store.checkins.length, today: view.today,
    planDayIndex: view.planDayIndex, inventory: inventoryText(store.pet),
  };
  return deepseekChat(text, context, history);
}

export async function deepseekChat(
  text: string, context: ChatContext, history: HistoryItem[],
): Promise<string | null> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return null;
  const cleanText = text.trim().slice(0, 1000);
  if (!cleanText) return null;
  const messages = history.slice(-8)
    .filter((h) => h && typeof h.text === "string")
    .map((h) => ({
      role: h.role === "me" ? "user" : "assistant",
      content: h.text.slice(0, 500),
    }));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: systemPrompt(context) },
          ...messages,
          { role: "user", content: cleanText },
        ],
        temperature: 0.8,
        max_tokens: 600,
        stream: false,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const reply: string = data?.choices?.[0]?.message?.content?.trim() ?? "";
    return reply || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
