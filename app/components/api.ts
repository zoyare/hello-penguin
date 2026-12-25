// Hello, Penguin 正式版数据层。
// 界面组件与 Muse 云端版逐行一致；这里复刻云端版 server/src/actions.ts 的
// 宠物逻辑（先学习后吃饭、衰减、生气、文案），存储换成 Supabase
// （pet_state jsonb 单行 + checkins + study_logs），未配置 env 时回退
// localStorage。AI 聊天优先走服务端 /api/chat（DeepSeek，key 只在
// Vercel 环境变量里），未配置/失败时回退本地问答；指令类消息真实执行。
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const PLAN_START = "2026-12-28";
const PLAN_DAYS = 84;

export const FOODS = {
  fish: { emoji: "🐟", name: "小鱼干", price: 8, hunger: 22, mood: 4, energy: 0, tag: "最爱",
    lines: ["小鱼干！我的最爱，嘎嘣脆", "鱼香味一出来我就精神啦", "这一口下去，学习都有劲了", "小鱼干万岁，再来一条也不嫌多"] },
  noodle: { emoji: "🍜", name: "热汤面", price: 18, hunger: 38, mood: 8, energy: 2, tag: "最顶饱",
    lines: ["热汤面！zoyare 也爱吃面，我们口味一致", "呼噜呼噜，肚子一下就暖和了", "这一碗下去，顶饱一整晚", "面条滑溜溜，汤也好喝"] },
  icecream: { emoji: "🍦", name: "冰淇淋", price: 12, hunger: 8, mood: 16, energy: 4, tag: "心情大涨",
    lines: ["冰冰凉凉，抖一下也要吃完", "甜甜的，心情直接拉满", "哇，好冰！但是好开心", "冰淇淋是奖励自己的小确幸"] },
  milk: { emoji: "🥛", name: "热牛奶", price: 10, hunger: 12, mood: 6, energy: 10, tag: "暖呼呼补精力",
    lines: ["热牛奶下肚，暖暖的，有力气了", "喝完浑身暖呼呼，精力回来啦", "奶香味好治愈，适合睡前一杯", "咕嘟咕嘟，补充能量完成"] },
} as const;

export const PLAYS = {
  pat: { emoji: "🖐️", name: "摸摸头", mood: 8, energy: -1, hunger: 0, minEnergy: 0, exp: 2,
    lines: ["嘿嘿，摸摸头最舒服啦", "再摸一下，我就乖乖陪你学习", "头顶暖暖的，心情变好了", "被摸头的小企鹅最幸福"] },
  skate: { emoji: "⛸️", name: "陪滑冰", mood: 16, energy: -10, hunger: -4, minEnergy: 15, exp: 4,
    lines: ["滑起来啦，冰面是我的主场", "看我转弯，稳稳的", "陪你滑一圈，烦恼全甩掉", "冰上小企鹅，速度拉满"] },
  toss: { emoji: "🐟", name: "抛接小鱼", mood: 13, energy: -6, hunger: -3, minEnergy: 10, exp: 3,
    lines: ["接住啦！反应超快", "再抛高一点，我接得住", "小鱼飞过来，我跳起来接", "抛接成功，默契满分"] },
  spin: { emoji: "🌀", name: "转圈圈", mood: 11, energy: -5, hunger: -2, minEnergy: 10, exp: 3,
    lines: ["转圈圈！晕乎乎也开心", "一圈两圈，心情转好啦", "看我转得稳不稳", "转完这一圈，继续陪你学习"] },
} as const;
export type PlayKey = keyof typeof PLAYS;
type FoodKey = keyof typeof FOODS;
const FOOD_KEYS = Object.keys(FOODS) as FoodKey[];

function shanghaiNow(): { date: string; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
  };
}
function addDays(dateStr: string, n: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);
}
const clamp100 = (v: number) => Math.max(0, Math.min(100, v));

interface PetRow {
  name: string; hunger: number; mood: number; energy: number;
  level: number; exp: number; sleeping: number; coins: number;
  invFish: number; invNoodle: number; invIcecream: number; invMilk: number;
  reminder: string; lastRemindDate: string; economySince: string;
  angry: number; angryDays: number; angryPenaltyDate: string;
  missedDates: string; lastTs: number;
}
interface LogRow { id: number; date: string; title: string; body: string; tags: string; checkText: string }
export interface ChatRow { id: number; role: "me" | "pet"; text: string }
interface Store { pet: PetRow; checkins: string[]; logs: LogRow[]; chat: ChatRow[]; nextLogId: number; nextChatId: number }

export interface PetView {
  name: string; hunger: number; mood: number; energy: number;
  level: number; exp: number; expNeed: number;
  sleeping: boolean; coins: number;
  inventory: { fish: number; noodle: number; icecream: number; milk: number };
  reminder: string; angry: boolean; angryDays: number;
  checkedToday: boolean; streak: number; totalCheckins: number;
  today: string; planDayIndex: number;
}
export interface State {
  pet: PetView; checkins: string[]; logs: LogRow[]; chat: ChatRow[]; isOwner: boolean;
}
interface ActionResult { ok: boolean; message: string; say: string; pet: PetView; leveled: boolean; effect?: string[]; anim?: string }

function defaultPet(): PetRow {
  return {
    name: "小企鹅", hunger: 80, mood: 85, energy: 90, level: 1, exp: 0,
    sleeping: 0, coins: 0, invFish: 0, invNoodle: 0, invIcecream: 0, invMilk: 0,
    reminder: "09:30", lastRemindDate: "", economySince: shanghaiNow().date,
    angry: 0, angryDays: 0, angryPenaltyDate: "", missedDates: "[]", lastTs: Date.now(),
  };
}
function defaultStore(): Store {
  return { pet: defaultPet(), checkins: [], logs: [], chat: [], nextLogId: 1, nextChatId: 1 };
}

/* ---------- storage: Supabase first, localStorage fallback ---------- */
const LS_KEY = "hello-penguin-store-v2";
let supabase: SupabaseClient | null = null;
const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (sbUrl && sbKey) supabase = createClient(sbUrl, sbKey);
export const cloudEnabled = Boolean(supabase);

let cache: Store | null = null;


/** 旧版简化站状态迁移：checkins 对象、bag 背包、coins/exp 一并保留，
 *  避免丢打卡记录导致同一天重复发奖（60 金币事件根源）。 */
function migrateOldStore(old: Record<string, unknown>): Store {
  const s = defaultStore();
  if (typeof old.coins === "number") s.pet.coins = old.coins;
  if (Array.isArray(old.checkins)) s.checkins = old.checkins as string[];
  else if (old.checkins && typeof old.checkins === "object") {
    s.checkins = Object.keys(old.checkins as Record<string, unknown>)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  }
  if (old.bag && typeof old.bag === "object") {
    const bag = old.bag as Record<string, unknown>;
    const byName: Record<string, FoodKey> = { "小鱼干": "fish", "热汤面": "noodle", "冰淇淋": "icecream", "热牛奶": "milk" };
    for (const [name, n] of Object.entries(bag)) {
      const k = byName[name];
      if (k && typeof n === "number" && n > 0) setInventory(s.pet, k, Math.floor(n));
    }
  }
  if (typeof old.exp === "number") s.pet.exp = old.exp;
  if (typeof old.level === "number" && old.level > 0) s.pet.level = old.level;
  if (typeof old.name === "string" && old.name) s.pet.name = old.name;
  return s;
}

async function loadStore(): Promise<Store> {
  if (cache) return cache;
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("pet_state").select("state").eq("id", "zoyare").maybeSingle();
      if (!error && data?.state?.pet) {
        cache = { ...defaultStore(), ...(data.state as Store) };
        return cache;
      }
      if (!error && data?.state) {
        cache = migrateOldStore(data.state as Record<string, unknown>);
        return cache;
      }
    } catch { /* fall through to local */ }
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Store;
      cache = parsed.pet ? { ...defaultStore(), ...parsed } : migrateOldStore(parsed as unknown as Record<string, unknown>);
      return cache;
    }
  } catch { /* ignore */ }
  cache = defaultStore();
  return cache;
}

/** 写操作前从云端重读最新状态，避免多标签/多设备用旧缓存重复发奖或覆盖。 */
async function reloadStore(): Promise<Store> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("pet_state").select("state").eq("id", "zoyare").maybeSingle();
      if (!error && data?.state?.pet) {
        cache = { ...defaultStore(), ...(data.state as Store) };
        return cache;
      }
    } catch { /* 网络失败时退回本地缓存 */ }
  }
  return loadStore();
}

async function saveStore(s: Store): Promise<void> {
  cache = s;
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
  if (supabase) {
    try {
      await supabase.from("pet_state")
        .upsert({ id: "zoyare", state: s, updated_at: new Date().toISOString() });
    } catch { /* local copy already saved */ }
  }
}

/* ---------- pet logic (ported from cloud actions.ts) ---------- */
function applyDecay(pet: PetRow): void {
  const hours = Math.min(18, Math.max(0, (Date.now() - (pet.lastTs || Date.now())) / 3600000));
  if (hours <= 0) return;
  if (pet.sleeping) {
    pet.energy = clamp100(pet.energy + 30 * hours);
    pet.hunger = clamp100(pet.hunger - 1.5 * hours);
    pet.mood = clamp100(pet.mood + 3 * hours);
    if (pet.energy >= 98) pet.sleeping = 0;
  } else {
    pet.hunger = clamp100(pet.hunger - 5 * hours);
    pet.energy = clamp100(pet.energy - 4.5 * hours);
    pet.mood = clamp100(pet.mood - 3.5 * hours);
    if (pet.hunger < 20) pet.mood = clamp100(pet.mood - 3 * hours);
    if (pet.energy < 15) pet.mood = clamp100(pet.mood - 2 * hours);
  }
}
function streakOf(dates: string[], today: string): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let s = 0;
  while (set.has(cursor)) { s++; cursor = addDays(cursor, -1); }
  return s;
}
function evaluateAnger(pet: PetRow, dates: string[]): void {
  const { date: today, hour } = shanghaiNow();
  const from = pet.economySince > PLAN_START ? pet.economySince : PLAN_START;
  const set = new Set(dates);
  let missed: string[] = [];
  try { missed = JSON.parse(pet.missedDates) as string[]; } catch { missed = []; }
  for (let d = from; d < today; d = addDays(d, 1)) {
    if (!set.has(d) && !missed.includes(d)) {
      missed.push(d);
      pet.mood = clamp100(pet.mood - 20);
    }
  }
  pet.missedDates = JSON.stringify(missed.slice(-120));
  let missedStreak = 0;
  let cursor = addDays(today, -1);
  while (cursor >= from && !set.has(cursor)) { missedStreak++; cursor = addDays(cursor, -1); }
  const eveningAngry = today >= PLAN_START && pet.economySince < today && !set.has(today) && hour >= 21;
  if (eveningAngry && pet.angryPenaltyDate !== today) {
    pet.angryPenaltyDate = today;
    pet.mood = clamp100(pet.mood - 10);
  }
  pet.angry = !set.has(today) && (missedStreak > 0 || eveningAngry) ? 1 : 0;
  pet.angryDays = missedStreak;
}
function gainExp(pet: PetRow, n: number): boolean {
  pet.exp += n;
  let leveled = false;
  while (pet.exp >= 40 + (pet.level - 1) * 30) {
    pet.exp -= 40 + (pet.level - 1) * 30;
    pet.level++;
    leveled = true;
  }
  return leveled;
}
function inventoryOf(pet: PetRow): Record<FoodKey, number> {
  return { fish: pet.invFish, noodle: pet.invNoodle, icecream: pet.invIcecream, milk: pet.invMilk };
}
function setInventory(pet: PetRow, key: FoodKey, value: number): void {
  if (key === "fish") pet.invFish = value;
  else if (key === "noodle") pet.invNoodle = value;
  else if (key === "icecream") pet.invIcecream = value;
  else pet.invMilk = value;
}
function inventoryText(pet: PetRow): string {
  const inv = inventoryOf(pet);
  const parts = FOOD_KEYS.filter((k) => inv[k] > 0).map((k) => `${FOODS[k].name} ×${inv[k]}`);
  return parts.length ? parts.join(" · ") : "背包空空，完成今天任务打卡领食物";
}
function toView(pet: PetRow, dates: string[]): PetView {
  const today = shanghaiNow().date;
  return {
    name: pet.name,
    hunger: Math.round(pet.hunger), mood: Math.round(pet.mood), energy: Math.round(pet.energy),
    level: pet.level, exp: pet.exp, expNeed: 40 + (pet.level - 1) * 30,
    sleeping: !!pet.sleeping, coins: pet.coins,
    inventory: inventoryOf(pet),
    reminder: pet.reminder, angry: !!pet.angry, angryDays: pet.angryDays,
    checkedToday: dates.includes(today),
    streak: streakOf(dates, today),
    totalCheckins: dates.length,
    today,
    planDayIndex: dayDiff(today, PLAN_START),
  };
}
async function refresh(fresh = false): Promise<{ s: Store; pet: PetRow; dates: string[]; view: PetView }> {
  const s = fresh ? await reloadStore() : await loadStore();
  applyDecay(s.pet);
  evaluateAnger(s.pet, s.checkins);
  s.pet.lastTs = Date.now();
  await saveStore(s);
  return { s, pet: s.pet, dates: s.checkins, view: toView(s.pet, s.checkins) };
}

/* ---------- core operations ---------- */
async function doCheckin(): Promise<ActionResult> {
  const { s, pet, dates } = await refresh(true);
  const today = shanghaiNow().date;
  // 双保险：checkins 表里已有今天记录（别的标签/设备先打的）就不重复发奖
  if (!dates.includes(today) && supabase) {
    try {
      const { data } = await supabase.from("checkins")
        .select("checkin_date").eq("checkin_date", today).maybeSingle();
      if (data) {
        s.checkins = [...dates, today].sort();
        await saveStore(s);
        const msg = `今天已经打卡过啦，奖励也领过啦，累计 ${s.checkins.length} 天。现在有 ${pet.coins} 金币，背包：${inventoryText(pet)}。明天完成任务再领，我盯着你哦。`;
        return { ok: false, message: msg, say: "今天已经打卡过啦，奖励也领过啦", pet: toView(pet, s.checkins), leveled: false };
      }
    } catch { /* 查不到就按本地记录走 */ }
  }
  if (dates.includes(today)) {
    const msg = `今天已经打卡过啦，奖励也领过啦，累计 ${dates.length} 天。现在有 ${pet.coins} 金币，背包：${inventoryText(pet)}。明天完成任务再领，我盯着你哦。`;
    return { ok: false, message: msg, say: "今天已经打卡过啦，奖励也领过啦", pet: toView(pet, dates), leveled: false };
  }
  const wasAngry = !!pet.angry;
  const angryDays = pet.angryDays;
  const newDates = [...dates, today].sort();
  const streak = streakOf(newDates, today);
  const bonus = streak >= 7 ? 10 : streak >= 3 ? 5 : 0;
  const coinReward = 30 + bonus;
  const roll = Math.random();
  const giftKey: FoodKey = roll < 0.4 ? "fish" : roll < 0.6 ? "noodle" : roll < 0.8 ? "icecream" : "milk";
  const gift = FOODS[giftKey];
  pet.coins += coinReward;
  setInventory(pet, giftKey, inventoryOf(pet)[giftKey] + 1);
  pet.sleeping = 0;
  pet.angry = 0; pet.angryDays = 0;
  pet.mood = clamp100(pet.mood + (wasAngry ? 28 : 15));
  const leveled = gainExp(pet, 20);
  s.checkins = newDates;
  pet.lastTs = Date.now();
  await saveStore(s);
  if (supabase) {
    try {
      await supabase.from("checkins")
        .upsert({ checkin_date: today, reward_coins: coinReward, food: giftKey }, { onConflict: "checkin_date" });
    } catch { /* ignore */ }
  }
  const dayIndex = dayDiff(today, PLAN_START);
  const phase = dayIndex < 0 ? "before" : dayIndex < PLAN_DAYS ? "during" : "after";
  const rewardText = `领到 ${coinReward} 金币${bonus ? `（含连续 ${streak} 天奖励 ${bonus}）` : ""} + ${gift.emoji}${gift.name} ×1，现在共 ${pet.coins} 金币`;
  const head = wasAngry
    ? `哼，算你把任务补上了，我消气啦${angryDays > 0 ? `（之前 ${angryDays} 天没打卡，下次别让我生气）` : ""}！`
    : phase === "before" ? "热身打卡成功！" : "打卡成功！";
  const tail = phase === "during"
    ? "学习日志的热力图已经点亮今天啦。"
    : phase === "before"
      ? "12 月 28 日开工后，每次打卡都会点亮学习日志的热力图；哪天没打卡，我可是会生气的。"
      : "计划虽然走完了，坚持打卡的习惯继续保持，我陪你冲刺投递。";
  const message = `${head}累计 ${newDates.length} 天${streak > 1 ? `，连续 ${streak} 天` : ""}。${rewardText}，背包：${inventoryText(pet)}。${tail}zoyare 太棒了，休息一下，陪我玩会儿？`;
  const say = wasAngry ? `哼…算你补上了，我消气啦！${rewardText}`
    : phase === "before" ? `热身打卡成功！${rewardText}` : `打卡成功！${rewardText}`;
  return { ok: true, message, say, pet: toView(pet, newDates), leveled };
}

async function doFeed(key: FoodKey): Promise<ActionResult> {
  const { s, pet, dates } = await refresh();
  const food = FOODS[key];
  const view = () => toView(pet, dates);
  if (pet.sleeping) return { ok: false, message: "我睡着啦，先叫醒我再喂食吧。", say: "Zzz…睡着了吃不了，先叫醒我", pet: view(), leveled: false };
  if (pet.hunger >= 96) return { ok: false, message: "肚子已经圆滚滚啦，晚点再喂我吧。", say: "吃不下了，肚子圆滚滚的", pet: view(), leveled: false };
  let payText: string;
  const have = inventoryOf(pet)[key];
  if (have > 0) {
    setInventory(pet, key, have - 1);
    payText = `吃了背包里的${food.name}，背包还剩 ${have - 1} 份`;
  } else if (pet.coins >= food.price) {
    pet.coins -= food.price;
    payText = `花了 ${food.price} 金币买${food.name}，还剩 ${pet.coins} 金币`;
  } else {
    const checked = dates.includes(shanghaiNow().date);
    return {
      ok: false,
      message: `金币不够啦：${food.name}要 ${food.price} 金币，你只有 ${pet.coins} 金币，背包里也没有。金币和食物只能靠完成每天的学习任务打卡获得${checked ? "，今天的奖励已经领过啦，明天完成任务再来。" : "，完成今天的任务打卡就能领 30 金币 + 1 份随机食物。"}`,
      say: "金币不够啦！完成今天学习任务打卡领金币",
      pet: view(), leveled: false,
    };
  }
  const before = { hunger: pet.hunger, mood: pet.mood, energy: pet.energy };
  pet.hunger = clamp100(pet.hunger + food.hunger);
  pet.mood = clamp100(pet.mood + food.mood);
  pet.energy = clamp100(pet.energy + food.energy);
  const leveled = gainExp(pet, 2);
  pet.lastTs = Date.now();
  await saveStore(s);
  const line = food.lines[Math.floor(Math.random() * food.lines.length)] ?? food.lines[0];
  const effect = [
    `饱腹 +${Math.round(pet.hunger - before.hunger)}`,
    ...(pet.mood > before.mood ? [`心情 +${Math.round(pet.mood - before.mood)}`] : []),
    ...(pet.energy > before.energy ? [`精力 +${Math.round(pet.energy - before.energy)}`] : []),
  ];
  return {
    ok: true,
    message: `${line}（${food.tag} · ${payText}，饱腹 ${Math.round(pet.hunger)}）${pet.angry ? "不过喂食哄不好我，完成今天的学习任务打卡我才消气。" : ""}`,
    say: pet.angry ? `${line}…但我还在生气哦` : line,
    pet: view(), leveled, effect, anim: `feed-${key}`,
  };
}

async function doPlay(kind: PlayKey = "pat"): Promise<ActionResult> {
  const { s, pet, dates } = await refresh();
  const view = () => toView(pet, dates);
  const play = PLAYS[kind] ?? PLAYS.pat;
  if (pet.sleeping) return { ok: false, message: "我睡着啦，梦里正在玩雪。叫醒我再陪玩吧。", say: "Zzz…梦里在玩雪", pet: view(), leveled: false };
  if (pet.angry) return { ok: false, message: "哼，我还在生气，不想玩。完成今天的学习任务打卡，领到金币和食物，我就消气陪你玩。", say: "哼，生气中不想玩。先完成今天任务打卡哄我", pet: view(), leveled: false };
  if (pet.energy < play.minEnergy) return { ok: false, message: `我太累啦，精力只有 ${Math.round(pet.energy)}，${play.name}要等睡醒恢复精力再玩。可以先摸摸头，或者让我睡觉。`, say: "太累了…想先睡觉恢复精力", pet: view(), leveled: false };
  const before = { mood: pet.mood, energy: pet.energy };
  pet.mood = clamp100(pet.mood + play.mood);
  pet.energy = clamp100(pet.energy + play.energy);
  pet.hunger = clamp100(pet.hunger + play.hunger);
  const leveled = gainExp(pet, play.exp);
  pet.lastTs = Date.now();
  await saveStore(s);
  const line = play.lines[Math.floor(Math.random() * play.lines.length)] ?? play.lines[0];
  const effect = [
    ...(pet.mood > before.mood ? [`心情 +${Math.round(pet.mood - before.mood)}`] : []),
    ...(pet.energy < before.energy ? [`精力 ${Math.round(pet.energy - before.energy)}`] : []),
  ];
  return { ok: true, message: `${line}（${play.name} · 心情 ${Math.round(pet.mood)}）`, say: line, pet: view(), leveled, effect, anim: `play-${kind}` };
}

async function doSleepToggle(sleep: boolean): Promise<ActionResult> {
  const { s, pet, dates } = await refresh();
  const view = () => toView(pet, dates);
  if (sleep && pet.sleeping) return { ok: false, message: "我已经睡着啦，Zzz…", say: "Zzz…", pet: view(), leveled: false };
  if (!sleep && !pet.sleeping) return { ok: false, message: "我醒着呢，精神得很！", say: "我醒着呢！", pet: view(), leveled: false };
  pet.sleeping = sleep ? 1 : 0;
  pet.lastTs = Date.now();
  await saveStore(s);
  return sleep
    ? { ok: true, message: "晚安，我眯一会儿。精力恢复满了我会自己醒，面板里也能叫醒我。", say: "晚安，我眯一会儿恢复精力", pet: view(), leveled: false }
    : { ok: true, message: "睡饱啦，精力满满！开始学习吧。", say: "睡饱啦，精力满满！", pet: view(), leveled: false };
}

/* ---------- DeepSeek chat via server route; local fallback ---------- */
async function deepseekReply(
  t: string, pet: PetRow, dates: string[], history: ChatRow[],
): Promise<string | null> {
  try {
    const view = toView(pet, dates);
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: t,
        history: history.slice(-8).map((h) => ({ role: h.role, text: h.text })),
        context: {
          petName: pet.name, level: pet.level, coins: pet.coins,
          hunger: pet.hunger, mood: pet.mood, energy: pet.energy,
          angry: !!pet.angry, sleeping: !!pet.sleeping,
          checkedToday: view.checkedToday, streak: view.streak,
          totalCheckins: dates.length, today: view.today,
          planDayIndex: view.planDayIndex, inventory: inventoryText(pet),
        },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok && typeof data.reply === "string" && data.reply ? data.reply : null;
  } catch {
    return null;
  }
}

/* ---------- local chat fallback (commands execute for real) ---------- */
function localReply(t: string, pet: PetRow, dates: string[]): string {
  const now = shanghaiNow();
  const today = now.date;
  const dayIndex = dayDiff(today, PLAN_START);
  if (/几号|日期|星期|周几|几点|时间|今天是/.test(t)) {
    const [y = 2026, m = 1, d = 1] = today.split("-").map(Number);
    const weekday = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][
      new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    ];
    const hh = String(now.hour).padStart(2, "0");
    const mm = String(now.minute).padStart(2, "0");
    return `我有内置时钟哦 🐧 现在是北京时间 ${today} ${weekday} ${hh}:${mm}。`;
  }
  if (/金币|背包|钱包/.test(t))
    return `你有 ${pet.coins} 金币，背包：${inventoryText(pet)}。金币和食物只能靠每天学习打卡领哦（30 金币 + 1 份随机食物）。`;
  if (/今天学什么|学什么|任务/.test(t)) {
    if (dayIndex < 0) return `12 月 28 日正式开工，还有 ${-dayIndex} 天。第一天学函数、列表、字典与 JSON，独立任务是命令行学习任务管理器。先热身打卡也可以哦。`;
    if (dayIndex < 14) return `今天是计划第 ${dayIndex + 1} 天，去学习日志页看今天的详细任务和验收标准。记住：跟敲理解 → 关掉教程空白重写 → 改一个需求变式。`;
    if (dayIndex < PLAN_DAYS) return `今天是计划第 ${dayIndex + 1} 天 / 84 天，第 ${Math.floor(dayIndex / 7) + 1} 周。按路线图推进，学完记得打卡领金币喂我。`;
    return "12 周计划已经走完啦，接下来是简历与投递冲刺，我陪你。";
  }
  if (/河南|足球/.test(t)) return "河南队，加油！⚽ zoyare 是河南队球迷，也支持德国队和英格兰队。比赛日最开心。";
  if (/笑话/.test(t)) return "为什么企鹅不用上网？因为它已经在冰（bing）上了。🐧";
  if (/你饿|饿不饿|想吃/.test(t))
    return pet.hunger < 40 ? `有点饿啦，饱腹只有 ${Math.round(pet.hunger)}。完成今天任务打卡领食物喂我吧。` : `还不饿，饱腹 ${Math.round(pet.hunger)}，肚子圆滚滚的。`;
  if (/状态|怎么样/.test(t))
    return `饱腹 ${Math.round(pet.hunger)}、心情 ${Math.round(pet.mood)}、精力 ${Math.round(pet.energy)}，Lv.${pet.level}，${pet.coins} 金币，累计打卡 ${dates.length} 天${pet.angry ? "。而且我在生气，快打卡哄我！" : "。"}`;
  if (/你好|hi|hello/i.test(t)) return "你好呀 zoyare 🐧 问我「今天学什么」，或者说「打卡」「喂我吃面」，我都能真的执行哦。";
  const math = t.match(/(\d+(?:\.\d+)?)\s*([+\-*/x×])\s*(\d+(?:\.\d+)?)/);
  if (math) {
    const a = Number(math[1]); const b = Number(math[3]); const op = math[2];
    const r = op === "+" ? a + b : op === "-" ? a - b : op === "/" ? (b === 0 ? NaN : a / b) : a * b;
    return Number.isNaN(r) ? "除数不能是 0 哦。" : `${a} ${op} ${b} = ${Math.round(r * 100) / 100}。算完啦，继续学习吧。`;
  }
  return "唔，这个我还不太懂。问我「今天学什么」「我有多少金币」，或者说「打卡」「喂我吃面」「陪我玩」，我都能真的执行。";
}

/* 写操作串行队列：快速连点/并发调用时排队执行，避免重复发奖或重复扣费。
   内部 doCheckin/doFeed 等直接调用不经过队列，不会死锁。 */
let writeQueue: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.then(() => undefined, () => undefined);
  return run;
}

async function chatImpl(args: { text: string }): Promise<{
  reply: string; say: string; pet: PetView;
  directive: { type: "focus" | "openFood" | "none"; minutes: number };
  userMsg: ChatRow; petMsg: ChatRow; anim?: string; effect?: string[];
}> {
    const t = args.text.trim();
    const s0 = await loadStore();
    const userMsg: ChatRow = { id: s0.nextChatId++, role: "me", text: t };
    s0.chat.push(userMsg);
    await saveStore(s0);
    let reply = "";
    let say = "";
    let directive: { type: "focus" | "openFood" | "none"; minutes: number } = { type: "none", minutes: 0 };
    let petViewNow: PetView | null = null;
    let anim: string | undefined;
    let effect: string[] | undefined;
    const fromResult = (r: ActionResult) => { reply = r.message; say = r.say; petViewNow = r.pet; anim = r.anim; effect = r.effect; };

    // 指令识别：问句里提到打卡（如打卡图/为什么）不误触发；明确完成任务才打卡
    const isCheckinCmd = !/打卡图|热力图|为什么|怎么|吗|？|\?/.test(t)
      && /打卡|学完了|学完啦|学好了|任务.*完成|完成了.*任务|今天.*完成了/.test(t);
    if (isCheckinCmd) {
      fromResult(await doCheckin());
    } else if (/喂|吃面|吃鱼|冰淇淋|雪糕|牛奶/.test(t) && !/你饿|饿不饿|想吃/.test(t)) {
      if (/面/.test(t)) fromResult(await doFeed("noodle"));
      else if (/鱼/.test(t)) fromResult(await doFeed("fish"));
      else if (/冰淇淋|雪糕/.test(t)) fromResult(await doFeed("icecream"));
      else if (/牛奶/.test(t)) fromResult(await doFeed("milk"));
      else {
        const { pet, dates } = await refresh();
        petViewNow = toView(pet, dates);
        directive = { type: "openFood", minutes: 0 };
        reply = `想喂我什么？小鱼干、热汤面、冰淇淋、热牛奶，面板里选一个吧。先吃背包里的（${inventoryText(pet)}），没有就花金币买，你有 ${pet.coins} 金币。`;
      }
    } else if (/摸摸头|摸头|摸摸/.test(t)) {
      fromResult(await doPlay("pat"));
    } else if (/滑冰/.test(t)) {
      fromResult(await doPlay("skate"));
    } else if (/抛接|接小鱼|抛小鱼/.test(t)) {
      fromResult(await doPlay("toss"));
    } else if (/转圈/.test(t)) {
      fromResult(await doPlay("spin"));
    } else if (/陪我玩|陪玩|玩一会|玩耍|玩吧/.test(t)) {
      fromResult(await doPlay("pat"));
    } else if (/叫醒|醒醒/.test(t)) {
      fromResult(await doSleepToggle(false));
    } else if (/睡觉|去睡|睡吧/.test(t)) {
      fromResult(await doSleepToggle(true));
    } else if (/专注|番茄/.test(t)) {
      const m = t.match(/(\d+)\s*分钟/);
      const minutes = m ? Math.max(1, Math.min(120, Number(m[1]))) : 25;
      const { s, pet, dates } = await refresh();
      if (pet.sleeping) { pet.sleeping = 0; pet.lastTs = Date.now(); await saveStore(s); }
      petViewNow = toView(pet, dates);
      directive = { type: "focus", minutes };
      reply = `开始${minutes <= 5 ? "休息" : "专注"} ${minutes} 分钟，我安安静静陪着你，时间到喊你。`;
      say = minutes <= 5 ? `休息 ${minutes} 分钟，我陪你放空` : `开始专注 ${minutes} 分钟，我安静陪你`;
    } else if (/提醒/.test(t) && /(\d{1,2})[:：点](\d{2})?/.test(t)) {
      const tm = t.match(/(\d{1,2})[:：点](\d{2})?/)!;
      const hh = String(Math.min(23, Number(tm[1]))).padStart(2, "0");
      const mm = String(Math.min(59, Number(tm[2] ?? 0))).padStart(2, "0");
      const { s, pet, dates } = await refresh();
      pet.reminder = `${hh}:${mm}`;
      pet.lastRemindDate = "";
      pet.lastTs = Date.now();
      await saveStore(s);
      petViewNow = toView(pet, dates);
      reply = `好，每天 ${pet.reminder} 还没打卡的话，我就冒出来喊你开始学习。`;
      say = `好，每天 ${pet.reminder} 我喊你开始学习`;
    } else {
      const { pet, dates } = await refresh();
      petViewNow = toView(pet, dates);
      const history = s0.chat.slice(0, -1);
      const ai = await deepseekReply(t, pet, dates, history);
      reply = ai ?? `${localReply(t, pet, dates)}\n（DeepSeek 未配置或暂时不可用，这是本地问答回复）`;
    }

    const s1 = await loadStore();
    const petMsg: ChatRow = { id: s1.nextChatId++, role: "pet", text: reply };
    s1.chat.push(petMsg);
    s1.chat = s1.chat.slice(-100);
    await saveStore(s1);
    return { reply, say, pet: petViewNow ?? (await refresh()).view, directive, userMsg, petMsg, anim, effect };
}

export const api = {
  async getState(_args: Record<string, never>): Promise<State> {
    const { s, view } = await refresh();
    const logs = [...s.logs].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    return { pet: view, checkins: s.checkins, logs, chat: s.chat.slice(-50), isOwner: true };
  },
  checkin: (_args: Record<string, never>) => serialize(() => doCheckin()),
  feed: (args: { food: FoodKey }) => serialize(() => doFeed(args.food)),
  play: (args: { kind?: PlayKey }) => serialize(() => doPlay(args?.kind ?? "pat")),
  sleepToggle: (args: { sleep: boolean }) => serialize(() => doSleepToggle(args.sleep)),
  async renamePet(args: { name: string }): Promise<ActionResult> {
    const { s, pet, dates } = await refresh();
    pet.name = args.name.trim().slice(0, 12) || pet.name;
    pet.lastTs = Date.now();
    await saveStore(s);
    return { ok: true, message: `好呀，以后就叫我${pet.name}`, say: `好呀，以后就叫我${pet.name}`, pet: toView(pet, dates), leveled: false };
  },
  async setReminder(args: { time: string }): Promise<ActionResult> {
    const { s, pet, dates } = await refresh();
    pet.reminder = args.time;
    pet.lastRemindDate = "";
    pet.lastTs = Date.now();
    await saveStore(s);
    return { ok: true, message: `好，每天 ${args.time} 还没打卡的话，我就冒出来喊你开始学习。`, say: `好，每天 ${args.time} 我喊你开始学习`, pet: toView(pet, dates), leveled: false };
  },
  async markReminded(_args: Record<string, never>): Promise<{ ok: boolean }> {
    const s = await loadStore();
    s.pet.lastRemindDate = shanghaiNow().date;
    s.pet.lastTs = Date.now();
    await saveStore(s);
    return { ok: true };
  },
  async focusComplete(args: { minutes: number }): Promise<ActionResult> {
    const { s, pet, dates } = await refresh();
    pet.mood = clamp100(pet.mood + 10);
    const leveled = gainExp(pet, args.minutes >= 25 ? 15 : 5);
    pet.lastTs = Date.now();
    await saveStore(s);
    const rest = args.minutes <= 5;
    return {
      ok: true,
      message: rest ? "休息结束啦，继续加油！" : "专注完成！这一段学得很扎实。起来活动一下，喝口水；今天任务全部学完后打卡，就能领 30 金币 + 1 份随机食物喂我。",
      say: rest ? "休息结束，继续加油" : "专注完成！学完记得打卡领金币和食物",
      pet: toView(pet, dates), leveled,
    };
  },
  chat(args: { text: string }): Promise<{
    reply: string; say: string; pet: PetView;
    directive: { type: "focus" | "openFood" | "none"; minutes: number };
    userMsg: ChatRow; petMsg: ChatRow; anim?: string; effect?: string[];
  }> { return serialize(() => chatImpl(args)); },
  _unused: undefined as never,
  async addLog(args: { date: string; title: string; body: string; tags: string; checkText: string }): Promise<{ id: number }> {
    const s = await loadStore();
    const row: LogRow = { id: s.nextLogId++, ...args };
    s.logs.push(row);
    await saveStore(s);
    if (supabase) {
      try {
        await supabase.from("study_logs").insert({
          log_date: args.date, title: args.title, content: args.body,
          tags: args.tags ? args.tags.split(/[,，]/).map((x) => x.trim()).filter(Boolean) : [],
        });
      } catch { /* ignore */ }
    }
    return { id: row.id };
  },
  async updateLog(args: { id: number; date: string; title: string; body: string; tags: string; checkText: string }): Promise<{ ok: boolean }> {
    const s = await loadStore();
    const i = s.logs.findIndex((l) => l.id === args.id);
    if (i >= 0) s.logs[i] = { ...args };
    await saveStore(s);
    return { ok: true };
  },
  async deleteLog(args: { id: number }): Promise<{ ok: boolean }> {
    const s = await loadStore();
    s.logs = s.logs.filter((l) => l.id !== args.id);
    await saveStore(s);
    return { ok: true };
  },
};
