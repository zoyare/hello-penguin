// Supabase 唯一数据源的服务端读写层。
// 读/写都必须 service_role（secret key）：pet_state.state 含聊天记录，
// RLS 收紧后 anon 对 pet_state 无任何权限，publishable 回退读必然失败
// 或读到空行误导访客，故 secret 缺失时明确返回待配置状态，不回退。
// 整份 Store 用 updated_at 做 CAS，冲突重读重试。
import {
  appendChatMessages, applyAddLog, applyCheckin, applyDeleteLog, applyFeed,
  applyBuyOutfit, applyEquipOutfit, applyFocusComplete, applyMarkReminded, applyPlay, applyRenamePet,
  applyQuizReward, applySetReminder, applySleepToggle, applyUpdateLog, classifyChat,
  applyAddMistake, applyUpdateMistake, applyDeleteMistake, applyReviewMistake,
  applySubmitMessage, applyApproveMessage, applyDeleteMessage,
  evaluateBadges, badgeMetrics, isLocalFastQuestion, isInScopeQuestion, refusalReply,
  defaultStore, inventoryText, applyAddCountdown, applyDeleteCountdown, applyDeleteCourse, applyDeleteDiary, applyEditDiary, applyGenerateDiary, applySaveCourse, applyToggleFavoritePlayer, applyGiveHeart, localReply, normalizeHearts, normalizeOutfit, OUTFITS, normalizeStore, refreshStore,
  stateFromStore, toView,
  type ActionResult, type ChatRow, type FoodKey, type LogRow, type PlayKey,
  type State, type Store,
} from "./pet-core.ts";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { configStatus, serviceRoleKey, supabaseUrl } from "./pet-auth.ts";
import { getGithubActivity, githubSummaryText } from "./github.ts";
import { getHenanData, henanSummaryText } from "./henan.ts";

export class PetApiError extends Error {
  status: number;
  code: string;
  missing?: string[];
  constructor(status: number, code: string, message: string, missing?: string[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.missing = missing;
  }
}

interface PetStateRow { state: unknown; updated_at: string | null }
type DeepseekFn = (text: string, store: Store, history: ChatRow[], lang?: string) => Promise<string | null>;

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function restHeaders(key: string, extra: Record<string, string> = {}): Record<string, string> {
  // 新版 sb_publishable_/sb_secret_ 密钥不是 JWT：只放 apikey 头，
  // 不要当 Authorization: Bearer 用（Supabase 官方文档明确要求）。
  // 旧版 anon/service_role 是 JWT，兼容地同时带 Bearer。
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...extra,
  };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  return headers;
}
async function rest(path: string, key: string, init: RequestInit = {}): Promise<Response> {
  const base = supabaseUrl().replace(/\/$/, "");
  return fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: restHeaders(key, (init.headers as Record<string, string>) ?? {}),
    cache: "no-store",
  });
}

async function readRow(key: string): Promise<PetStateRow | null> {
  const res = await rest("pet_state?id=eq.zoyare&select=state,updated_at", key);
  if (!res.ok) throw new PetApiError(503, "db_read_failed", "云端数据暂时读不到，请稍后再试。");
  const rows = (await res.json()) as PetStateRow[];
  return rows[0] ?? null;
}

export async function readPetState(isOwner: boolean): Promise<State> {
  const config = configStatus();
  const key = serviceRoleKey();
  if (!supabaseUrl() || !key) {
    // secret key 未配置：不回退 publishable 读 pet_state（RLS 收紧后
    // anon 无权读含聊天的表），返回默认状态 + config 待配置标记，
    // 前端据此提示「主人模式待配置」，不拿假数据冒充真实状态。
    return stateFromStore(defaultStore(), false, config);
  }
  const row = await readRow(key);
  const store = row ? normalizeStore(row.state) : defaultStore();
  return stateFromStore(clone(store), isOwner, config);
}

/* ---------- 每日自动快照（备份/回档） ----------
 * 当天第一次成功写操作后，异步把写前 Store 存入 pet_state 备份行
 * zoyare-daily-YYYY-MM-DD（Asia/Shanghai 日期）。不阻塞响应、不拖慢
 * 操作；失败只记日志，下一个实例/次日再试，主操作不受影响。
 * 保留最近 14 天，清理更旧的 daily 行；migration 备份行永不清理。 */
const dailySnapshotAttempted = new Set<string>();
let dailySnapshotInFlight: Promise<void> = Promise.resolve();

function shanghaiDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(d);
}

async function runDailySnapshot(key: string, storeBeforeWrite: Store): Promise<void> {
  const today = shanghaiDate();
  try {
    await rest("pet_state", key, {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        id: `zoyare-daily-${today}`, state: storeBeforeWrite,
        updated_at: new Date().toISOString(),
      }),
    });
    // 清理 14 天前的 daily 快照（保留含今天在内最近 14 天）。
    const cutoff = shanghaiDate(-13);
    const res = await rest("pet_state?id=like.zoyare-daily-*&select=id", key);
    if (res.ok) {
      const rows = (await res.json()) as { id: string }[];
      for (const r of rows) {
        const date = r.id.slice("zoyare-daily-".length);
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date < cutoff) {
          await rest(`pet_state?id=eq.${encodeURIComponent(r.id)}`, key,
            { method: "DELETE", headers: { Prefer: "return=minimal" } });
        }
      }
    }
  } catch (e) {
    console.warn("[pet] 每日快照失败（不影响主操作）:", e instanceof Error ? e.message : e);
  }
}

function scheduleDailySnapshot(key: string, storeBeforeWrite: Store): void {
  const today = shanghaiDate();
  if (dailySnapshotAttempted.has(today)) return;
  dailySnapshotAttempted.add(today);
  dailySnapshotInFlight = runDailySnapshot(key, clone(storeBeforeWrite));
}

/** 仅供隔离测试等待异步快照完成。 */
export function __flushDailySnapshotForTests(): Promise<void> {
  return dailySnapshotInFlight;
}
/** 仅供隔离测试模拟新实例/新的一天。 */
export function __resetDailySnapshotForTests(): void {
  dailySnapshotAttempted.clear();
}

interface TxOutcome<T> {
  result: T;
  checkinInsert?: { checkin_date: string; reward_coins: number; food: string };
  logMirror?: { type: "add" | "update" | "delete"; log?: LogRow; id?: number };
}

async function transact<T>(
  mutator: (store: Store) => TxOutcome<T>,
  initialRow?: PetStateRow | null,
): Promise<T> {
  const config = configStatus();
  const key = serviceRoleKey();
  if (!supabaseUrl() || !key) {
    throw new PetApiError(
      503, "config_missing",
      "主人模式还没配置好：请先在 Vercel 后台填写服务端密钥和 PIN，当前只能看小企鹅。",
      config.missing,
    );
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    // 首轮可复用调用方刚读到的行（聊天快照），省一次状态往返；冲突重试仍重读。
    const row = attempt === 0 && initialRow !== undefined ? initialRow : await readRow(key);
    const store = row ? normalizeStore(clone(row.state)) : defaultStore();
    const storeBeforeWrite = clone(store);
    const outcome = mutator(store);
    const nowIso = new Date().toISOString();
    let res: Response;
    // 只回传 id/updated_at 判断 CAS 是否命中，不回整份 Store，减少往返体积。
    if (!row) {
      res = await rest("pet_state?select=id,updated_at", key, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ id: "zoyare", state: store, updated_at: nowIso }),
      });
    } else if (row.updated_at) {
      const q = `pet_state?id=eq.zoyare&updated_at=eq.${encodeURIComponent(row.updated_at)}&select=id,updated_at`;
      res = await rest(q, key, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ state: store, updated_at: nowIso }),
      });
    } else {
      // 旧行没有 updated_at 时无法 CAS；写入后后续行都会带时间戳。
      res = await rest("pet_state?id=eq.zoyare&select=id,updated_at", key, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ state: store, updated_at: nowIso }),
      });
    }
    if (res.ok) {
      const rows = (await res.json().catch(() => [])) as unknown[];
      if (Array.isArray(rows) && rows.length > 0) {
        scheduleDailySnapshot(key, storeBeforeWrite);
        await runSideEffects(key, outcome);
        return outcome.result;
      }
      // CAS 冲突：另一端刚写入，重读后重新应用操作。
      await sleep(30 * (attempt + 1));
      continue;
    }
    if (res.status === 409) { await sleep(30 * (attempt + 1)); continue; }
    throw new PetApiError(503, "db_write_failed", "云端数据暂时写不进去，请稍后再试。");
  }
  throw new PetApiError(409, "write_conflict", "两边同时操作有点挤，请再试一次。");
}

async function runSideEffects(key: string, outcome: TxOutcome<unknown>): Promise<void> {
  try {
    if (outcome.checkinInsert) {
      await rest("checkins?on_conflict=checkin_date", key, {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(outcome.checkinInsert),
      });
    }
    const mirror = outcome.logMirror;
    if (mirror?.type === "add" && mirror.log) {
      const log = mirror.log;
      const payload = {
        client_id: String(log.id), log_date: log.date, title: log.title,
        content: log.body, check_text: log.checkText,
        tags: log.tags ? log.tags.split(/[,，]/).map((x) => x.trim()).filter(Boolean) : [],
        updated_at: new Date().toISOString(),
      };
      const res = await rest("study_logs?on_conflict=client_id", key, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        // 安全迁移 SQL 未执行时新列不存在，回退旧镜像字段；JSON 仍是主数据源。
        await rest("study_logs", key, {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({
            log_date: log.date, title: log.title, content: log.body, tags: payload.tags,
          }),
        });
      }
    } else if (mirror?.type === "update" && mirror.log) {
      const log = mirror.log;
      await rest(`study_logs?client_id=eq.${encodeURIComponent(String(log.id))}`, key, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          log_date: log.date, title: log.title, content: log.body,
          check_text: log.checkText,
          tags: log.tags ? log.tags.split(/[,，]/).map((x) => x.trim()).filter(Boolean) : [],
          updated_at: new Date().toISOString(),
        }),
      });
    } else if (mirror?.type === "delete" && mirror.id != null) {
      await rest(`study_logs?client_id=eq.${encodeURIComponent(String(mirror.id))}`, key, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" },
      });
    }
  } catch { /* 镜像/防重表失败不回滚主 Store；checkins JSON 记录仍防重 */ }
}

async function checkinTableHasToday(): Promise<boolean> {
  const key = serviceRoleKey();
  if (!key || !supabaseUrl()) return false;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  try {
    const res = await rest(`checkins?checkin_date=eq.${today}&select=checkin_date`, key);
    if (!res.ok) return false;
    const rows = (await res.json()) as unknown[];
    return Array.isArray(rows) && rows.length > 0;
  } catch { return false; }
}

const FOODS = ["fish", "noodle", "icecream", "milk"];
const PLAYS = ["pat", "skate", "toss", "spin"];
function badRequest(message: string): PetApiError {
  return new PetApiError(400, "bad_request", message);
}
function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}
function strArg(args: Record<string, unknown>, name: string, max = 2000): string {
  const v = args[name];
  if (typeof v !== "string") throw badRequest(`参数 ${name} 不正确。`);
  return v.slice(0, max);
}

export interface ChatActionResult {
  reply: string; say: string; pet: State["pet"];
  directive: { type: "focus" | "openFood" | "none"; minutes: number };
  userMsg: ChatRow; petMsg: ChatRow; anim?: string; effect?: string[];
  newBadges?: import("./badges.ts").BadgeView[];
}

async function chatCommand(textRaw: string, deepseek?: DeepseekFn, lang?: string): Promise<ChatActionResult> {
  const text = textRaw.trim().slice(0, 1000);
  if (!text) throw badRequest("消息不能为空。");
  const cmd = classifyChat(text);

  if (cmd.type === "free") {
    // 先读快照生成回复，再用 CAS 一次性追加两条，避免重试重复调用 DeepSeek。
    const key = serviceRoleKey();
    if (!supabaseUrl() || !key) {
      throw new PetApiError(503, "config_missing", "主人模式还没配置好，当前只能看小企鹅。", configStatus().missing);
    }
    const row = await readRow(key);
    const snapshot = row ? normalizeStore(clone(row.state)) : defaultStore();
    refreshStore(snapshot);
    const history = snapshot.chat.slice(-4);
    // 本地快速路径：出生/日期/日志检索/金币状态/徽章等事实问题
    // 直接用共用数据回答，不调 DeepSeek，常见问题 1 秒内返回。
    const inScope = isInScopeQuestion(text);
    const fastLocal = !inScope || isLocalFastQuestion(text);
    // GitHub 动态问题：用服务端缓存的公开数据本地回答，不调 DeepSeek。
    const githubText = inScope && /github|仓库|提交|项目动态|最近.*项目/i.test(text)
      ? githubSummaryText(await getGithubActivity())
      : "";
    const henanText = inScope && /河南队|赛程|比分|下一场/.test(text)
      ? henanSummaryText(await getHenanData()) : "";
    const ai = inScope && !fastLocal && deepseek ? await deepseek(text, snapshot, history, lang) : null;
    const reply = !inScope ? refusalReply(text) : ai ?? `${localReply(text, {
      coins: snapshot.pet.coins, hunger: snapshot.pet.hunger, mood: snapshot.pet.mood,
      energy: snapshot.pet.energy, level: snapshot.pet.level, angry: !!snapshot.pet.angry,
      inventoryText: inventoryText(snapshot.pet),
    }, snapshot.checkins, snapshot.logs, evaluateBadges(badgeMetrics(snapshot), snapshot.badges ?? {}), githubText, snapshot.mistakes ?? [], henanText)}${ai || fastLocal ? "" : "\n（DeepSeek 未配置或暂时不可用，这是本地问答回复）"}`;
    return transact((store) => {
      const [userMsg, petMsg] = appendChatMessages(store, [
        { role: "me", text }, { role: "pet", text: reply },
      ]) as [ChatRow, ChatRow];
      return {
        result: {
          reply, say: "", pet: toView(store.pet, store.checkins, store.outfit),
          directive: { type: "none" as const, minutes: 0 }, userMsg, petMsg,
        },
      };
    }, row);
  }

  const tableHas = cmd.type === "checkin" ? await checkinTableHasToday() : false;
  return transact((store) => {
    const userMsg: ChatRow = { id: store.nextChatId++, role: "me", text };
    store.chat.push(userMsg);
    let reply = "";
    let say = "";
    let directive: ChatActionResult["directive"] = { type: "none", minutes: 0 };
    let anim: string | undefined;
    let effect: string[] | undefined;
    let newBadges: ChatActionResult["newBadges"];
    let checkinInsert: TxOutcome<unknown>["checkinInsert"];
    const fromResult = (r: ActionResult) => {
      reply = r.message; say = r.say; anim = r.anim; effect = r.effect; newBadges = r.newBadges;
      if (newBadges?.length) {
        const names = newBadges.map((b) => `${b.emoji}「${b.name}」`).join("、");
        reply += `\n🏅 解锁新徽章：${names}！去关于我页的徽章墙看看。`;
        say = `解锁新徽章 ${names}！`;
      }
    };
    switch (cmd.type) {
      case "checkin": {
        const r = applyCheckin(store, tableHas);
        checkinInsert = r.checkinInsert;
        fromResult(r);
        break;
      }
      case "feed": fromResult(applyFeed(store, cmd.food)); break;
      case "play": fromResult(applyPlay(store, cmd.kind)); break;
      case "sleep": fromResult(applySleepToggle(store, cmd.sleep)); break;
      case "openFood": {
        refreshStore(store);
        directive = { type: "openFood", minutes: 0 };
        reply = `想喂我什么？小鱼干、热汤面、冰淇淋、热牛奶，面板里选一个吧。先吃背包里的（${inventoryText(store.pet)}），没有就花金币买，你有 ${store.pet.coins} 金币。`;
        break;
      }
      case "focus": {
        refreshStore(store);
        if (store.pet.sleeping) store.pet.sleeping = 0;
        directive = { type: "focus", minutes: cmd.minutes };
        reply = `开始${cmd.minutes <= 5 ? "休息" : "专注"} ${cmd.minutes} 分钟，我安安静静陪着你，时间到喊你。`;
        say = cmd.minutes <= 5 ? `休息 ${cmd.minutes} 分钟，我陪你放空` : `开始专注 ${cmd.minutes} 分钟，我安静陪你`;
        break;
      }
      case "reminder": fromResult(applySetReminder(store, cmd.time)); break;
      case "rename": fromResult(applyRenamePet(store, cmd.name)); break;
      default: break;
    }
    const petMsg: ChatRow = { id: store.nextChatId++, role: "pet", text: reply };
    store.chat.push(petMsg);
    store.chat = store.chat.slice(-100);
    store.pet.lastTs = Date.now();
    return {
      result: {
        reply, say, pet: toView(store.pet, store.checkins, store.outfit), directive, userMsg, petMsg, anim, effect, newBadges,
      },
      checkinInsert,
    };
  });
}

/* ---------- importStore：一次性数据迁移（仅同步密钥） ----------
 * Muse 云端版服务端把完整 Store 推过来覆盖 Supabase。
 * 导入前备份当前 pet_state（本地 backups/ 文件尽力而为——Vercel
 * serverless 文件系统只读/临时，生产以 Supabase 备份行 + 响应回传
 * backupStore 为准，调用方落盘到 workspace）；migrationId 幂等；
 * 写入走 updated_at CAS；checkins 表与 study_logs 镜像随后对齐。 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidDate(v: unknown): v is string {
  if (typeof v !== "string" || !DATE_RE.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}
function numField(v: unknown, name: string, min: number, max: number, integer = false): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max
    || (integer && !Number.isInteger(v))) {
    throw badRequest(`导入数据字段 ${name} 不合法。`);
  }
  return v;
}
function strField(v: unknown, name: string, max: number, allowEmpty = true): string {
  if (typeof v !== "string" || v.length > max || (!allowEmpty && !v.trim())) {
    throw badRequest(`导入数据字段 ${name} 不合法。`);
  }
  return v;
}

/** 严格校验并构造干净 Store（未知字段丢弃）；非法抛 400，绝不写库。 */
export function validateImportStore(raw: unknown): Store {
  const s = asRecord(raw);
  const p = asRecord(s.pet);
  if (!s.pet || typeof s.pet !== "object") throw badRequest("导入数据缺少 pet。");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  const pet = {
    name: strField(p.name, "pet.name", 50, false),
    hunger: numField(p.hunger, "pet.hunger", 0, 100),
    mood: numField(p.mood, "pet.mood", 0, 100),
    energy: numField(p.energy, "pet.energy", 0, 100),
    level: numField(p.level, "pet.level", 1, 999, true),
    exp: numField(p.exp, "pet.exp", 0, 100000),
    sleeping: numField(p.sleeping, "pet.sleeping", 0, 1, true),
    coins: numField(p.coins, "pet.coins", 0, 1_000_000_000, true),
    invFish: numField(p.invFish, "pet.invFish", 0, 100000, true),
    invNoodle: numField(p.invNoodle, "pet.invNoodle", 0, 100000, true),
    invIcecream: numField(p.invIcecream, "pet.invIcecream", 0, 100000, true),
    invMilk: numField(p.invMilk, "pet.invMilk", 0, 100000, true),
    reminder: strField(p.reminder, "pet.reminder", 5),
    lastRemindDate: strField(p.lastRemindDate ?? "", "pet.lastRemindDate", 10),
    economySince: strField(p.economySince, "pet.economySince", 10),
    angry: numField(p.angry, "pet.angry", 0, 1, true),
    angryDays: numField(p.angryDays, "pet.angryDays", 0, 10000, true),
    angryPenaltyDate: strField(p.angryPenaltyDate ?? "", "pet.angryPenaltyDate", 10),
    missedDates: strField(p.missedDates ?? "[]", "pet.missedDates", 5000),
    lastTs: numField(p.lastTs ?? Date.now(), "pet.lastTs", 0, Number.MAX_SAFE_INTEGER),
  };
  if (!/^\d{2}:\d{2}$/.test(pet.reminder)) throw badRequest("导入数据字段 pet.reminder 不合法。");
  for (const [name, v] of [["pet.lastRemindDate", pet.lastRemindDate],
    ["pet.angryPenaltyDate", pet.angryPenaltyDate]] as const) {
    if (v !== "" && !isValidDate(v)) throw badRequest(`导入数据字段 ${name} 不合法。`);
  }
  if (!isValidDate(pet.economySince)) throw badRequest("导入数据字段 pet.economySince 不合法。");
  let missed: unknown;
  try { missed = JSON.parse(pet.missedDates); } catch { throw badRequest("导入数据字段 pet.missedDates 不合法。"); }
  if (!Array.isArray(missed) || missed.length > 1000 || !missed.every(isValidDate)) {
    throw badRequest("导入数据字段 pet.missedDates 不合法。");
  }

  if (!Array.isArray(s.checkins) || s.checkins.length > 10000) throw badRequest("导入数据 checkins 不合法。");
  const checkins = [...new Set(s.checkins as unknown[])];
  if (!checkins.every(isValidDate)) throw badRequest("导入数据 checkins 含非法日期。");
  if (checkins.some((d) => (d as string) > today)) throw badRequest("导入数据 checkins 含未来日期。");
  checkins.sort();

  if (!Array.isArray(s.logs) || s.logs.length > 5000) throw badRequest("导入数据 logs 不合法。");
  const logIds = new Set<number>();
  const logs: LogRow[] = (s.logs as unknown[]).map((rawLog) => {
    const l = asRecord(rawLog);
    const id = numField(l.id, "logs.id", 1, Number.MAX_SAFE_INTEGER, true);
    if (logIds.has(id)) throw badRequest("导入数据 logs id 重复。");
    logIds.add(id);
    const date = strField(l.date, "logs.date", 10);
    if (!isValidDate(date) || date > today) throw badRequest("导入数据 logs.date 不合法。");
    return {
      id, date,
      title: strField(l.title, "logs.title", 200),
      body: strField(l.body, "logs.body", 20000),
      tags: strField(l.tags ?? "", "logs.tags", 500),
      checkText: strField(l.checkText ?? "", "logs.checkText", 2000),
    };
  });

  if (!Array.isArray(s.chat) || s.chat.length > 1000) throw badRequest("导入数据 chat 不合法。");
  const chatIds = new Set<number>();
  const chat: ChatRow[] = (s.chat as unknown[]).map((rawMsg) => {
    const m = asRecord(rawMsg);
    const id = numField(m.id, "chat.id", 1, Number.MAX_SAFE_INTEGER, true);
    if (chatIds.has(id)) throw badRequest("导入数据 chat id 重复。");
    chatIds.add(id);
    if (m.role !== "me" && m.role !== "pet") throw badRequest("导入数据 chat.role 不合法。");
    return { id, role: m.role, text: strField(m.text, "chat.text", 4000) };
  });

  const nextLogId = numField(s.nextLogId, "nextLogId", 1, Number.MAX_SAFE_INTEGER, true);
  const nextChatId = numField(s.nextChatId, "nextChatId", 1, Number.MAX_SAFE_INTEGER, true);
  if (logs.length && nextLogId <= Math.max(...logIds)) throw badRequest("导入数据 nextLogId 不合法。");
  if (chat.length && nextChatId <= Math.max(...chatIds)) throw badRequest("导入数据 nextChatId 不合法。");

  // 复习自测防刷记录随导入保留（缺失/非法则丢弃，不阻断迁移）
  let quiz: Store["quiz"];
  if (s.quiz && typeof s.quiz === "object") {
    const q = asRecord(s.quiz);
    if (typeof q.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.date)
      && Number.isInteger(q.rewarded) && (q.rewarded as number) >= 0 && (q.rewarded as number) <= 3
      && Array.isArray(q.attemptIds)) {
      quiz = {
        date: q.date, rewarded: q.rewarded as number,
        attemptIds: q.attemptIds.filter((x): x is string => typeof x === "string").slice(-50),
      };
    }
  }
  // 成就徽章计数/解锁记录随导入保留（缺失/非法则丢弃，不阻断迁移）
  let stats: Store["stats"];
  if (s.stats && typeof s.stats === "object") {
    const st = asRecord(s.stats);
    const fc = Number(st.focusCount); const qc = Number(st.quizCorrect);
    if (Number.isFinite(fc) && Number.isFinite(qc)) {
      stats = { focusCount: Math.max(0, Math.floor(fc)), quizCorrect: Math.max(0, Math.floor(qc)) };
    }
  }
  let badges: Store["badges"];
  if (s.badges && typeof s.badges === "object") {
    badges = {};
    for (const [k, v] of Object.entries(asRecord(s.badges))) {
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) badges[k.slice(0, 40)] = v;
    }
  }
  const extra = normalizeStore({ pet, checkins, logs, chat, nextLogId, nextChatId, quiz, stats, badges,
    mistakes: Array.isArray(s.mistakes) ? s.mistakes : [], nextMistakeId: s.nextMistakeId,
    messages: Array.isArray(s.messages) ? s.messages : [], nextMessageId: s.nextMessageId,
    outfit: normalizeOutfit(s.outfit), hearts: normalizeHearts(s.hearts), countdowns: s.countdowns, nextCountdownId: s.nextCountdownId, diary: s.diary, nextDiaryId: s.nextDiaryId, courses: s.courses, nextCourseId: s.nextCourseId, favoritePlayers: s.favoritePlayers });
  return { pet, checkins: checkins as string[], logs, chat, nextLogId, nextChatId, quiz, stats, badges,
    mistakes: extra.mistakes, nextMistakeId: extra.nextMistakeId,
    messages: extra.messages, nextMessageId: extra.nextMessageId, outfit: extra.outfit, hearts: extra.hearts, countdowns: extra.countdowns, nextCountdownId: extra.nextCountdownId, diary: extra.diary, nextDiaryId: extra.nextDiaryId, courses: extra.courses, nextCourseId: extra.nextCourseId, favoritePlayers: extra.favoritePlayers };
}

export interface ImportResult {
  ok: true;
  imported: boolean;
  alreadyImported: boolean;
  migrationId: string;
  backupId: string | null;
  backupFile: string | null;
  /** 导入前的完整旧 Store，调用方应落盘到 workspace/backups/ 私有备份。 */
  backupStore: Store | null;
  warnings: string[];
  state: State;
}

async function backupCurrentStore(
  key: string, oldStore: Store, migrationId: string,
): Promise<{ backupId: string | null; backupFile: string | null; warnings: string[] }> {
  const warnings: string[] = [];
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupId = `zoyare-backup-${stamp}-${migrationId}`.slice(0, 180);
  // 1) 本地文件备份（本地/自托管时落到 backups/；Vercel 上只读会失败，走警告）
  let backupFile: string | null = null;
  try {
    const dir = process.env.PET_BACKUP_DIR || path.join(process.cwd(), "backups");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `pet_state-${stamp}-${migrationId}.json`);
    await writeFile(file, JSON.stringify(
      { backedUpAt: new Date().toISOString(), migrationId, store: oldStore }, null, 2), "utf8");
    backupFile = file;
  } catch {
    warnings.push("服务端本地文件备份不可用（serverless 文件系统），已用 Supabase 备份行 + 响应回传 backupStore 代替，请调用方落盘。");
  }
  // 2) Supabase 备份行（生产环境的主要持久备份）
  let savedId: string | null = null;
  try {
    const res = await rest("pet_state", key, {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ id: backupId, state: oldStore, updated_at: new Date().toISOString() }),
    });
    if (res.ok) savedId = backupId;
    else warnings.push(`Supabase 备份行写入失败（HTTP ${res.status}）。`);
  } catch {
    warnings.push("Supabase 备份行写入失败（网络错误）。");
  }
  return { backupId: savedId, backupFile, warnings };
}

/** checkins 表按导入日期重建/补齐：删多余、补缺失，已有行保留原奖励信息。 */
async function syncCheckinsTable(key: string, dates: string[]): Promise<string[]> {
  const warnings: string[] = [];
  try {
    const res = await rest("checkins?select=checkin_date", key);
    if (!res.ok) return [`checkins 表读取失败（HTTP ${res.status}），未对齐。`];
    const existing = ((await res.json()) as { checkin_date: string }[]).map((r) => r.checkin_date);
    const want = new Set(dates);
    for (const d of existing.filter((d) => !want.has(d))) {
      const del = await rest(`checkins?checkin_date=eq.${encodeURIComponent(d)}`, key,
        { method: "DELETE", headers: { Prefer: "return=minimal" } });
      if (!del.ok) warnings.push(`checkins 表删除多余日期 ${d} 失败（HTTP ${del.status}）。`);
    }
    const missing = dates.filter((d) => !existing.includes(d));
    if (missing.length) {
      const ins = await rest("checkins?on_conflict=checkin_date", key, {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(missing.map((d) => ({ checkin_date: d, reward_coins: 30, food: null }))),
      });
      if (!ins.ok) warnings.push(`checkins 表补齐失败（HTTP ${ins.status}）。`);
    }
  } catch {
    warnings.push("checkins 表对齐失败（网络错误），主 Store 已导入。");
  }
  return warnings;
}

/** study_logs 镜像按导入 logs 对齐；安全迁移 SQL 未执行时回退旧字段重建。 */
async function syncStudyLogsMirror(key: string, logs: LogRow[]): Promise<string[]> {
  const warnings: string[] = [];
  const tagsOf = (l: LogRow) => l.tags ? l.tags.split(/[,，]/).map((x) => x.trim()).filter(Boolean) : [];
  try {
    const probe = await rest("study_logs?select=id,client_id", key);
    if (probe.ok) {
      const existing = (await probe.json()) as { id: number; client_id: string | null }[];
      const wantIds = new Set(logs.map((l) => String(l.id)));
      for (const row of existing) {
        if (row.client_id == null || !wantIds.has(row.client_id)) {
          const del = await rest(`study_logs?id=eq.${row.id}`, key,
            { method: "DELETE", headers: { Prefer: "return=minimal" } });
          if (!del.ok) warnings.push(`study_logs 镜像删除旧行失败（HTTP ${del.status}）。`);
        }
      }
      for (const log of logs) {
        const up = await rest("study_logs?on_conflict=client_id", key, {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            client_id: String(log.id), log_date: log.date, title: log.title,
            content: log.body, check_text: log.checkText, tags: tagsOf(log),
            updated_at: new Date().toISOString(),
          }),
        });
        if (!up.ok) warnings.push(`study_logs 镜像写入日志 ${log.id} 失败（HTTP ${up.status}）。`);
      }
    } else {
      // 旧表结构（无 client_id）：整表重建镜像，主 Store JSON 仍是数据源。
      const del = await rest("study_logs?id=gt.0", key,
        { method: "DELETE", headers: { Prefer: "return=minimal" } });
      if (!del.ok) warnings.push(`study_logs 旧镜像清理失败（HTTP ${del.status}）。`);
      if (logs.length) {
        const ins = await rest("study_logs", key, {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify(logs.map((l) => ({
            log_date: l.date, title: l.title, content: l.body, tags: tagsOf(l),
          }))),
        });
        if (!ins.ok) warnings.push(`study_logs 旧镜像重建失败（HTTP ${ins.status}）。`);
      }
    }
  } catch {
    warnings.push("study_logs 镜像对齐失败（网络错误），主 Store 已导入。");
  }
  return warnings;
}

async function importStore(args: Record<string, unknown>): Promise<ImportResult> {
  const migrationId = typeof args.migrationId === "string" ? args.migrationId : "";
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(migrationId)) {
    throw badRequest("migrationId 不合法（1-128 位字母/数字/._-）。");
  }
  const storeRaw = args.store && typeof args.store === "object" ? args.store : args;
  const incoming = validateImportStore(storeRaw); // 先校验，非法绝不触碰线上数据
  const config = configStatus();
  const key = serviceRoleKey();
  if (!supabaseUrl() || !key) {
    throw new PetApiError(503, "config_missing",
      "主人模式还没配置好，无法导入数据。", config.missing);
  }
  let backedUpForUpdatedAt: string | null | undefined;
  let backup: Awaited<ReturnType<typeof backupCurrentStore>> | null = null;
  let backupStore: Store | null = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await readRow(key);
    const current = row ? normalizeStore(clone(row.state)) : defaultStore();
    if (current._migration?.id === migrationId) {
      return {
        ok: true, imported: false, alreadyImported: true, migrationId,
        backupId: backup?.backupId ?? null, backupFile: backup?.backupFile ?? null,
        backupStore, warnings: backup?.warnings ?? [],
        state: stateFromStore(clone(current), true, config),
      };
    }
    if (backedUpForUpdatedAt !== (row?.updated_at ?? null)) {
      backupStore = clone(current);
      backup = await backupCurrentStore(key, current, migrationId);
      backedUpForUpdatedAt = row?.updated_at ?? null;
      if (!backup.backupId && !backup.backupFile) {
        throw new PetApiError(503, "backup_failed",
          "导入前备份失败，已中止导入，线上数据未改动。");
      }
    }
    const next: Store = clone(incoming);
    next.pet.lastTs = Date.now(); // 避免导入后按旧时间戳双重衰减
    next._migration = { id: migrationId, at: new Date().toISOString() };
    const nowIso = new Date().toISOString();
    let res: Response;
    if (!row) {
      res = await rest("pet_state", key, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ id: "zoyare", state: next, updated_at: nowIso }),
      });
    } else if (row.updated_at) {
      res = await rest(
        `pet_state?id=eq.zoyare&updated_at=eq.${encodeURIComponent(row.updated_at)}`, key, {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify({ state: next, updated_at: nowIso }),
        });
    } else {
      res = await rest("pet_state?id=eq.zoyare", key, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ state: next, updated_at: nowIso }),
      });
    }
    if (res.ok) {
      const rows = (await res.json().catch(() => [])) as unknown[];
      if (Array.isArray(rows) && rows.length > 0) {
        const warnings = [
          ...(backup?.warnings ?? []),
          ...await syncCheckinsTable(key, next.checkins),
          ...await syncStudyLogsMirror(key, next.logs),
        ];
        return {
          ok: true, imported: true, alreadyImported: false, migrationId,
          backupId: backup?.backupId ?? null, backupFile: backup?.backupFile ?? null,
          backupStore, warnings,
          state: stateFromStore(clone(next), true, config),
        };
      }
      await sleep(30 * (attempt + 1)); // CAS 冲突：重读（可能已被同一迁移导入）
      continue;
    }
    if (res.status === 409) { await sleep(30 * (attempt + 1)); continue; }
    throw new PetApiError(503, "db_write_failed", "导入写入失败，线上数据未改动，请稍后再试。");
  }
  throw new PetApiError(409, "write_conflict", "导入时两边同时操作有点挤，请用同一 migrationId 重试。");
}

export async function executePetAction(
  action: string,
  argsRaw: unknown,
  opts: { deepseek?: DeepseekFn; syncAuthorized?: boolean } = {},
): Promise<unknown> {
  const args = asRecord(argsRaw);
  switch (action) {
    case "checkin": {
      const tableHas = await checkinTableHasToday();
      return transact((store) => {
        const r = applyCheckin(store, tableHas);
        return { result: r, checkinInsert: r.checkinInsert };
      });
    }
    case "feed": {
      const food = strArg(args, "food", 20);
      if (!FOODS.includes(food)) throw badRequest("食物不正确。");
      return transact((store) => ({ result: applyFeed(store, food as FoodKey) }));
    }
    case "play": {
      const kind = typeof args.kind === "string" ? args.kind : "pat";
      if (!PLAYS.includes(kind)) throw badRequest("陪玩方式不正确。");
      return transact((store) => ({ result: applyPlay(store, kind as PlayKey) }));
    }
    case "sleepToggle":
      return transact((store) => ({ result: applySleepToggle(store, Boolean(args.sleep)) }));
    case "renamePet":
      return transact((store) => ({ result: applyRenamePet(store, strArg(args, "name", 50)) }));
    case "buyOutfit": {
      // 云端契约：buyOutfit { item }（兼容旧 { id }）
      const item = typeof args.item === "string" && args.item ? args.item.slice(0, 50) : strArg(args, "id", 50);
      return transact((store) => ({ result: applyBuyOutfit(store, item) }));
    }
    case "equipOutfit": {
      // 云端契约：equipOutfit { slot, item }，item="" 卸下该部位（兼容旧 { id }）
      const item = typeof args.item === "string" ? args.item.slice(0, 50)
        : typeof args.id === "string" ? args.id.slice(0, 50) : "";
      let slot = typeof args.slot === "string" ? args.slot.slice(0, 20) : "";
      if (!slot && item) slot = OUTFITS.find((x) => x.id === item)?.slot ?? "";
      return transact((store) => ({ result: applyEquipOutfit(store, slot, item) }));
    }
    case "addCountdown": {
      const title = strArg(args, "title", 40);
      const date = strArg(args, "date", 10);
      const note = typeof args.note === "string" ? args.note.slice(0, 80) : "";
      return transact((store) => ({ result: applyAddCountdown(store, title, date, note) }));
    }
    case "deleteCountdown": {
      const id = strArg(args, "id", 40);
      return transact((store) => ({ result: applyDeleteCountdown(store, id) }));
    }
    case "generateDiary":
      return transact((store) => ({ result: applyGenerateDiary(store, shanghaiDate()) }));
    case "editDiary": {
      const id = Math.floor(Number(args.id));
      const text = strArg(args, "text", 500);
      return transact((store) => ({ result: applyEditDiary(store, id, text) }));
    }
    case "deleteDiary": {
      const id = Math.floor(Number(args.id));
      return transact((store) => ({ result: applyDeleteDiary(store, id) }));
    }
    case "saveCourse": {
      return transact((store) => ({ result: applySaveCourse(store, {
        id: Math.floor(Number(args.id)) || undefined,
        title: strArg(args, "title", 60),
        provider: typeof args.provider === "string" ? args.provider.slice(0, 40) : "",
        progress: Number(args.progress) || 0,
        status: typeof args.status === "string" ? args.status : "",
        note: typeof args.note === "string" ? args.note.slice(0, 80) : "",
      }) }));
    }
    case "deleteCourse": {
      const id = Math.floor(Number(args.id));
      return transact((store) => ({ result: applyDeleteCourse(store, id) }));
    }
    case "toggleFavoritePlayer": {
      const id = strArg(args, "id", 40);
      return transact((store) => ({ result: applyToggleFavoritePlayer(store, id) }));
    }
    case "setReminder": {
      const time = strArg(args, "time", 10);
      if (!/^\d{2}:\d{2}$/.test(time)) throw badRequest("提醒时间不正确。");
      return transact((store) => ({ result: applySetReminder(store, time) }));
    }
    case "markReminded":
      return transact((store) => ({ result: applyMarkReminded(store) }));
    case "focusComplete": {
      const minutes = Number(args.minutes);
      if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 600) throw badRequest("专注分钟不正确。");
      return transact((store) => ({ result: applyFocusComplete(store, minutes) }));
    }
    case "quizReward": {
      // 复习自测奖励：主人 Cookie/同步密钥（action 路由已鉴权，访客 401），
      // 服务端每日上限 3 次、每次 +5 金币、attemptId 幂等防刷。
      const attemptId = strArg(args, "attemptId", 100);
      if (!attemptId) throw badRequest("attemptId 不能为空。");
      return transact((store) => ({ result: applyQuizReward(store, attemptId, args.correct === true) }));
    }
    case "addLog": {
      const payload = {
        date: strArg(args, "date", 20), title: strArg(args, "title", 200),
        body: strArg(args, "body", 20000), tags: strArg(args, "tags", 500),
        checkText: strArg(args, "checkText", 2000),
      };
      return transact((store) => {
        const r = applyAddLog(store, payload);
        return { result: { id: r.id, newBadges: r.newBadges }, logMirror: { type: "add" as const, log: r.log } };
      });
    }
    case "updateLog": {
      const payload: LogRow = {
        id: Number(args.id), date: strArg(args, "date", 20), title: strArg(args, "title", 200),
        body: strArg(args, "body", 20000), tags: strArg(args, "tags", 500),
        checkText: strArg(args, "checkText", 2000),
      };
      if (!Number.isInteger(payload.id)) throw badRequest("日志 id 不正确。");
      return transact((store) => {
        const r = applyUpdateLog(store, payload);
        return { result: { ok: r.ok }, logMirror: r.log ? { type: "update" as const, log: r.log } : undefined };
      });
    }
    case "deleteLog": {
      const id = Number(args.id);
      if (!Number.isInteger(id)) throw badRequest("日志 id 不正确。");
      return transact((store) => {
        const r = applyDeleteLog(store, id);
        return { result: r, logMirror: { type: "delete" as const, id } };
      });
    }
    case "addMistake": {
      const title = strArg(args, "title", 200);
      if (!title.trim()) throw badRequest("卡点标题不能为空。");
      return transact((store) => ({ result: applyAddMistake(store, {
        title, detail: strArg(args, "detail", 4000), solution: strArg(args, "solution", 4000),
        tags: strArg(args, "tags", 200), status: args.status === "resolved" ? "resolved" : "open",
      }) }));
    }
    case "updateMistake": {
      const id = Number(args.id);
      if (!Number.isInteger(id)) throw badRequest("卡点 id 不正确。");
      return transact((store) => ({ result: applyUpdateMistake(store, {
        id, title: strArg(args, "title", 200), detail: strArg(args, "detail", 4000),
        solution: strArg(args, "solution", 4000), tags: strArg(args, "tags", 200),
        status: args.status === "resolved" ? "resolved" : "open",
        createdDate: strArg(args, "createdDate", 20),
        reviewCount: Math.max(0, Math.floor(Number(args.reviewCount) || 0)),
        lastReviewedDate: strArg(args, "lastReviewedDate", 20),
      }) }));
    }
    case "deleteMistake": {
      const id = Number(args.id);
      if (!Number.isInteger(id)) throw badRequest("卡点 id 不正确。");
      return transact((store) => ({ result: applyDeleteMistake(store, id) }));
    }
    case "reviewMistake": {
      const id = Number(args.id);
      if (!Number.isInteger(id)) throw badRequest("卡点 id 不正确。");
      return transact((store) => ({ result: applyReviewMistake(store, id, args.resolved === true) }));
    }
    case "approveMessage": {
      const id = Number(args.id);
      if (!Number.isInteger(id)) throw badRequest("留言 id 不正确。");
      return transact((store) => ({ result: applyApproveMessage(store, id) }));
    }
    case "deleteMessage": {
      const id = Number(args.id);
      if (!Number.isInteger(id)) throw badRequest("留言 id 不正确。");
      return transact((store) => ({ result: applyDeleteMessage(store, id) }));
    }
    case "chatCommand":
      return chatCommand(strArg(args, "text", 1000), opts.deepseek, args.lang === "en" ? "en" : "zh");
    case "appendChat": {
      let messages: { role: "me" | "pet"; text: string }[] = [];
      if (Array.isArray(args.messages)) {
        messages = args.messages.slice(0, 10).map((m) => {
          const row = asRecord(m);
          const role = row.role === "pet" ? "pet" : "me";
          return { role, text: strArg(row, "text", 4000) };
        });
      } else {
        if (typeof args.userText === "string") messages.push({ role: "me", text: args.userText.slice(0, 4000) });
        if (typeof args.petText === "string") messages.push({ role: "pet", text: args.petText.slice(0, 4000) });
      }
      if (!messages.length) throw badRequest("聊天内容不能为空。");
      return transact((store) => {
        const rows = appendChatMessages(store, messages);
        return { result: { ok: true, messages: rows, pet: toView(store.pet, store.checkins, store.outfit) } };
      });
    }
    case "importStore": {
      // 一次性迁移只认同步密钥，主人 Cookie 不够（防 Cookie 泄露整库覆盖）。
      if (!opts.syncAuthorized) {
        throw new PetApiError(401, "unauthorized", "数据迁移只接受同步密钥鉴权。");
      }
      return importStore(args);
    }
    default:
      throw badRequest("未知操作。");
  }
}

/** 访客提交留言（公开入口，pet-http 做限流与内容校验后调用）。 */
export async function submitVisitorMessage(name: string, text: string): Promise<{ id: number }> {
  return transact((store) => ({ result: { id: applySubmitMessage(store, name, text).id } }));
}

/** 访客送爱心（公开窄接口）：只累加爱心计数，不触碰宠物/日志/聊天。 */
export async function giveVisitorHeart(deviceHash: string) {
  const today = shanghaiDate();
  return transact((store) => ({ result: applyGiveHeart(store, deviceHash, today) }));
}
