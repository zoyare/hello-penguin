// Supabase 唯一数据源的服务端读写层。
// 读：service_role 优先，缺失时 publishable 只读；写：必须 service_role，
// 绝不静默回退 anon 写。整份 Store 用 updated_at 做 CAS，冲突重读重试。
import {
  appendChatMessages, applyAddLog, applyCheckin, applyDeleteLog, applyFeed,
  applyFocusComplete, applyMarkReminded, applyPlay, applyRenamePet,
  applySetReminder, applySleepToggle, applyUpdateLog, classifyChat,
  defaultStore, inventoryText, localReply, normalizeStore, refreshStore,
  stateFromStore, toView,
  type ActionResult, type ChatRow, type FoodKey, type LogRow, type PlayKey,
  type State, type Store,
} from "./pet-core.ts";
import { configStatus, publishableKey, serviceRoleKey, supabaseUrl } from "./pet-auth.ts";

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
type DeepseekFn = (text: string, store: Store, history: ChatRow[]) => Promise<string | null>;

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
  const key = serviceRoleKey() || publishableKey();
  if (!supabaseUrl() || !key) {
    // env 未配置时返回默认状态 + 待配置提示，站点可读不白屏。
    return stateFromStore(defaultStore(), false, config);
  }
  const row = await readRow(key);
  const store = row ? normalizeStore(row.state) : defaultStore();
  return stateFromStore(clone(store), isOwner, config);
}

interface TxOutcome<T> {
  result: T;
  checkinInsert?: { checkin_date: string; reward_coins: number; food: string };
  logMirror?: { type: "add" | "update" | "delete"; log?: LogRow; id?: number };
}

async function transact<T>(mutator: (store: Store) => TxOutcome<T>): Promise<T> {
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
    const row = await readRow(key);
    const store = row ? normalizeStore(clone(row.state)) : defaultStore();
    const outcome = mutator(store);
    const nowIso = new Date().toISOString();
    let res: Response;
    if (!row) {
      res = await rest("pet_state", key, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ id: "zoyare", state: store, updated_at: nowIso }),
      });
    } else if (row.updated_at) {
      const q = `pet_state?id=eq.zoyare&updated_at=eq.${encodeURIComponent(row.updated_at)}`;
      res = await rest(q, key, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ state: store, updated_at: nowIso }),
      });
    } else {
      // 旧行没有 updated_at 时无法 CAS；写入后后续行都会带时间戳。
      res = await rest("pet_state?id=eq.zoyare", key, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ state: store, updated_at: nowIso }),
      });
    }
    if (res.ok) {
      const rows = (await res.json().catch(() => [])) as unknown[];
      if (Array.isArray(rows) && rows.length > 0) {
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
}

async function chatCommand(textRaw: string, deepseek?: DeepseekFn): Promise<ChatActionResult> {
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
    const history = snapshot.chat.slice(-8);
    const ai = deepseek ? await deepseek(text, snapshot, history) : null;
    const reply = ai ?? `${localReply(text, {
      coins: snapshot.pet.coins, hunger: snapshot.pet.hunger, mood: snapshot.pet.mood,
      energy: snapshot.pet.energy, level: snapshot.pet.level, angry: !!snapshot.pet.angry,
      inventoryText: inventoryText(snapshot.pet),
    }, snapshot.checkins)}${ai ? "" : "\n（DeepSeek 未配置或暂时不可用，这是本地问答回复）"}`;
    return transact((store) => {
      const [userMsg, petMsg] = appendChatMessages(store, [
        { role: "me", text }, { role: "pet", text: reply },
      ]) as [ChatRow, ChatRow];
      return {
        result: {
          reply, say: "", pet: toView(store.pet, store.checkins),
          directive: { type: "none" as const, minutes: 0 }, userMsg, petMsg,
        },
      };
    });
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
    let checkinInsert: TxOutcome<unknown>["checkinInsert"];
    const fromResult = (r: ActionResult) => {
      reply = r.message; say = r.say; anim = r.anim; effect = r.effect;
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
      default: break;
    }
    const petMsg: ChatRow = { id: store.nextChatId++, role: "pet", text: reply };
    store.chat.push(petMsg);
    store.chat = store.chat.slice(-100);
    store.pet.lastTs = Date.now();
    return {
      result: {
        reply, say, pet: toView(store.pet, store.checkins), directive, userMsg, petMsg, anim, effect,
      },
      checkinInsert,
    };
  });
}

export async function executePetAction(
  action: string,
  argsRaw: unknown,
  opts: { deepseek?: DeepseekFn } = {},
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
    case "addLog": {
      const payload = {
        date: strArg(args, "date", 20), title: strArg(args, "title", 200),
        body: strArg(args, "body", 20000), tags: strArg(args, "tags", 500),
        checkText: strArg(args, "checkText", 2000),
      };
      return transact((store) => {
        const r = applyAddLog(store, payload);
        return { result: { id: r.id }, logMirror: { type: "add" as const, log: r.log } };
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
    case "chatCommand":
      return chatCommand(strArg(args, "text", 1000), opts.deepseek);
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
        return { result: { ok: true, messages: rows, pet: toView(store.pet, store.checkins) } };
      });
    }
    default:
      throw badRequest("未知操作。");
  }
}
