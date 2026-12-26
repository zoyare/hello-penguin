// Hello, Penguin 宠物业务核心：正式版前端本地问答与 Vercel 服务端 API 共用。
// 这里只做纯 Store 变换，不读 env、不访问网络/浏览器存储，避免前后端规则漂移。

import { evaluateBadges, syncBadgeUnlocks, type BadgeMetrics, type BadgeView } from "./badges.ts";
import type { MessageRow } from "./messages.ts";
export type { MessageRow } from "./messages.ts";
export type { BadgeView } from "./badges.ts";
export { evaluateBadges } from "./badges.ts";

const PLAN_START = "2026-12-28";
const PLAN_DAYS = 84;
export const QUIZ_DAILY_CAP = 3;
export const QUIZ_REWARD_COINS = 5;

import { normalizeCountdowns, type CountdownItem } from "./countdowns.ts";
export type { CountdownItem };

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

/* ---------- Pengu 换装：金币购买、主人装备，访客只看 ---------- */
export type OutfitSlot = "head" | "face" | "neck" | "body";
export interface OutfitItem { id: string; name: string; emoji: string; slot: OutfitSlot; price: number; desc: string }
export const OUTFITS: OutfitItem[] = [
  { id: "red-scarf", name: "河南红围巾", emoji: "🧣", slot: "neck", price: 30, desc: "看台上的红色" },
  { id: "bow", name: "蝴蝶结", emoji: "🎀", slot: "head", price: 25, desc: "可爱加倍" },
  { id: "cap", name: "棒球帽", emoji: "🧢", slot: "head", price: 40, desc: "出门看球戴它" },
  { id: "wool-hat", name: "毛线帽", emoji: "🧶", slot: "head", price: 45, desc: "暖呼呼，学习不冻脑袋" },
  { id: "glasses", name: "圆框眼镜", emoji: "👓", slot: "face", price: 35, desc: "看代码更清楚" },
  { id: "sunglasses", name: "墨镜", emoji: "🕶️", slot: "face", price: 50, desc: "比赛日耍帅" },
  { id: "henan-jersey", name: "河南队球衣", emoji: "🟥", slot: "body", price: 60, desc: "红色球衣，比赛日穿它加油" },
  { id: "grad-cap", name: "学士帽", emoji: "🎓", slot: "head", price: 80, desc: "毕业和上岸的仪式感" },
  { id: "crown", name: "企鹅皇冠", emoji: "👑", slot: "head", price: 120, desc: "坚持打卡的王冠" },
];
export interface OutfitState { owned: string[]; equipped: Partial<Record<OutfitSlot, string>> }
export function normalizeOutfit(raw: unknown): OutfitState {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const ids = new Set(OUTFITS.map((x) => x.id));
  const alias: Record<string, string> = { "ice-hat": "wool-hat", "star-glasses": "sunglasses" };
  const owned = Array.isArray(r.owned) ? [...new Set(r.owned.map((x) => typeof x === "string" ? (alias[x] ?? x) : x).filter((x): x is string => typeof x === "string" && ids.has(x)))] : [];
  const eqRaw = r.equipped && typeof r.equipped === "object" ? r.equipped as Record<string, unknown> : {};
  const equipped: OutfitState["equipped"] = {};
  for (const item of OUTFITS) {
    if ((eqRaw[item.slot] === item.id || alias[String(eqRaw[item.slot])] === item.id) && owned.includes(item.id)) equipped[item.slot] = item.id;
  }
  return { owned, equipped };
}
/* ---------- 访客爱心：只存设备哈希，防刷 ---------- */
export interface HeartsState {
  total: number;
  byDate: Record<string, number>;
  devices: Record<string, { date: string; count: number; lastTs: number }>;
}
export const HEART_DEVICE_DAILY_CAP = 5;
export const HEART_INTERVAL_MS = 2000;
export const HEART_GLOBAL_DAILY_CAP = 5000;
export function normalizeHearts(raw: unknown): HeartsState {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const byDate: Record<string, number> = {};
  if (r.byDate && typeof r.byDate === "object") {
    for (const [k, v] of Object.entries(r.byDate as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Number(v))) byDate[k] = Math.max(0, Math.floor(Number(v)));
    }
  }
  const devices: HeartsState["devices"] = {};
  if (r.devices && typeof r.devices === "object") {
    for (const [k, v] of Object.entries(r.devices as Record<string, unknown>)) {
      const d = v && typeof v === "object" ? v as Record<string, unknown> : {};
      if (/^[a-f0-9]{16,64}$/.test(k) && typeof d.date === "string") {
        devices[k] = { date: d.date, count: Math.max(0, Math.floor(Number(d.count) || 0)), lastTs: Math.max(0, Number(d.lastTs) || 0) };
      }
    }
  }
  const total = Math.max(Math.floor(Number(r.total) || 0), Object.values(byDate).reduce((n, x) => n + x, 0));
  return { total, byDate, devices };
}
export function applyGiveHeart(s: Store, deviceHash: string, today: string, now = Date.now()):
  { ok: boolean; message: string; total: number; todayCount: number; remaining: number } {
  s.hearts = normalizeHearts(s.hearts);
  const h = s.hearts;
  const todayCount = h.byDate[today] ?? 0;
  const dev = h.devices[deviceHash]?.date === today ? h.devices[deviceHash] : { date: today, count: 0, lastTs: 0 };
  const remaining = Math.max(0, HEART_DEVICE_DAILY_CAP - dev.count);
  if (!/^[a-f0-9]{16,64}$/.test(deviceHash)) return { ok: false, message: "设备标识不正确。", total: h.total, todayCount, remaining };
  if (todayCount >= HEART_GLOBAL_DAILY_CAP) return { ok: false, message: "今天收到的爱心已经满啦，明天再来送吧 ❤️", total: h.total, todayCount, remaining };
  if (dev.count >= HEART_DEVICE_DAILY_CAP) return { ok: false, message: `今天已经送了 ${HEART_DEVICE_DAILY_CAP} 颗爱心啦，明天再来 ❤️`, total: h.total, todayCount, remaining: 0 };
  if (dev.lastTs && now - dev.lastTs < HEART_INTERVAL_MS) return { ok: false, message: "送得太快啦，缓一缓再送下一颗 ❤️", total: h.total, todayCount, remaining };
  dev.count += 1; dev.lastTs = now;
  h.devices[deviceHash] = dev;
  // 只保留最近 7 天的设备记录与 60 天日期计数，避免 Store 无限膨胀
  const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10);
  for (const [k, v] of Object.entries(h.devices)) if (v.date < cutoff) delete h.devices[k];
  const dateCutoff = new Date(Date.parse(`${today}T00:00:00Z`) - 60 * 86400000).toISOString().slice(0, 10);
  for (const k of Object.keys(h.byDate)) if (k < dateCutoff) delete h.byDate[k];
  h.byDate[today] = todayCount + 1;
  h.total += 1;
  return { ok: true, message: "谢谢你的爱心，Pengu 开心地转了个圈 ❤️", total: h.total, todayCount: todayCount + 1, remaining: HEART_DEVICE_DAILY_CAP - dev.count };
}
export type FoodKey = keyof typeof FOODS;
const FOOD_KEYS = Object.keys(FOODS) as FoodKey[];

export function shanghaiNow(): { date: string; hour: number; minute: number } {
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
export function addDays(dateStr: string, n: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000);
}
const clamp100 = (v: number) => Math.max(0, Math.min(100, v));

export interface PetRow {
  name: string; hunger: number; mood: number; energy: number;
  level: number; exp: number; sleeping: number; coins: number;
  invFish: number; invNoodle: number; invIcecream: number; invMilk: number;
  reminder: string; lastRemindDate: string; economySince: string;
  angry: number; angryDays: number; angryPenaltyDate: string;
  missedDates: string; lastTs: number;
}
export interface LogRow { id: number; date: string; title: string; body: string; tags: string; checkText: string }
export interface ChatRow { id: number; role: "me" | "pet"; text: string }
/** 错题卡点本（功能 4/6）：卡点/错题/解决办法，Pengu 优先提醒复习未解决项。 */
export interface MistakeRow {
  id: number; title: string; detail: string; solution: string; tags: string;
  status: "open" | "resolved"; createdDate: string;
  reviewCount: number; lastReviewedDate: string;
}
export interface Store {
  pet: PetRow; checkins: string[]; logs: LogRow[]; chat: ChatRow[];
  nextLogId: number; nextChatId: number;
  /** 一次性数据迁移幂等标记（importStore 写入，普通操作不改）。 */
  _migration?: { id: string; at: string };
  /** 复习自测奖励防刷：当日已领次数 + 已发奖 attemptId（幂等）。 */
  quiz?: { date: string; rewarded: number; attemptIds: string[] };
  /** 成就徽章累计计数：专注完成次数、自测答对累计（徽章判定用）。 */
  stats?: { focusCount: number; quizCorrect: number };
  /** 成就徽章解锁记录 id -> 解锁日期，防重复庆祝。 */
  badges?: Record<string, string>;
  mistakes?: MistakeRow[]; nextMistakeId?: number;
  messages?: MessageRow[]; nextMessageId?: number;
  outfit?: OutfitState;
  hearts?: HeartsState;
  countdowns?: CountdownItem[]; nextCountdownId?: number;
  diary?: DiaryEntry[]; nextDiaryId?: number;
  courses?: CourseRow[]; nextCourseId?: number;
  favoritePlayers?: string[];
}

export interface PetView {
  name: string; hunger: number; mood: number; energy: number;
  level: number; exp: number; expNeed: number;
  sleeping: boolean; coins: number;
  inventory: { fish: number; noodle: number; icecream: number; milk: number };
  reminder: string; angry: boolean; angryDays: number;
  checkedToday: boolean; streak: number; totalCheckins: number;
  today: string; planDayIndex: number;
  quizRewardedToday: number; quizRewardCap: number;
  outfit: OutfitState;
}
export interface PetConfigStatus {
  writeConfigured: boolean;
  authConfigured: boolean;
  missing: string[];
}
export interface State {
  pet: PetView; checkins: string[]; logs: LogRow[]; chat: ChatRow[]; isOwner: boolean;
  config?: PetConfigStatus;
  /** 成就徽章墙（访客可看）。 */
  badges: BadgeView[];
  stats: { focusCount: number; quizCorrect: number };
  /** 错题卡点本（访客只读，主人增删改）。 */
  mistakes: MistakeRow[];
  /** 留言板：访客只看已审核，主人看全部（含待审核）。 */
  messages: MessageRow[];
  /** Pengu 换装（与 pet.outfit 同一份，访客可见）。 */
  outfit: OutfitState;
  /** 访客爱心计数（不含设备哈希）。 */
  hearts: { total: number; today: number };
  countdowns: CountdownItem[];
  diary: DiaryEntry[];
  courses: CourseRow[];
  favoritePlayers: string[];
}
export interface ActionResult { ok: boolean; message: string; say: string; pet: PetView; leveled: boolean; effect?: string[]; anim?: string; newBadges?: BadgeView[] }

export function defaultPet(): PetRow {
  return {
    name: "小企鹅", hunger: 80, mood: 85, energy: 90, level: 1, exp: 0,
    sleeping: 0, coins: 0, invFish: 0, invNoodle: 0, invIcecream: 0, invMilk: 0,
    reminder: "09:30", lastRemindDate: "", economySince: shanghaiNow().date,
    angry: 0, angryDays: 0, angryPenaltyDate: "", missedDates: "[]", lastTs: Date.now(),
  };
}
export function defaultStore(): Store {
  return { pet: defaultPet(), checkins: [], logs: [], chat: [], nextLogId: 1, nextChatId: 1, mistakes: [], nextMistakeId: 1, messages: [], nextMessageId: 1, outfit: { owned: [], equipped: {} }, hearts: { total: 0, byDate: {}, devices: {} }, countdowns: [], nextCountdownId: 1, diary: [], nextDiaryId: 1, courses: [], nextCourseId: 1, favoritePlayers: [] };
}

/** 旧版简化站状态迁移：checkins 对象、bag 背包、coins/exp 一并保留，
 *  避免丢打卡记录导致同一天重复发奖（60 金币事件根源）。 */
export function migrateOldStore(old: Record<string, unknown>): Store {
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

/* ---------- pet logic (ported from cloud actions.ts) ---------- */
export function applyDecay(pet: PetRow): void {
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
export function streakOf(dates: string[], today: string): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let s = 0;
  while (set.has(cursor)) { s++; cursor = addDays(cursor, -1); }
  return s;
}
export function evaluateAnger(pet: PetRow, dates: string[]): void {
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
export function gainExp(pet: PetRow, n: number): boolean {
  pet.exp += n;
  let leveled = false;
  while (pet.exp >= 40 + (pet.level - 1) * 30) {
    pet.exp -= 40 + (pet.level - 1) * 30;
    pet.level++;
    leveled = true;
  }
  return leveled;
}
export function inventoryOf(pet: PetRow): Record<FoodKey, number> {
  return { fish: pet.invFish, noodle: pet.invNoodle, icecream: pet.invIcecream, milk: pet.invMilk };
}
export function setInventory(pet: PetRow, key: FoodKey, value: number): void {
  if (key === "fish") pet.invFish = value;
  else if (key === "noodle") pet.invNoodle = value;
  else if (key === "icecream") pet.invIcecream = value;
  else pet.invMilk = value;
}
export function inventoryText(pet: PetRow): string {
  const inv = inventoryOf(pet);
  const parts = FOOD_KEYS.filter((k) => inv[k] > 0).map((k) => `${FOODS[k].name} ×${inv[k]}`);
  return parts.length ? parts.join(" · ") : "背包空空，完成今天任务打卡领食物";
}
export function toView(pet: PetRow, dates: string[], outfit?: OutfitState): PetView {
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
    quizRewardedToday: 0, quizRewardCap: QUIZ_DAILY_CAP,
    outfit: normalizeOutfit(outfit),
  };
}
export function refreshStore(s: Store): { s: Store; pet: PetRow; dates: string[]; view: PetView } {
  applyDecay(s.pet);
  evaluateAnger(s.pet, s.checkins);
  s.pet.lastTs = Date.now();
  return { s, pet: s.pet, dates: s.checkins, view: toView(s.pet, s.checkins, s.outfit) };
}
export function normalizeStore(raw: unknown): Store {
  if (raw && typeof raw === "object" && (raw as Store).pet) {
    const s = { ...defaultStore(), ...(raw as Store) };
    const st = (s.stats ?? {}) as Partial<NonNullable<Store["stats"]>>;
    s.stats = {
      focusCount: Math.max(0, Math.floor(Number(st.focusCount) || 0)),
      quizCorrect: Math.max(0, Math.floor(Number(st.quizCorrect) || 0)),
    };
    const badges: Record<string, string> = {};
    if (s.badges && typeof s.badges === "object") {
      for (const [k, v] of Object.entries(s.badges)) {
        if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) badges[k.slice(0, 40)] = v;
      }
    }
    s.badges = badges;
    const mistakes: MistakeRow[] = [];
    if (Array.isArray(s.mistakes)) {
      for (const m of s.mistakes.slice(0, 500)) {
        if (!m || typeof m !== "object" || typeof m.title !== "string" || !m.title.trim()) continue;
        mistakes.push({
          id: Number.isInteger(m.id) ? m.id : mistakes.length + 1,
          title: m.title.slice(0, 200),
          detail: typeof m.detail === "string" ? m.detail.slice(0, 4000) : "",
          solution: typeof m.solution === "string" ? m.solution.slice(0, 4000) : "",
          tags: typeof m.tags === "string" ? m.tags.slice(0, 200) : "",
          status: m.status === "resolved" ? "resolved" : "open",
          createdDate: /^\d{4}-\d{2}-\d{2}$/.test(m.createdDate ?? "") ? m.createdDate : shanghaiNow().date,
          reviewCount: Math.max(0, Math.floor(Number(m.reviewCount) || 0)),
          lastReviewedDate: /^\d{4}-\d{2}-\d{2}$/.test(m.lastReviewedDate ?? "") ? m.lastReviewedDate : "",
        });
      }
    }
    s.mistakes = mistakes;
    s.nextMistakeId = Math.max(mistakes.reduce((n, m) => Math.max(n, m.id), 0) + 1, Math.floor(Number(s.nextMistakeId) || 1));
    const messages: MessageRow[] = [];
    if (Array.isArray(s.messages)) {
      for (const m of s.messages.slice(-500)) {
        if (!m || typeof m !== "object" || typeof m.text !== "string" || !m.text.trim()) continue;
        messages.push({
          id: Number.isInteger(m.id) ? m.id : messages.length + 1,
          name: typeof m.name === "string" ? m.name.slice(0, 20) : "路过的小伙伴",
          text: m.text.slice(0, 300),
          status: m.status === "approved" ? "approved" : "pending",
          createdAt: typeof m.createdAt === "string" ? m.createdAt : "",
        });
      }
    }
    s.messages = messages;
    s.nextMessageId = Math.max(messages.reduce((n, m) => Math.max(n, m.id), 0) + 1, Math.floor(Number(s.nextMessageId) || 1));
    s.outfit = normalizeOutfit(s.outfit);
    s.hearts = normalizeHearts(s.hearts);
    s.countdowns = normalizeCountdowns(s.countdowns);
    s.nextCountdownId = Math.max(1, Math.floor(Number(s.nextCountdownId) || 1));
    s.diary = normalizeDiary(s.diary);
    s.nextDiaryId = Math.max(1, Math.floor(Number(s.nextDiaryId) || 1));
    s.courses = normalizeCourses(s.courses);
    s.nextCourseId = Math.max(1, Math.floor(Number(s.nextCourseId) || 1));
    s.favoritePlayers = normalizeFavoritePlayers(s.favoritePlayers);
    return s;
  }
  if (raw && typeof raw === "object") return migrateOldStore(raw as Record<string, unknown>);
  return defaultStore();
}
export function stateFromStore(s: Store, isOwner: boolean, config?: PetConfigStatus): State {
  const { view } = refreshStore(s);
  view.quizRewardedToday = s.quiz?.date === view.today ? s.quiz.rewarded : 0;
  const logs = [...s.logs].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  // 隐私：聊天记录只给主人（Cookie/同步密钥）；访客只看宠物状态与学习日志。
  return {
    pet: view, checkins: s.checkins, logs, chat: isOwner ? s.chat.slice(-50) : [], isOwner, config,
    badges: evaluateBadges(badgeMetrics(s), s.badges ?? {}),
    stats: { focusCount: s.stats?.focusCount ?? 0, quizCorrect: s.stats?.quizCorrect ?? 0 },
    mistakes: [...(s.mistakes ?? [])].sort((a, b) =>
      (a.status === b.status ? b.id - a.id : a.status === "open" ? -1 : 1)),
    messages: [...(s.messages ?? [])]
      .filter((m) => isOwner || m.status === "approved")
      .sort((a, b) => b.id - a.id).slice(0, 100),
    outfit: normalizeOutfit(s.outfit),
    hearts: { total: normalizeHearts(s.hearts).total, today: normalizeHearts(s.hearts).byDate[view.today] ?? 0 },
    countdowns: normalizeCountdowns(s.countdowns),
    diary: normalizeDiary(s.diary).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 30),
    courses: normalizeCourses(s.courses).length ? normalizeCourses(s.courses) : DEFAULT_COURSES,
    favoritePlayers: normalizeFavoritePlayers(s.favoritePlayers),
  };
}

/* ---------- 成就徽章 ---------- */
export function badgeMetrics(s: Store): BadgeMetrics {
  return {
    checkins: s.checkins,
    logDates: s.logs.map((l) => l.date),
    level: s.pet.level,
    quizCorrect: s.stats?.quizCorrect ?? 0,
    focusCount: s.stats?.focusCount ?? 0,
  };
}
/** 写操作后同步解锁记录并把新徽章挂到结果上供前端庆祝（只写 Store，随主操作一起持久化）。 */
export function withBadges<T extends ActionResult>(s: Store, result: T): T {
  if (!result.ok) return result;
  const { recorded, newly } = syncBadgeUnlocks(badgeMetrics(s), s.badges, shanghaiNow().date);
  s.badges = recorded;
  if (newly.length) result.newBadges = newly;
  return result;
}

/* ---------- core operations ---------- */
export interface CheckinOutcome extends ActionResult {
  checkinInsert?: { checkin_date: string; reward_coins: number; food: FoodKey };
}
export function applyCheckin(s: Store, checkinTableHasToday = false): CheckinOutcome {
  const { pet, dates } = refreshStore(s);
  const today = shanghaiNow().date;
  // 双保险：checkins 表里已有今天记录（别的标签/设备先打的）就不重复发奖
  if (!dates.includes(today) && checkinTableHasToday) {
    s.checkins = [...dates, today].sort();
    const msg = `今天已经打卡过啦，奖励也领过啦，累计 ${s.checkins.length} 天。现在有 ${pet.coins} 金币，背包：${inventoryText(pet)}。明天完成任务再领，我盯着你哦。`;
    return { ok: false, message: msg, say: "今天已经打卡过啦，奖励也领过啦", pet: toView(pet, s.checkins, s.outfit), leveled: false };
  }
  if (dates.includes(today)) {
    const msg = `今天已经打卡过啦，奖励也领过啦，累计 ${dates.length} 天。现在有 ${pet.coins} 金币，背包：${inventoryText(pet)}。明天完成任务再领，我盯着你哦。`;
    return { ok: false, message: msg, say: "今天已经打卡过啦，奖励也领过啦", pet: toView(pet, dates, s.outfit), leveled: false };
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
  return withBadges(s, { ok: true, message, say, pet: toView(pet, newDates, s.outfit), leveled, checkinInsert: { checkin_date: today, reward_coins: coinReward, food: giftKey } });
}

export function applyFeed(s: Store, key: FoodKey): ActionResult {
  const { pet, dates } = refreshStore(s);
  const food = FOODS[key];
  const view = () => toView(pet, dates, s.outfit);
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
  const line = food.lines[Math.floor(Math.random() * food.lines.length)] ?? food.lines[0];
  const effect = [
    `饱腹 +${Math.round(pet.hunger - before.hunger)}`,
    ...(pet.mood > before.mood ? [`心情 +${Math.round(pet.mood - before.mood)}`] : []),
    ...(pet.energy > before.energy ? [`精力 +${Math.round(pet.energy - before.energy)}`] : []),
  ];
  return withBadges(s, {
    ok: true,
    message: `${line}（${food.tag} · ${payText}，饱腹 ${Math.round(pet.hunger)}）${pet.angry ? "不过喂食哄不好我，完成今天的学习任务打卡我才消气。" : ""}`,
    say: pet.angry ? `${line}…但我还在生气哦` : line,
    pet: view(), leveled, effect, anim: `feed-${key}`,
  });
}

export function applyPlay(s: Store, kind: PlayKey = "pat"): ActionResult {
  const { pet, dates } = refreshStore(s);
  const view = () => toView(pet, dates, s.outfit);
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
  const line = play.lines[Math.floor(Math.random() * play.lines.length)] ?? play.lines[0];
  const effect = [
    ...(pet.mood > before.mood ? [`心情 +${Math.round(pet.mood - before.mood)}`] : []),
    ...(pet.energy < before.energy ? [`精力 ${Math.round(pet.energy - before.energy)}`] : []),
  ];
  return withBadges(s, { ok: true, message: `${line}（${play.name} · 心情 ${Math.round(pet.mood)}）`, say: line, pet: view(), leveled, effect, anim: `play-${kind}` });
}

export function applySleepToggle(s: Store, sleep: boolean): ActionResult {
  const { pet, dates } = refreshStore(s);
  const view = () => toView(pet, dates, s.outfit);
  if (sleep && pet.sleeping) return { ok: false, message: "我已经睡着啦，Zzz…", say: "Zzz…", pet: view(), leveled: false };
  if (!sleep && !pet.sleeping) return { ok: false, message: "我醒着呢，精神得很！", say: "我醒着呢！", pet: view(), leveled: false };
  pet.sleeping = sleep ? 1 : 0;
  pet.lastTs = Date.now();
  return sleep
    ? { ok: true, message: "晚安，我眯一会儿。精力恢复满了我会自己醒，面板里也能叫醒我。", say: "晚安，我眯一会儿恢复精力", pet: view(), leveled: false }
    : { ok: true, message: "睡饱啦，精力满满！开始学习吧。", say: "睡饱啦，精力满满！", pet: view(), leveled: false };
}


export function applyBuyOutfit(s: Store, id: string): ActionResult {
  const { pet, dates } = refreshStore(s);
  const item = OUTFITS.find((x) => x.id === id);
  const view = () => toView(pet, dates, s.outfit);
  if (!item) return { ok: false, message: "这件装扮不存在哦。", say: "这件装扮不存在", pet: view(), leveled: false };
  s.outfit = normalizeOutfit(s.outfit);
  if (s.outfit.owned.includes(id)) {
    return { ok: false, message: `「${item.name}」已经拥有啦，不重复扣金币。点它就能穿上。`, say: "这件已经有啦", pet: view(), leveled: false };
  }
  if (pet.coins < item.price) {
    return { ok: false, message: `金币不够买「${item.name}」：要 ${item.price} 金币，你只有 ${pet.coins}。完成学习任务打卡攒金币吧。`, say: "金币不够，先打卡攒金币", pet: view(), leveled: false };
  }
  pet.coins -= item.price;
  pet.mood = clamp100(pet.mood + 6);
  s.outfit.owned.push(id);
  s.outfit.equipped[item.slot] = id;
  pet.lastTs = Date.now();
  return { ok: true, message: `买下「${item.name}」${item.emoji} 花了 ${item.price} 金币，还剩 ${pet.coins}，已经穿上啦！`, say: `新装扮「${item.name}」，好看吗？`, pet: view(), leveled: false, effect: [item.emoji, "心情 +6"] };
}
export function applyEquipOutfit(s: Store, slot: string, id: string): ActionResult {
  const { pet, dates } = refreshStore(s);
  s.outfit = normalizeOutfit(s.outfit);
  const view = () => toView(pet, dates, s.outfit);
  const slots: OutfitSlot[] = ["head", "face", "neck", "body"];
  if (!slots.includes(slot as OutfitSlot)) {
    return { ok: false, message: "装扮部位不正确（head/face/neck/body）。", say: "部位不对哦", pet: view(), leveled: false };
  }
  const sl = slot as OutfitSlot;
  if (!id) {
    const removed = OUTFITS.find((x) => x.id === s.outfit.equipped[sl]);
    delete s.outfit.equipped[sl];
    pet.lastTs = Date.now();
    return { ok: true, message: removed ? `脱下「${removed.name}」啦` : "这个部位本来就没穿装扮。", say: removed ? `脱下${removed.name}啦` : "清清爽爽啦", pet: view(), leveled: false };
  }
  const item = OUTFITS.find((x) => x.id === id);
  if (!item || item.slot !== sl) {
    return { ok: false, message: "这件装扮和部位对不上哦。", say: "装扮部位对不上", pet: view(), leveled: false };
  }
  if (!s.outfit.owned.includes(id)) {
    return { ok: false, message: "这件装扮还没买哦，先用金币买下再穿。", say: "还没买这件装扮", pet: view(), leveled: false };
  }
  s.outfit.equipped[sl] = id;
  pet.lastTs = Date.now();
  return { ok: true, message: `穿上「${item.name}」${item.emoji}`, say: `穿上${item.name}啦`, pet: view(), leveled: false, effect: [item.emoji] };
}

export function applyAddCountdown(s: Store, title: string, date: string, note: string): { ok: boolean; message: string; countdowns: CountdownItem[] } {
  s.countdowns = normalizeCountdowns(s.countdowns);
  const t = title.trim().slice(0, 40);
  if (!t) return { ok: false, message: "倒计时标题不能为空。", countdowns: s.countdowns };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    return { ok: false, message: "日期格式不正确，要用 YYYY-MM-DD。", countdowns: s.countdowns };
  }
  if (s.countdowns.length >= 20) return { ok: false, message: "自定义倒计时最多 20 个，先删掉旧的吧。", countdowns: s.countdowns };
  const id = `custom-${s.nextCountdownId ?? 1}`;
  s.nextCountdownId = (s.nextCountdownId ?? 1) + 1;
  s.countdowns.push({ id, title: t, date, note: note.trim().slice(0, 80), builtin: false });
  return { ok: true, message: `已添加倒计时「${t}」（${date}）`, countdowns: s.countdowns };
}
export function applyDeleteCountdown(s: Store, id: string): { ok: boolean; message: string; countdowns: CountdownItem[] } {
  s.countdowns = normalizeCountdowns(s.countdowns);
  const before = s.countdowns.length;
  s.countdowns = s.countdowns.filter((x) => x.id !== id);
  return s.countdowns.length < before
    ? { ok: true, message: "倒计时已删除。", countdowns: s.countdowns }
    : { ok: false, message: "没找到这个倒计时（内置节点不能删）。", countdowns: s.countdowns };
}

/* ---------- Pengu 心情日记：按真实状态生成，主人可编辑，访客只读 ---------- */
export interface DiaryEntry { id: number; date: string; mood: number; emoji: string; text: string; source: "auto" | "owner" }
export function normalizeDiary(raw: unknown): DiaryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({
      id: Math.max(1, Math.floor(Number(x.id) || 1)),
      date: typeof x.date === "string" ? x.date : "",
      mood: clamp100(Number(x.mood) || 0),
      emoji: typeof x.emoji === "string" ? x.emoji.slice(0, 4) : "🐧",
      text: typeof x.text === "string" ? x.text.trim().slice(0, 500) : "",
      source: x.source === "owner" ? "owner" as const : "auto" as const,
    }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.text)
    .slice(0, 90);
}
export function diaryEmoji(mood: number, angry: boolean): string {
  if (angry) return "😤";
  return mood >= 85 ? "🥳" : mood >= 70 ? "😊" : mood >= 50 ? "🐧" : mood >= 30 ? "🥺" : "😢";
}
export function composeDiaryText(s: Store, today: string): string {
  const pet = s.pet;
  const checked = s.checkins.includes(today);
  const todayLogs = s.logs.filter((l) => l.date === today);
  const heartsToday = normalizeHearts(s.hearts).byDate[today] ?? 0;
  const wearing = OUTFITS.filter((x) => normalizeOutfit(s.outfit).equipped[x.slot] === x.id).map((x) => x.name);
  const parts: string[] = [];
  parts.push(pet.angry ? "今天有点生气，因为学习任务还没完成，我在冰面上跺了好久脚。" :
    pet.mood >= 85 ? "今天心情超好，滑冰都带风！" :
    pet.mood >= 70 ? "今天心情不错，陪主人学习很有劲。" :
    pet.mood >= 50 ? "今天心情平平，陪主人慢慢推进。" : "今天有点没精神，需要主人陪陪我。");
  parts.push(checked ? "主人今天完成了学习打卡，金币和食物都到账啦。" : "主人今天还没打卡，我在旁边小声催他。");
  if (todayLogs.length) parts.push(`今天记了 ${todayLogs.length} 篇学习日志：《${todayLogs.map((l) => l.title).join("》《")}》，我都背下来啦。`);
  else parts.push("今天还没有新的学习日志，我的知识库在等投喂。");
  if (heartsToday > 0) parts.push(`收到了 ${heartsToday} 颗访客爱心，心里暖暖的。`);
  if (wearing.length) parts.push(`今天穿了${wearing.join("、")}，好看吗？`);
  parts.push(`现在饱腹 ${Math.round(pet.hunger)}、心情 ${Math.round(pet.mood)}、精力 ${Math.round(pet.energy)}，金币 ${pet.coins} 枚。明天也要一起进步！`);
  return parts.join("");
}
export function applyGenerateDiary(s: Store, today: string): { ok: boolean; message: string; diary: DiaryEntry[] } {
  const { pet } = refreshStore(s);
  s.diary = normalizeDiary(s.diary);
  const existing = s.diary.find((d) => d.date === today);
  if (existing?.source === "owner") {
    return { ok: false, message: "今天的日记主人已经亲手改过啦，不覆盖。", diary: s.diary };
  }
  const entry: DiaryEntry = {
    id: existing?.id ?? (s.nextDiaryId ?? 1), date: today,
    mood: Math.round(pet.mood), emoji: diaryEmoji(pet.mood, Boolean(pet.angry)),
    text: composeDiaryText(s, today), source: "auto",
  };
  if (!existing) s.nextDiaryId = (s.nextDiaryId ?? 1) + 1;
  s.diary = [entry, ...s.diary.filter((d) => d.date !== today)].slice(0, 90);
  return { ok: true, message: "Pengu 的今日心情日记写好啦 📔", diary: s.diary };
}
export function applyEditDiary(s: Store, id: number, text: string): { ok: boolean; message: string; diary: DiaryEntry[] } {
  s.diary = normalizeDiary(s.diary);
  const entry = s.diary.find((d) => d.id === id);
  const t = text.trim().slice(0, 500);
  if (!entry) return { ok: false, message: "没找到这篇日记。", diary: s.diary };
  if (!t) return { ok: false, message: "日记内容不能为空。", diary: s.diary };
  entry.text = t; entry.source = "owner";
  return { ok: true, message: "日记已保存。", diary: s.diary };
}
export function applyDeleteDiary(s: Store, id: number): { ok: boolean; message: string; diary: DiaryEntry[] } {
  s.diary = normalizeDiary(s.diary);
  const before = s.diary.length;
  s.diary = s.diary.filter((d) => d.id !== id);
  return s.diary.length < before
    ? { ok: true, message: "日记已删除。", diary: s.diary }
    : { ok: false, message: "没找到这篇日记。", diary: s.diary };
}

/* ---------- 课程进度墙：主人编辑，访客只读 ---------- */
export type CourseStatus = "todo" | "doing" | "done" | "paused";
export interface CourseRow { id: number; title: string; provider: string; progress: number; status: CourseStatus; note: string }
export const DEFAULT_COURSES: CourseRow[] = [
  { id: 1, title: "Python + AI 大模型零基础到项目实战", provider: "黑马程序员 · B站", progress: 0, status: "todo", note: "第 1–2 周主线，12 月 28 日开工" },
  { id: 2, title: "FastAPI 接口开发", provider: "黑马程序员 / 官方文档", progress: 0, status: "todo", note: "路由、Pydantic、接口文档" },
  { id: 3, title: "C++ 算法刷题", provider: "代码随想录", progress: 0, status: "todo", note: "每天 1 道，兼顾考研复试机试" },
  { id: 4, title: "SQL 与数据库", provider: "第 3–4 周计划", progress: 0, status: "todo", note: "增删改查、连接查询、索引" },
  { id: 5, title: "RAG 知识库问答", provider: "第 7–9 周主项目", progress: 0, status: "todo", note: "文档切分、向量检索、引用来源" },
];
export function normalizeCourses(raw: unknown): CourseRow[] {
  if (!Array.isArray(raw)) return [];
  const statuses: CourseStatus[] = ["todo", "doing", "done", "paused"];
  return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({
      id: Math.max(1, Math.floor(Number(x.id) || 1)),
      title: typeof x.title === "string" ? x.title.trim().slice(0, 60) : "",
      provider: typeof x.provider === "string" ? x.provider.trim().slice(0, 40) : "",
      progress: Math.max(0, Math.min(100, Math.round(Number(x.progress) || 0))),
      status: statuses.includes(x.status as CourseStatus) ? x.status as CourseStatus : "todo" as CourseStatus,
      note: typeof x.note === "string" ? x.note.trim().slice(0, 80) : "",
    }))
    .filter((x) => x.title)
    .slice(0, 30);
}
function materializeCourses(s: Store): CourseRow[] {
  s.courses = normalizeCourses(s.courses);
  if (!s.courses.length) {
    s.courses = DEFAULT_COURSES.map((c) => ({ ...c }));
    s.nextCourseId = Math.max(s.nextCourseId ?? 1, DEFAULT_COURSES.length + 1);
  }
  return s.courses;
}
export function applySaveCourse(s: Store, input: { id?: number; title: string; provider: string; progress: number; status: string; note: string }):
  { ok: boolean; message: string; courses: CourseRow[] } {
  const courses = materializeCourses(s);
  const title = input.title.trim().slice(0, 60);
  if (!title) return { ok: false, message: "课程名称不能为空。", courses };
  const progress = Math.max(0, Math.min(100, Math.round(Number(input.progress) || 0)));
  const status: CourseStatus = (["todo", "doing", "done", "paused"] as string[]).includes(input.status)
    ? input.status as CourseStatus : progress >= 100 ? "done" : progress > 0 ? "doing" : "todo";
  const row: CourseRow = {
    id: input.id && courses.some((c) => c.id === input.id) ? input.id : (s.nextCourseId ?? courses.length + 1),
    title, provider: input.provider.trim().slice(0, 40),
    progress: status === "done" ? 100 : progress, status, note: input.note.trim().slice(0, 80),
  };
  if (input.id && courses.some((c) => c.id === input.id)) {
    s.courses = courses.map((c) => c.id === row.id ? row : c);
  } else {
    if (courses.length >= 30) return { ok: false, message: "课程最多 30 门。", courses };
    s.nextCourseId = row.id + 1;
    s.courses = [...courses, row];
  }
  return { ok: true, message: `课程「${title}」已保存（${row.progress}%）`, courses: s.courses };
}
export function applyDeleteCourse(s: Store, id: number): { ok: boolean; message: string; courses: CourseRow[] } {
  const courses = materializeCourses(s);
  s.courses = courses.filter((c) => c.id !== id);
  return s.courses.length < courses.length
    ? { ok: true, message: "课程已删除。", courses: s.courses }
    : { ok: false, message: "没找到这门课程。", courses };
}

export function normalizeFavoritePlayers(raw: unknown): string[] {
  return Array.isArray(raw)
    ? [...new Set(raw.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(x)))].slice(0, 40)
    : [];
}
export function applyToggleFavoritePlayer(s: Store, id: string): { ok: boolean; message: string; favoritePlayers: string[]; collected: boolean } {
  s.favoritePlayers = normalizeFavoritePlayers(s.favoritePlayers);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return { ok: false, message: "球员标识不正确。", favoritePlayers: s.favoritePlayers, collected: false };
  const collected = !s.favoritePlayers.includes(id);
  s.favoritePlayers = collected ? [...s.favoritePlayers, id] : s.favoritePlayers.filter((x) => x !== id);
  return { ok: true, message: collected ? "球员卡已收藏 ⭐" : "已取消收藏。", favoritePlayers: s.favoritePlayers, collected };
}

/* ---------- 乐观更新预测（前端点击瞬间反馈，服务端结果为准） ----------
 * 用当前 PetView 重建近似 Store 后跑同一套 applyFeed/applyPlay，
 * 保证动画/数值/拒绝原因与服务端一致；失败时前端回滚到快照。 */
function storeFromView(state: State): Store {
  const p = state.pet;
  return {
    pet: {
      name: p.name, hunger: p.hunger, mood: p.mood, energy: p.energy,
      level: p.level, exp: p.exp, sleeping: p.sleeping ? 1 : 0, coins: p.coins,
      invFish: p.inventory.fish, invNoodle: p.inventory.noodle,
      invIcecream: p.inventory.icecream, invMilk: p.inventory.milk,
      reminder: p.reminder, lastRemindDate: "", economySince: p.today,
      angry: p.angry ? 1 : 0, angryDays: p.angryDays, angryPenaltyDate: "",
      missedDates: "[]", lastTs: Date.now(),
    },
    checkins: [...state.checkins], logs: state.logs, chat: state.chat,
    nextLogId: 1, nextChatId: 1,
    stats: state.stats ? { ...state.stats } : { focusCount: 0, quizCorrect: 0 },
    badges: Object.fromEntries((state.badges ?? []).filter((b) => b.unlocked).map((b) => [b.id, b.unlockedAt ?? p.today])),
    outfit: normalizeOutfit(p.outfit),
  };
}
export function optimisticFeed(state: State, key: FoodKey): ActionResult {
  return applyFeed(storeFromView(state), key);
}
export function optimisticSleepToggle(state: State, sleep: boolean): ActionResult {
  return applySleepToggle(storeFromView(state), sleep);
}
export function optimisticCheckin(state: State): ActionResult {
  return applyCheckin(storeFromView(state));
}
export function optimisticFocusComplete(state: State, minutes: number): ActionResult {
  return applyFocusComplete(storeFromView(state), minutes);
}
export function optimisticRenamePet(state: State, name: string): ActionResult {
  return applyRenamePet(storeFromView(state), name);
}
export function optimisticSetReminder(state: State, time: string): ActionResult {
  return applySetReminder(storeFromView(state), time);
}
export function optimisticBuyOutfit(state: State, id: string): ActionResult {
  return applyBuyOutfit(storeFromView(state), id);
}
export function optimisticEquipOutfit(state: State, slot: string, id: string): ActionResult {
  return applyEquipOutfit(storeFromView(state), slot, id);
}
export function optimisticPlay(state: State, kind: PlayKey): ActionResult {
  // 生气状态无法从 PetView 精确重建（漏打卡历史不在视图里），直接按服务端文案拒绝。
  if (state.pet.angry) {
    return {
      ok: false,
      message: "哼，我还在生气，不想玩。完成今天的学习任务打卡，领到金币和食物，我就消气陪你玩。",
      say: "哼，生气中不想玩。先完成今天任务打卡哄我",
      pet: state.pet, leveled: false,
    };
  }
  return applyPlay(storeFromView(state), kind);
}

/* ---------- local chat fallback (commands execute for real) ---------- */
export interface LocalReplyPet {
  coins: number; hunger: number; mood: number; energy: number; level: number; angry: boolean;
  inventoryText: string;
}
export function localReply(t: string, pet: LocalReplyPet, dates: string[], logs: LogRow[] = [], badges: BadgeView[] = [], githubText = "", mistakes: MistakeRow[] = [], henanText = ""): string {
  const sortedLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  // GitHub 项目动态：基于服务端缓存的公开数据回答（功能 3/6）。
  if (/github|仓库|提交|推送了什么|项目动态|最近.*项目|更新了什么/i.test(t)) {
    return githubText || "GitHub 动态在项目页同步展示哦，仓库卡片和最近提交时间线都在那里，点「项目」页看看 🐧";
  }
  if (/徽章|成就/.test(t)) {
    const got = badges.filter((b) => b.unlocked);
    const next = badges.filter((b) => !b.unlocked)
      .sort((a, b) => b.progress / b.goal - a.progress / a.goal)[0];
    return got.length
      ? `你已经解锁 ${got.length}/${badges.length} 枚徽章啦 🏅 ${got.map((b) => `${b.emoji}「${b.name}」`).join("、")}。${next ? `下一枚最接近的是「${next.name}」（${next.progress}/${next.goal}，${next.desc}）。` : "全部集齐啦！"}徽章墙在关于我页和宠物面板里。`
      : "还没解锁徽章呢。完成第一次学习打卡，就能拿到第一枚「初次打卡」🐣";
  }
  if (/错题|卡点|复习.*卡|卡住/.test(t)) return mistakesReviewText(mistakes);
  // 出生/生日：从学习日志里找诞生记录（如《小企鹅的诞生》2026-12-25 20:00）。
  if (/出生|生日|诞生|什么时候来到|哪天来到/.test(t)) {
    const birth = sortedLogs.find((l) => /诞生|出生/.test(`${l.title}${l.body}`));
    if (birth) {
      return `我记得很清楚哦 🐧 学习日志《${birth.title}》里写着：${birth.body}（${birth.date}）。那天我来到 zoyare 身边，开始陪你学习啦。`;
    }
    return "我的出生记录还没写进学习日志呢。把《小企鹅的诞生》补进日志，我就能准确告诉你啦。";
  }
  // 学习日志/笔记查询：列最近记录，或按标题/正文关键词找。
  if (/日志|笔记|学习内容|学了什么|学了啥|记录了什么|最近学/.test(t)) {
    if (!sortedLogs.length) return "学习日志还是空的呢。学完写一篇日志，我就能随时帮你回忆学了什么。";
    const keyword = t.replace(/日志|笔记|学习内容|学了什么|学了啥|记录了什么|最近学|什么|哪些|一下|看看|查查|的|了|吗|？|\?/g, "").trim();
    const hit = keyword.length >= 2
      ? sortedLogs.find((l) => `${l.title}${l.body}${l.tags}`.includes(keyword))
      : undefined;
    if (hit) {
      return `找到了 🐧 ${hit.date}《${hit.title}》：${hit.body.slice(0, 300)}${hit.tags ? `（标签：${hit.tags}）` : ""}`;
    }
    const recent = sortedLogs.slice(0, 5)
      .map((l) => `${l.date}《${l.title}》${l.body ? `：${l.body.slice(0, 80)}` : ""}`)
      .join("\n");
    return `这是最近的学习日志，我都记得哦 🐧\n${recent}\n想问哪一篇，告诉我标题或关键词就行。`;
  }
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
    return `你有 ${pet.coins} 金币，背包：${pet.inventoryText}。金币和食物只能靠每天学习打卡领哦（30 金币 + 1 份随机食物）。`;
  if (/今天学什么|学什么|任务/.test(t)) {
    if (dayIndex < 0) return `12 月 28 日正式开工，还有 ${-dayIndex} 天。第一天学函数、列表、字典与 JSON，独立任务是命令行学习任务管理器。先热身打卡也可以哦。`;
    if (dayIndex < 14) return `今天是计划第 ${dayIndex + 1} 天，去学习日志页看今天的详细任务和验收标准。记住：跟敲理解 → 关掉教程空白重写 → 改一个需求变式。`;
    if (dayIndex < PLAN_DAYS) return `今天是计划第 ${dayIndex + 1} 天 / 84 天，第 ${Math.floor(dayIndex / 7) + 1} 周。按路线图推进，学完记得打卡领金币喂我。`;
    return "12 周计划已经走完啦，接下来是简历与投递冲刺，我陪你。";
  }
  if (/河南队|河南.*比赛|赛程|比分|下一场/.test(t)) {
    return henanText || "河南队赛程在关于我页的生活小角落同步展示哦，比赛日先写完算法题再看球 ⚽";
  }
  if (/足球|笑话/.test(t)) return refusalReply(t);
  if (/你饿|饿不饿|想吃/.test(t))
    return pet.hunger < 40 ? `有点饿啦，饱腹只有 ${Math.round(pet.hunger)}。完成今天任务打卡领食物喂我吧。` : `还不饿，饱腹 ${Math.round(pet.hunger)}，肚子圆滚滚的。`;
  if (/状态|怎么样/.test(t))
    return `饱腹 ${Math.round(pet.hunger)}、心情 ${Math.round(pet.mood)}、精力 ${Math.round(pet.energy)}，Lv.${pet.level}，${pet.coins} 金币，累计打卡 ${dates.length} 天${pet.angry ? "。而且我在生气，快打卡哄我！" : "。"}`;
  if (/你好|hi|hello/i.test(t)) return "你好呀 zoyare，我是 Pengu，你的知识库小助手 🐧 问我「最近学了什么」「今天学什么」，或者说「打卡」「喂我吃面」，我都能真的执行哦。";
  const math = t.match(/(\d+(?:\.\d+)?)\s*([+\-*/x×])\s*(\d+(?:\.\d+)?)/);
  if (math) {
    const a = Number(math[1]); const b = Number(math[3]); const op = math[2];
    const r = op === "+" ? a + b : op === "-" ? a - b : op === "/" ? (b === 0 ? NaN : a / b) : a * b;
    return Number.isNaN(r) ? "除数不能是 0 哦。" : `${a} ${op} ${b} = ${Math.round(r * 100) / 100}。算完啦，继续学习吧。`;
  }
  return refusalReply(t);
}


export function applyRenamePet(s: Store, name: string): ActionResult {
  const { pet, dates } = refreshStore(s);
  pet.name = name.trim().slice(0, 12) || pet.name;
  pet.lastTs = Date.now();
  return { ok: true, message: `好呀，以后就叫我${pet.name}`, say: `好呀，以后就叫我${pet.name}`, pet: toView(pet, dates, s.outfit), leveled: false };
}
export function applySetReminder(s: Store, time: string): ActionResult {
  const { pet, dates } = refreshStore(s);
  pet.reminder = time;
  pet.lastRemindDate = "";
  pet.lastTs = Date.now();
  return { ok: true, message: `好，每天 ${time} 还没打卡的话，我就冒出来喊你开始学习。`, say: `好，每天 ${time} 我喊你开始学习`, pet: toView(pet, dates, s.outfit), leveled: false };
}
export function applyMarkReminded(s: Store): { ok: boolean } {
  refreshStore(s);
  s.pet.lastRemindDate = shanghaiNow().date;
  s.pet.lastTs = Date.now();
  return { ok: true };
}
export function applyFocusComplete(s: Store, minutes: number): ActionResult {
  const { pet, dates } = refreshStore(s);
  pet.mood = clamp100(pet.mood + 10);
  const leveled = gainExp(pet, minutes >= 25 ? 15 : 5);
  pet.lastTs = Date.now();
  const rest = minutes <= 5;
  if (!rest) {
    s.stats = { focusCount: (s.stats?.focusCount ?? 0) + 1, quizCorrect: s.stats?.quizCorrect ?? 0 };
  }
  return withBadges(s, {
    ok: true,
    message: rest ? "休息结束啦，继续加油！" : "专注完成！这一段学得很扎实。起来活动一下，喝口水；今天任务全部学完后打卡，就能领 30 金币 + 1 份随机食物喂我。",
    say: rest ? "休息结束，继续加油" : "专注完成！学完记得打卡领金币和食物",
    pet: toView(pet, dates, s.outfit), leveled,
  });
}
/* ---------- 复习自测：基于学习日志出题、判题、奖励防刷 ---------- */
export interface QuizQuestion {
  attemptId: string; question: string; keywords: string[];
  logTitle: string; logDate: string; explanation: string;
}
function quizKeywords(log: LogRow): string[] {
  const raw = `${log.title} ${log.tags.replace(/[,，]/g, " ")} ${log.body}`;
  const words = raw.match(/[A-Za-z][A-Za-z0-9+#.-]{1,}|[\u4e00-\u9fa5]{2,6}/g) ?? [];
  const stop = new Set(["学习", "日志", "今天", "完成", "任务", "自己", "一个", "这个", "可以", "没有", "什么"]);
  return [...new Set(words.map((w) => w.trim()).filter((w) => w.length >= 2 && !stop.has(w)))].slice(0, 12);
}
export function makeQuiz(logs: LogRow[], seed = Date.now()): QuizQuestion | null {
  const pool = logs.filter((l) => l.title.trim());
  if (!pool.length) return null;
  const log = pool[Math.abs(seed) % pool.length];
  const keywords = quizKeywords(log);
  const kind = Math.abs(seed >> 3) % 3;
  const question = kind === 0
    ? `考考你 🐧 你在 ${log.date}《${log.title}》里记的要点是什么？用自己的话说说，提到关键词就算过。`
    : kind === 1
      ? `考考你 🐧 《${log.title}》是哪天写的？那天主要学了什么？`
      : `考考你 🐧 不看笔记说说：${log.date}《${log.title}》的验收/结论是什么？`;
  return {
    attemptId: `quiz-${seed}-${log.id}`,
    question, keywords: kind === 1 ? [log.date, ...keywords] : keywords,
    logTitle: log.title, logDate: log.date,
    explanation: `${log.date}《${log.title}》：${log.body.slice(0, 200) || log.checkText || "（正文为空）"}${log.checkText ? ` 验收：${log.checkText}` : ""}`,
  };
}
export function judgeQuiz(answer: string, quiz: QuizQuestion): { correct: boolean; hits: string[] } {
  const a = answer.trim().toLowerCase();
  if (a.length < 2) return { correct: false, hits: [] };
  const hits = quiz.keywords.filter((k) => a.includes(k.toLowerCase()));
  const need = quiz.keywords.length <= 2 ? 1 : 2;
  return { correct: hits.length >= need, hits };
}
export interface QuizRewardResult extends ActionResult {
  rewarded: boolean; rewardCoins: number; rewardedToday: number; cap: number; duplicate: boolean;
}
export function applyQuizReward(s: Store, attemptId: string, correct: boolean): QuizRewardResult {
  const { pet, dates } = refreshStore(s);
  const today = shanghaiNow().date;
  if (!s.quiz || s.quiz.date !== today) s.quiz = { date: today, rewarded: 0, attemptIds: [] };
  const view = () => {
    const v = toView(pet, dates, s.outfit);
    v.quizRewardedToday = s.quiz!.rewarded;
    return v;
  };
  const base = { pet: view(), leveled: false, rewardCoins: 0, rewardedToday: s.quiz.rewarded, cap: QUIZ_DAILY_CAP, duplicate: false };
  if (!correct) {
    return { ...base, ok: false, rewarded: false, message: "这题没答对，不发金币。看看讲解，下一题加油！", say: "没答对，下一题加油" };
  }
  if (s.quiz.attemptIds.includes(attemptId)) {
    return { ...base, ok: true, rewarded: false, duplicate: true, message: "这题的奖励已经领过啦，不重复发。", say: "奖励已经领过啦" };
  }
  s.stats = { focusCount: s.stats?.focusCount ?? 0, quizCorrect: (s.stats?.quizCorrect ?? 0) + 1 };
  if (s.quiz.rewarded >= QUIZ_DAILY_CAP) {
    return withBadges(s, { ...base, ok: true, rewarded: false, message: `答对啦！不过今天自测奖励已领满 ${QUIZ_DAILY_CAP} 次，明天再来领金币。`, say: "答对啦，今天奖励领满了" });
  }
  s.quiz.attemptIds = [...s.quiz.attemptIds, attemptId].slice(-50);
  s.quiz.rewarded += 1;
  pet.coins += QUIZ_REWARD_COINS;
  pet.mood = clamp100(pet.mood + 5);
  pet.lastTs = Date.now();
  return withBadges(s, {
    ok: true, rewarded: true, rewardCoins: QUIZ_REWARD_COINS,
    rewardedToday: s.quiz.rewarded, cap: QUIZ_DAILY_CAP, duplicate: false,
    message: `答对啦！奖励 ${QUIZ_REWARD_COINS} 金币（今天自测已领 ${s.quiz.rewarded}/${QUIZ_DAILY_CAP}），现在共 ${pet.coins} 金币。`,
    say: `答对啦，+${QUIZ_REWARD_COINS} 金币！`, pet: view(), leveled: false,
  });
}
export function applyAddLog(s: Store, args: Omit<LogRow, "id">): { id: number; log: LogRow; newBadges?: BadgeView[] } {
  refreshStore(s);
  const row: LogRow = { id: s.nextLogId++, ...args };
  s.logs.push(row);
  const { recorded, newly } = syncBadgeUnlocks(badgeMetrics(s), s.badges, shanghaiNow().date);
  s.badges = recorded;
  return { id: row.id, log: row, ...(newly.length ? { newBadges: newly } : {}) };
}
export function applyUpdateLog(s: Store, args: LogRow): { ok: boolean; log?: LogRow } {
  refreshStore(s);
  const i = s.logs.findIndex((l) => l.id === args.id);
  if (i < 0) return { ok: false };
  s.logs[i] = { ...args };
  return { ok: true, log: s.logs[i] };
}
export function applyDeleteLog(s: Store, id: number): { ok: boolean } {
  refreshStore(s);
  const before = s.logs.length;
  s.logs = s.logs.filter((l) => l.id !== id);
  return { ok: s.logs.length !== before };
}
/* ---------- 错题卡点本 ---------- */
export function applyAddMistake(s: Store, args: Omit<MistakeRow, "id" | "status" | "createdDate" | "reviewCount" | "lastReviewedDate"> & { status?: "open" | "resolved" }): { id: number; mistake: MistakeRow } {
  refreshStore(s);
  const row: MistakeRow = {
    id: s.nextMistakeId ?? 1, title: args.title.trim().slice(0, 200),
    detail: args.detail.slice(0, 4000), solution: args.solution.slice(0, 4000),
    tags: args.tags.slice(0, 200), status: args.status === "resolved" ? "resolved" : "open",
    createdDate: shanghaiNow().date, reviewCount: 0, lastReviewedDate: "",
  };
  s.nextMistakeId = row.id + 1;
  s.mistakes = [...(s.mistakes ?? []), row];
  return { id: row.id, mistake: row };
}
export function applyUpdateMistake(s: Store, args: MistakeRow): { ok: boolean; mistake?: MistakeRow } {
  refreshStore(s);
  const i = (s.mistakes ?? []).findIndex((m) => m.id === args.id);
  if (i < 0) return { ok: false };
  s.mistakes![i] = { ...s.mistakes![i], ...args, title: args.title.trim().slice(0, 200) };
  return { ok: true, mistake: s.mistakes![i] };
}
export function applyDeleteMistake(s: Store, id: number): { ok: boolean } {
  refreshStore(s);
  const before = (s.mistakes ?? []).length;
  s.mistakes = (s.mistakes ?? []).filter((m) => m.id !== id);
  return { ok: s.mistakes.length !== before };
}
export function applyReviewMistake(s: Store, id: number, resolved: boolean): { ok: boolean; mistake?: MistakeRow } {
  refreshStore(s);
  const m = (s.mistakes ?? []).find((x) => x.id === id);
  if (!m) return { ok: false };
  m.reviewCount += 1;
  m.lastReviewedDate = shanghaiNow().date;
  if (resolved) m.status = "resolved";
  return { ok: true, mistake: m };
}
/** Pengu 复习提醒：未解决且最久没复习的卡点优先。 */
export function mistakesReviewText(mistakes: MistakeRow[] = []): string {
  const open = mistakes.filter((m) => m.status === "open")
    .sort((a, b) => (a.lastReviewedDate || a.createdDate).localeCompare(b.lastReviewedDate || b.createdDate));
  if (!mistakes.length) return "错题卡点本还是空的呢。学的时候卡住了就记一条，Pengu 会提醒你复习，卡点一个个消灭掉 🐧";
  if (!open.length) return `错题卡点本里 ${mistakes.length} 条全部解决啦，太厉害了 🏅 继续保持，新的卡点随时记进来。`;
  const lines = open.slice(0, 5).map((m) =>
    `· 《${m.title}》${m.detail ? `：${m.detail.slice(0, 80)}` : ""}${m.solution ? ` 解决办法：${m.solution.slice(0, 80)}` : "（还没写解决办法）"}${m.reviewCount ? ` 已复习 ${m.reviewCount} 次` : " 还没复习过"}`);
  return `你有 ${open.length} 个卡点还没解决，Pengu 盯着你复习哦 🐧
${lines.join("\n")}
先复习最上面这个，搞定后在学习日志页的错题卡点本里标记解决。`;
}
/* ---------- 访客留言板 ---------- */
export function applySubmitMessage(s: Store, name: string, text: string): { id: number; message: MessageRow } {
  refreshStore(s);
  const row: MessageRow = {
    id: s.nextMessageId ?? 1, name: name.slice(0, 20), text: text.slice(0, 300),
    status: "pending", createdAt: new Date().toISOString(),
  };
  s.nextMessageId = row.id + 1;
  s.messages = [...(s.messages ?? []), row].slice(-500);
  return { id: row.id, message: row };
}
export function applyApproveMessage(s: Store, id: number): { ok: boolean } {
  refreshStore(s);
  const m = (s.messages ?? []).find((x) => x.id === id);
  if (!m) return { ok: false };
  m.status = "approved";
  return { ok: true };
}
export function applyDeleteMessage(s: Store, id: number): { ok: boolean } {
  refreshStore(s);
  const before = (s.messages ?? []).length;
  s.messages = (s.messages ?? []).filter((m) => m.id !== id);
  return { ok: s.messages.length !== before };
}
export function appendChatMessages(s: Store, messages: { role: "me" | "pet"; text: string }[]): ChatRow[] {
  refreshStore(s);
  const rows = messages.map((m) => ({ id: s.nextChatId++, role: m.role, text: m.text }));
  s.chat.push(...rows);
  s.chat = s.chat.slice(-100);
  return rows;
}

export type ChatCommand =
  | { type: "checkin" }
  | { type: "feed"; food: FoodKey }
  | { type: "openFood" }
  | { type: "play"; kind: PlayKey }
  | { type: "sleep"; sleep: boolean }
  | { type: "focus"; minutes: number }
  | { type: "reminder"; time: string }
  | { type: "rename"; name: string }
  | { type: "free" };

/* 思考气泡文案：随问题类型变化，让用户看见 Pengu 在干什么。 */
export function thinkingText(text: string): string {
  const t = text.trim();
  if (/github|仓库|提交|项目动态/i.test(t)) return "看看 GitHub 动态…";
  if (/日志|笔记|学了什么|学了啥|出生|生日|诞生|记录/.test(t)) return "翻你的笔记中…";
  if (/几号|日期|星期|周几|几点|时间/.test(t)) return "看看我的小时钟…";
  if (/今天学什么|任务|计划|路线/.test(t)) return "翻翻学习计划…";
  if (/打卡|学完了|喂|吃面|吃鱼|摸摸|滑冰|转圈|睡觉|叫醒|专注|改名|叫你/.test(t)) return "收到，马上办…";
  return "让我想想…";
}

/* ---------- Pengu 回答范围 ----------
 * 只答：学习日志/笔记、学习计划任务、宠物状态指令、网站与 zoyare 项目、
 * 日期时间、学习鼓励、基于日志的概念讲解/总结/出题。
 * 范围外本地拦截不调 DeepSeek 省额度；DeepSeek 提示同样限定。 */
export const REFUSAL_LINES = [
  "嘎？这个 Pengu 的小脑袋里没有哦，我只装了你的学习笔记～问我「最近学了什么」试试？🐧",
  "唔…这个超出我的冰屋范围啦。我是你的知识库小助手，只陪你学习：查笔记、看计划、考考你，都可以哦。",
  "扑棱扑棱～这个我答不了，我的小翅膀只翻得动学习日志。要不我考你一道复习题？",
  "嘎嘎，这个不在 Pengu 的菜单上。我的菜单是：学习笔记、今日任务、宠物状态，还有给你加油打气！",
  "这个嘛，我的冰块脑袋里没存哦。把精力留给学习吧——今天的任务完成了吗？打卡领金币喂我呀。",
  "唔，我只是一只专注学习的小企鹅，这个帮不上忙。问我日志里记了什么，我立刻翻给你看！",
] as const;
export function refusalReply(text: string): string {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return REFUSAL_LINES[h % REFUSAL_LINES.length];
}
const OUT_OF_SCOPE_RE = /天气|下雨|气温|新闻|热搜|八卦|明星|绯闻|彩票|股票|基金|币价|房价|代写|帮我写作业|写完作业|考试答案|作弊|偷看|手机号|身份证|家庭住址|他家地址|密码是多少|违法|毒品|赌博|色情|笑话|唱歌|电影推荐|电视剧|游戏攻略|外卖|订票|旅游攻略|星座|算命|占卜/;
const IN_SCOPE_RE = /学习|学了什么|学了啥|最近学|日志|笔记|计划|任务|打卡|金币|背包|徽章|成就|错题|卡点|河南队|赛程|比分|出生|生日|诞生|几号|日期|星期|周几|几点|时间|今天学|复习|自测|考考|出题|总结|概念|原理|区别|为什么|怎么理解|解释|讲讲|Python|FastAPI|RAG|Agent|C\+\+|算法|数据库|SQL|前端|后端|接口|项目|网站|github|仓库|提交|动态|Hello,? Penguin|Pengu|zoyare|简历|实习|面试|鼓励|加油|坚持不下去|好累|想放弃|专注|番茄|喂|吃面|吃鱼|摸摸|滑冰|转圈|睡觉|叫醒|提醒|状态|饿|心情|精力|饱腹|等级|经验/i;
export function isInScopeQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (OUT_OF_SCOPE_RE.test(t)) return false;
  if (classifyChat(t).type !== "free") return true;
  return IN_SCOPE_RE.test(t);
}

/**
 * 本地快速路径：能用共用数据直接回答的问题不调 DeepSeek（目标 1 秒内）。
 * 只覆盖事实查询（出生/日期时间/日志检索/金币状态/徽章/计划任务），
 * 解释、讨论、写作类问题仍走 AI，避免答非所问。
 */
export function isLocalFastQuestion(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 60) return false;
  if (/为什么|原理|区别|怎么理解|解释|讲讲|分析|写一|帮我写|代码|报错|debug/i.test(t)) return false;
  return /出生|生日|诞生|几号|日期|星期|周几|几点|现在几点|最近学|学了什么|学了啥|哪天学|哪天写|日志里|笔记里|记了什么|记录了什么|金币|背包|钱包|徽章|成就|错题|卡点|河南队|赛程|比分|下一场|你饿|饿不饿|想吃|状态|怎么样了|今天学什么|今天的任务|讲个笑话|github|仓库|提交|项目动态|最近.*项目/i.test(t);
}

export function classifyChat(text: string): ChatCommand {
  const t = text.trim();
  const rename = t.match(/^(?:请|帮我)?(?:给你)?(?:改名叫|改个名字叫|把(?:你的)?名字改成|以后叫你|就叫你|叫你)\s*[:：]?\s*[「『“"']?([^「『“"'」』”"。！？!?，,；;\s]{1,12})[」』”"']?\s*(?:吧|啦|了)?[。！!]?$/i)
    ?? t.match(/^(?:rename(?: you)? to|your name is)\s+([A-Za-z0-9 _-]{1,12})[.!]?$/i);
  if (rename?.[1]?.trim()) return { type: "rename", name: rename[1].trim().slice(0, 12) };
  const isCheckinCmd = !/打卡图|热力图|为什么|怎么|吗|？|\?/.test(t)
    && /打卡|学完了|学完啦|学好了|任务.*完成|完成了.*任务|今天.*完成了/.test(t);
  if (isCheckinCmd) return { type: "checkin" };
  if (/喂|吃面|吃鱼|冰淇淋|雪糕|牛奶/.test(t) && !/你饿|饿不饿|想吃/.test(t)) {
    if (/面/.test(t)) return { type: "feed", food: "noodle" };
    if (/鱼/.test(t)) return { type: "feed", food: "fish" };
    if (/冰淇淋|雪糕/.test(t)) return { type: "feed", food: "icecream" };
    if (/牛奶/.test(t)) return { type: "feed", food: "milk" };
    return { type: "openFood" };
  }
  if (/摸摸头|摸头|摸摸/.test(t)) return { type: "play", kind: "pat" };
  if (/滑冰/.test(t)) return { type: "play", kind: "skate" };
  if (/抛接|接小鱼|抛小鱼/.test(t)) return { type: "play", kind: "toss" };
  if (/转圈/.test(t)) return { type: "play", kind: "spin" };
  if (/陪我玩|陪玩|玩一会|玩耍|玩吧/.test(t)) return { type: "play", kind: "pat" };
  if (/叫醒|醒醒/.test(t)) return { type: "sleep", sleep: false };
  if (/睡觉|去睡|睡吧/.test(t)) return { type: "sleep", sleep: true };
  if (/专注|番茄/.test(t)) {
    const m = t.match(/(\d+)\s*分钟/);
    return { type: "focus", minutes: m ? Math.max(1, Math.min(120, Number(m[1]))) : 25 };
  }
  if (/提醒/.test(t) && /(\d{1,2})[:：点](\d{2})?/.test(t)) {
    const tm = t.match(/(\d{1,2})[:：点](\d{2})?/)!;
    const hh = String(Math.min(23, Number(tm[1]))).padStart(2, "0");
    const mm = String(Math.min(59, Number(tm[2] ?? 0))).padStart(2, "0");
    return { type: "reminder", time: `${hh}:${mm}` };
  }
  return { type: "free" };
}
