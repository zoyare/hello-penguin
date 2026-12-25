// 安全版 API 隔离测试：mock Supabase REST + DeepSeek，不碰线上数据/额度。
// 运行：node tests/pet-api.test.mjs
import assert from "node:assert";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const backupDir = mkdtempSync(path.join(tmpdir(), "hp-backups-"));
process.env.PET_BACKUP_DIR = backupDir;

process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_testonly";
process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_testonly";
process.env.PET_OWNER_PIN = "123456";
process.env.PET_SYNC_SECRET = "test-sync-secret-0123456789abcdef";
process.env.DEEPSEEK_API_KEY = "test-deepseek";

function seedStore() {
  return {
    pet: {
      name: "小企鹅", hunger: 50, mood: 50, energy: 90, level: 1, exp: 0,
      sleeping: 0, coins: 30, invFish: 1, invNoodle: 0, invIcecream: 0, invMilk: 0,
      reminder: "09:30", lastRemindDate: "", economySince: "2026-12-25",
      angry: 0, angryDays: 0, angryPenaltyDate: "", missedDates: "[]", lastTs: Date.now(),
    },
    checkins: [],
    logs: [{ id: 1, date: "2026-12-25", title: "公开日志", body: "访客可见", tags: "", checkText: "" }],
    chat: [
      { id: 1, role: "me", text: "主人私聊问题" },
      { id: 2, role: "pet", text: "主人私聊回复" },
    ],
    nextLogId: 2, nextChatId: 3,
  };
}
let row = { state: seedStore(), updated_at: "2026-12-25T13:00:00.000Z" };
let checkinRows = [];
let studyLogRows = [];
let backupRows = [];
let conflictOnce = false;
let supabaseDown = false;
let snapshotDown = false;
let deepseekCalls = 0;
let lastDeepseekBody = "";
let writeCalls = 0;
let lastSupabaseHeaders = {};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json" },
});

globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  const method = init.method ?? "GET";
  if (u.hostname === "api.deepseek.com") {
    deepseekCalls++;
    lastDeepseekBody = String(init.body ?? "");
    return json({ choices: [{ message: { content: "嘎嘎，我在陪你学习。" } }] });
  }
  assert.equal(u.hostname, "example.supabase.co");
  if (supabaseDown) return json({ message: "down" }, 503);
  lastSupabaseHeaders = init.headers ?? {};
  const table = u.pathname.split("/").pop();
  if (table === "pet_state" && method === "GET") {
    const idParam = u.searchParams.get("id") ?? "";
    if (idParam.startsWith("like.zoyare-daily-")) {
      return json(backupRows.filter((r) => r.id.startsWith("zoyare-daily-")).map((r) => ({ id: r.id })));
    }
    return json(row ? [row] : []);
  }
  if (table === "pet_state" && method === "DELETE") {
    const id = (u.searchParams.get("id") ?? "").replace("eq.", "");
    backupRows = backupRows.filter((r) => r.id !== id);
    return new Response(null, { status: 204 });
  }
  if (table === "pet_state" && method === "POST") {
    const body = JSON.parse(init.body);
    if (body.id !== "zoyare") { // 备份行（migration / daily 快照）
      if (snapshotDown && body.id.startsWith("zoyare-daily-")) return json({ message: "snapshot down" }, 503);
      if (!backupRows.some((r) => r.id === body.id)) backupRows.push(body);
      return new Response(null, { status: 201 });
    }
  }
  if (table === "pet_state" && (method === "PATCH" || method === "POST")) {
    writeCalls++;
    const body = JSON.parse(init.body);
    if (conflictOnce) {
      conflictOnce = false;
      // 模拟另一端先写入：金币 +7 并更新时间戳，本次 CAS 应失败后重试
      row = {
        state: { ...row.state, pet: { ...row.state.pet, coins: row.state.pet.coins + 7 } },
        updated_at: "2026-12-25T13:00:01.000Z",
      };
      return json([]);
    }
    const expected = u.searchParams.get("updated_at");
    if (method === "PATCH" && expected && expected !== `eq.${row.updated_at}`) return json([]);
    row = { state: body.state, updated_at: body.updated_at };
    return json([row]);
  }
  if (table === "checkins" && method === "GET") {
    const raw = u.searchParams.get("checkin_date");
    if (!raw) return json(checkinRows);
    const date = raw.replace("eq.", "");
    return json(checkinRows.filter((r) => r.checkin_date === date));
  }
  if (table === "checkins" && method === "POST") {
    const body = JSON.parse(init.body);
    for (const item of Array.isArray(body) ? body : [body]) {
      if (!checkinRows.some((r) => r.checkin_date === item.checkin_date)) checkinRows.push(item);
    }
    return new Response(null, { status: 201 });
  }
  if (table === "checkins" && method === "DELETE") {
    const date = (u.searchParams.get("checkin_date") ?? "").replace("eq.", "");
    checkinRows = checkinRows.filter((r) => r.checkin_date !== date);
    return new Response(null, { status: 204 });
  }
  if (table === "study_logs" && method === "GET") return json(studyLogRows);
  if (table === "study_logs" && method === "POST") {
    const body = JSON.parse(init.body);
    for (const item of Array.isArray(body) ? body : [body]) {
      const i = studyLogRows.findIndex((r) => r.client_id != null && r.client_id === item.client_id);
      if (i >= 0) studyLogRows[i] = { ...studyLogRows[i], ...item };
      else studyLogRows.push({ id: studyLogRows.length + 100, ...item });
    }
    return new Response(null, { status: 201 });
  }
  if (table === "study_logs" && method === "PATCH") {
    const cid = (u.searchParams.get("client_id") ?? "").replace("eq.", "");
    const body = JSON.parse(init.body);
    studyLogRows = studyLogRows.map((r) => (r.client_id === cid ? { ...r, ...body } : r));
    return new Response(null, { status: 204 });
  }
  if (table === "study_logs" && method === "DELETE") {
    const idEq = u.searchParams.get("id");
    const cid = u.searchParams.get("client_id");
    if (idEq?.startsWith("eq.")) studyLogRows = studyLogRows.filter((r) => r.id !== Number(idEq.slice(3)));
    else if (idEq?.startsWith("gt.")) studyLogRows = [];
    else if (cid) studyLogRows = studyLogRows.filter((r) => r.client_id !== cid.replace("eq.", ""));
    return new Response(null, { status: 204 });
  }
  return json({ message: "not mocked" }, 404);
};

const http = await import("../app/lib/pet-http.ts");
const { __flushDailySnapshotForTests, __resetDailySnapshotForTests } = await import("../app/lib/pet-db.ts");
const migrationBackups = () => backupRows.filter((r) => r.id.startsWith("zoyare-backup-"));
const dailyBackups = () => backupRows.filter((r) => r.id.startsWith("zoyare-daily-"));
const stateRoute = { GET: http.handlePetState };
const unlockRoute = { POST: http.handlePetUnlock };
const actionRoute = { POST: http.handlePetAction };
const chatRoute = { POST: http.handleChat };

const req = (path, { method = "GET", headers = {}, body } = {}) => new Request(`https://hello-penguin.vercel.app${path}`, {
  method,
  headers: { "Content-Type": "application/json", ...headers },
  body: body === undefined ? undefined : JSON.stringify(body),
});
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`ok ${passed} - ${name}`); }

await test("访客可读状态且 isOwner=false，聊天隐藏、日志与宠物可见", async () => {
  const res = await stateRoute.GET(req("/api/pet/state"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.state.isOwner, false);
  assert.equal(data.state.pet.coins, 30);
  assert.equal(data.state.config.writeConfigured, true);
  assert.deepEqual(data.state.chat, [], "访客不得拿到聊天记录");
  assert.ok(!JSON.stringify(data).includes("主人私聊"), "响应全文不得含聊天内容");
  assert.equal(data.state.logs[0].title, "公开日志", "学习日志访客仍可见");
});

await test("安全负向：伪造 Cookie/错误同步密钥仍是访客、无聊天", async () => {
  for (const headers of [{ cookie: "hp_owner=forged" }, { "x-pet-sync-secret": "wrong" }]) {
    const data = await (await stateRoute.GET(req("/api/pet/state", { headers }))).json();
    assert.equal(data.state.isOwner, false);
    assert.deepEqual(data.state.chat, []);
  }
});

await test("新版 sb_secret_ 密钥只走 apikey 头不当 Bearer", async () => {
  assert.equal(lastSupabaseHeaders.apikey, "sb_secret_testonly");
  assert.ok(!("Authorization" in lastSupabaseHeaders), "sb_ 密钥不得出现在 Authorization 头");
});

await test("未授权写被拒且不改数据", async () => {
  const before = writeCalls;
  const res = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", body: { action: "feed", args: { food: "fish" } },
  }));
  assert.equal(res.status, 401);
  assert.equal(writeCalls, before);
  assert.equal(row.state.pet.invFish, 1);
});

await test("错误 PIN 被拒", async () => {
  const res = await unlockRoute.POST(req("/api/pet/unlock", {
    method: "POST", headers: { "x-forwarded-for": "1.2.3.4" }, body: { pin: "000000" },
  }));
  assert.equal(res.status, 401);
  assert.ok(!res.headers.get("set-cookie"));
});

let ownerCookie = "";
await test("正确 PIN 发 90 天 HttpOnly Cookie", async () => {
  const res = await unlockRoute.POST(req("/api/pet/unlock", {
    method: "POST", headers: { "x-forwarded-for": "1.2.3.4" }, body: { pin: "123456" },
  }));
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie") ?? "";
  assert.match(cookie, /hp_owner=/);
  assert.match(cookie, /Max-Age=7776000/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.ok(!cookie.includes("123456"), "Cookie 不得含 PIN 明文");
  ownerCookie = cookie.split(";")[0];
});

await test("主人 Cookie 与同步密钥可读聊天记录", async () => {
  for (const headers of [{ cookie: ownerCookie }, { "x-pet-sync-secret": "test-sync-secret-0123456789abcdef" }]) {
    const data = await (await stateRoute.GET(req("/api/pet/state", { headers }))).json();
    assert.equal(data.state.isOwner, true);
    assert.equal(data.state.chat.length, 2);
    assert.equal(data.state.chat[0].text, "主人私聊问题");
  }
});

await test("主人 Cookie 可喂食且背包优先不扣金币", async () => {
  // 预置过期 daily 快照与 migration 备份，验证清理只删过期 daily。
  backupRows.push(
    { id: "zoyare-daily-2026-11-01", state: seedStore() },
    { id: "zoyare-backup-keep-forever", state: seedStore() },
  );
  const res = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "feed", args: { food: "fish" } },
  }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.result.ok, true);
  assert.equal(data.result.pet.coins, 30);
  assert.equal(data.result.pet.inventory.fish, 0);
  await __flushDailySnapshotForTests();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  const daily = dailyBackups();
  assert.deepEqual(daily.map((r) => r.id), [`zoyare-daily-${today}`],
    "当天第一次写应生成当日快照且清理 14 天前 daily");
  assert.equal(daily[0].state.pet.invFish, 1, "快照应为写前状态");
  assert.ok(backupRows.some((r) => r.id === "zoyare-backup-keep-forever"),
    "migration 备份行不得被清理");
});

await test("同步密钥可打卡且重复打卡不发奖", async () => {
  const headers = { "x-pet-sync-secret": "test-sync-secret-0123456789abcdef" };
  const first = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers, body: { action: "checkin", args: {} },
  }));
  assert.equal(first.status, 200);
  assert.equal((await first.json()).result.pet.coins, 60);
  const second = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers, body: { action: "checkin", args: {} },
  }));
  const data = await second.json();
  assert.equal(data.result.ok, false);
  assert.equal(data.result.pet.coins, 60);
  assert.equal(checkinRows.length, 1);
  await __flushDailySnapshotForTests();
  assert.equal(dailyBackups().length, 1, "同日多次写只保留一份当日快照");
});

await test("CAS 冲突重试且不覆盖另一端写入", async () => {
  conflictOnce = true;
  const res = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "play", args: { kind: "pat" } },
  }));
  assert.equal(res.status, 200);
  assert.equal(row.state.pet.coins, 67, "另一端 +7 金币应保留");
});

await test("访客 /api/chat 被拒且不调用 DeepSeek", async () => {
  const before = deepseekCalls;
  const res = await chatRoute.POST(req("/api/chat", {
    method: "POST", body: { text: "你好" },
  }));
  assert.equal(res.status, 401);
  assert.equal(deepseekCalls, before);
});

await test("主人聊天指令与自由聊天走服务端并落库", async () => {
  const cmd = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "chatCommand", args: { text: "摸摸头" } },
  }));
  assert.equal(cmd.status, 200);
  assert.equal((await cmd.json()).result.anim, "play-pat");
  const before = deepseekCalls;
  const free = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "chatCommand", args: { text: "陪我聊聊学习" } },
  }));
  assert.equal(free.status, 200);
  assert.equal(deepseekCalls, before + 1);
  assert.ok(row.state.chat.length >= 4);
});

await test("env 未配置时写操作明确报错不回退 anon 写", async () => {
  const saved = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const before = writeCalls;
    const res = await actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: { cookie: ownerCookie },
      body: { action: "play", args: { kind: "pat" } },
    }));
    assert.equal(res.status, 503);
    const data = await res.json();
    assert.equal(data.code, "config_missing");
    assert.ok(data.missing.includes("SUPABASE_SERVICE_ROLE_KEY"));
    assert.equal(writeCalls, before);
    // 读状态也不回退 publishable：RLS 收紧后 anon 无权读含聊天的
    // pet_state，应明确待配置且不发出任何 Supabase 请求。
    lastSupabaseHeaders = { sentinel: "untouched" };
    const state = await (await stateRoute.GET(req("/api/pet/state"))).json();
    assert.equal(state.state.config.writeConfigured, false);
    assert.ok(state.state.config.missing.includes("SUPABASE_SERVICE_ROLE_KEY"));
    assert.deepEqual(state.state.chat, []);
    assert.deepEqual(lastSupabaseHeaders, { sentinel: "untouched" },
      "secret 缺失时不得用 publishable key 回退读 pet_state");
  } finally {
    process.env.SUPABASE_SERVICE_ROLE_KEY = saved;
  }
});

/* ---------- importStore 一次性迁移：安全/边界/幂等/并发/故障/一致性 ---------- */
const syncHeaders = { "x-pet-sync-secret": "test-sync-secret-0123456789abcdef" };
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
function cloudStore() {
  return {
    pet: {
      name: "小企鹅", hunger: 69, mood: 99, energy: 43, level: 1, exp: 38,
      sleeping: 0, coins: 30, invFish: 0, invNoodle: 0, invIcecream: 0, invMilk: 0,
      reminder: "09:30", lastRemindDate: "", economySince: "2026-12-25",
      angry: 0, angryDays: 0, angryPenaltyDate: "", missedDates: "[]", lastTs: Date.now() - 3600000,
    },
    checkins: [today],
    logs: [{ id: 1, date: today, title: "小企鹅的诞生", body: "出生啦", tags: "", checkText: "" }],
    chat: [
      { id: 1, role: "me", text: "你好" },
      { id: 2, role: "pet", text: "嘎嘎" },
    ],
    nextLogId: 2, nextChatId: 3,
  };
}
const importReq = (headers, args) => actionRoute.POST(req("/api/pet/action", {
  method: "POST", headers, body: { action: "importStore", args },
}));

await test("安全负向：importStore 未授权/仅Cookie/错误密钥均 401 且不写", async () => {
  const before = writeCalls;
  const coinsBefore = row.state.pet.coins;
  for (const headers of [{}, { cookie: ownerCookie }, { "x-pet-sync-secret": "wrong-secret" }]) {
    const res = await importReq(headers, { migrationId: "mig-auth", ...cloudStore() });
    assert.equal(res.status, 401);
  }
  assert.equal(writeCalls, before);
  assert.equal(row.state.pet.coins, coinsBefore);
  assert.equal(migrationBackups().length, 1, "未授权导入不得新增备份（仅预置的 keep-forever）");
});

await test("边界/非法：14 类非法 Store 与 migrationId 均 400 且不写", async () => {
  const before = writeCalls;
  const coinsBefore = row.state.pet.coins;
  const bad = (mutate) => { const s = cloudStore(); mutate(s); return { migrationId: "mig-bad", ...s }; };
  const cases = [
    { migrationId: "mig-bad" }, // 空 Store
    { ...cloudStore() }, // 缺 migrationId
    { migrationId: "bad id!", ...cloudStore() },
    bad((s) => { s.pet = null; }),
    bad((s) => { s.pet.coins = -1; }),
    bad((s) => { s.pet.coins = 1.5; }),
    bad((s) => { s.pet.hunger = 101; }),
    bad((s) => { s.pet.coins = "30"; }),
    bad((s) => { s.checkins = ["2999-01-01"]; }), // 未来日期
    bad((s) => { s.checkins = ["2026-13-40"]; }),
    bad((s) => { s.logs.push({ ...s.logs[0] }); }), // 日志 id 重复
    bad((s) => { s.nextLogId = 1; }),
    bad((s) => { s.chat[0].role = "admin"; }),
    bad((s) => { s.logs[0].title = "x".repeat(201); }), // 超大字段
  ];
  for (const args of cases) {
    const res = await importReq(syncHeaders, args);
    assert.equal(res.status, 400, JSON.stringify(args).slice(0, 80));
  }
  assert.equal(writeCalls, before);
  assert.equal(row.state.pet.coins, coinsBefore);
});

await test("集成/一致性：正常导入覆盖、备份落盘+备份行、checkins/study_logs 对齐", async () => {
  checkinRows.push({ checkin_date: "2026-12-20", reward_coins: 30, food: "fish" }); // 多余日期应被删
  studyLogRows.push({ id: 55, client_id: "999", log_date: "2026-12-20", title: "旧镜像" });
  const coinsBefore = row.state.pet.coins;
  const res = await importReq(syncHeaders, { migrationId: "cloud-merge-20261225", ...cloudStore() });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.result.imported, true);
  assert.equal(data.result.alreadyImported, false);
  assert.equal(data.result.state.pet.coins, 30);
  assert.equal(data.result.state.pet.exp, 38);
  assert.equal(data.result.state.logs[0].title, "小企鹅的诞生");
  assert.equal(data.result.backupStore.pet.coins, coinsBefore);
  assert.ok(data.result.backupId?.startsWith("zoyare-backup-"));
  const mig = migrationBackups().find((r) => r.id === data.result.backupId);
  assert.ok(mig, "导入备份行应存在");
  assert.equal(mig.state.pet.coins, coinsBefore);
  const files = readdirSync(backupDir);
  assert.equal(files.length, 1);
  const saved = JSON.parse(readFileSync(path.join(backupDir, files[0]), "utf8"));
  assert.equal(saved.store.pet.coins, coinsBefore);
  assert.deepEqual(checkinRows.map((r) => r.checkin_date), [today]);
  assert.deepEqual(studyLogRows.map((r) => r.client_id), ["1"]);
  assert.ok(Date.now() - row.state.pet.lastTs < 60000, "lastTs 应更新为导入时刻");
  assert.equal(row.state._migration.id, "cloud-merge-20261225");
});

await test("幂等：重复同一 migrationId 不重复导入、不重复备份", async () => {
  const different = cloudStore();
  different.pet.coins = 999;
  const res = await importReq(syncHeaders, { migrationId: "cloud-merge-20261225", ...different });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.result.imported, false);
  assert.equal(data.result.alreadyImported, true);
  assert.equal(row.state.pet.coins, 30);
  assert.equal(migrationBackups().length, 2, "重复导入不新增备份（keep-forever + 首次导入）");
});

await test("回归：导入后今日重复打卡不发奖", async () => {
  const res = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: syncHeaders, body: { action: "checkin", args: {} },
  }));
  const data = await res.json();
  assert.equal(data.result.ok, false);
  assert.equal(data.result.pet.coins, 30);
});

await test("并发：importStore CAS 冲突后重读重试成功", async () => {
  conflictOnce = true;
  const s = cloudStore();
  s.pet.coins = 31;
  const res = await importReq(syncHeaders, { migrationId: "mig-cas", ...s });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).result.imported, true);
  assert.equal(row.state.pet.coins, 31);
});

await test("边界：极值 Store（0 金币/空日志聊天打卡/满格状态）可导入", async () => {
  const s = cloudStore();
  s.pet = { ...s.pet, coins: 0, hunger: 0, mood: 100, energy: 100, exp: 0 };
  s.checkins = []; s.logs = []; s.chat = []; s.nextLogId = 1; s.nextChatId = 1;
  const res = await importReq(syncHeaders, { migrationId: "mig-boundary", ...s });
  assert.equal(res.status, 200);
  assert.equal(row.state.pet.coins, 0);
  assert.deepEqual(checkinRows, []);
  assert.deepEqual(studyLogRows, []);
});

await test("故障注入：Supabase 不可用时导入/喂食 503 且数据不写坏", async () => {
  const snapshot = JSON.stringify(row.state);
  supabaseDown = true;
  try {
    const res = await importReq(syncHeaders, { migrationId: "mig-down", ...cloudStore() });
    assert.equal(res.status, 503);
    const feed = await actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: { cookie: ownerCookie },
      body: { action: "feed", args: { food: "fish" } },
    }));
    assert.equal(feed.status, 503);
  } finally {
    supabaseDown = false;
  }
  assert.equal(JSON.stringify(row.state), snapshot);
  const state = await (await stateRoute.GET(req("/api/pet/state"))).json();
  assert.equal(state.state.pet.coins, 0, "故障恢复后数据仍为导入前状态");
});

await test("故障注入：每日快照失败时主操作仍成功", async () => {
  __resetDailySnapshotForTests();
  snapshotDown = true;
  try {
    const res = await actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: { cookie: ownerCookie },
      body: { action: "play", args: { kind: "pat" } },
    }));
    assert.equal(res.status, 200, "快照失败不得拖垮主操作");
    assert.equal((await res.json()).result.ok, true);
    await __flushDailySnapshotForTests();
  } finally {
    snapshotDown = false;
  }
});

await test("并发：两边同时写都成功且当日快照仍只有一份", async () => {
  __resetDailySnapshotForTests();
  const [a, b] = await Promise.all([
    actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: { cookie: ownerCookie },
      body: { action: "play", args: { kind: "pat" } },
    })),
    actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: syncHeaders,
      body: { action: "play", args: { kind: "pat" } },
    })),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  await __flushDailySnapshotForTests();
  assert.equal(dailyBackups().length, 1);
});

await test("隐私回归：访客最终状态仍无聊天、日志可见", async () => {
  await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: syncHeaders,
    body: { action: "appendChat", args: { userText: "回档测试", petText: "收到" } },
  }));
  const data = await (await stateRoute.GET(req("/api/pet/state"))).json();
  assert.deepEqual(data.state.chat, []);
  assert.ok(!JSON.stringify(data).includes("回档测试"));
  assert.ok(Array.isArray(data.state.logs));
  const owner = await (await stateRoute.GET(req("/api/pet/state", { headers: { cookie: ownerCookie } }))).json();
  assert.ok(owner.state.chat.some((m) => m.text === "回档测试"), "主人仍能看到聊天记录");
});

await test("聊天延迟优化：日志/出生问题本地快速路径不调 DeepSeek，AI 问题只注入相关日志", async () => {
  row.state.logs = [
    { id: 1, date: "2026-12-25", title: "小企鹅的诞生", body: "12.25日20：00出生啦！！！", tags: "", checkText: "" },
    { id: 2, date: "2026-12-28", title: "Python 函数", body: "空白重写了任务管理器", tags: "Python", checkText: "" },
  ];
  const callsBefore = deepseekCalls;
  const t0 = Date.now();
  const res = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "chatCommand", args: { text: "你什么时候出生的？我最近学了什么？" } },
  }));
  const elapsed = Date.now() - t0;
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.match(data.result.reply, /小企鹅的诞生|20：00出生/);
  assert.equal(deepseekCalls, callsBefore, "本地快速路径不得调用 DeepSeek");
  assert.ok(elapsed < 1000, `本地快速路径应 1 秒内，实际 ${elapsed}ms`);
  // 解释类问题仍走 AI，且提示只注入相关日志、参数精简
  const aiRes = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "chatCommand", args: { text: "解释一下 Python 函数为什么要空白重写" } },
  }));
  assert.equal(aiRes.status, 200);
  assert.equal(deepseekCalls, callsBefore + 1);
  assert.match(lastDeepseekBody, /Python 函数/, "相关日志应注入");
  assert.match(lastDeepseekBody, /"max_tokens":280/);
  assert.ok(lastDeepseekBody.length < 6000, "提示应精简");
});

await test("成就徽章：访客可看徽章墙，写操作解锁庆祝且不重复", async () => {
  const visitor = await (await stateRoute.GET(req("/api/pet/state"))).json();
  assert.ok(Array.isArray(visitor.state.badges) && visitor.state.badges.length >= 13, "访客可看徽章墙");
  assert.deepEqual(visitor.state.chat, [], "访客仍无聊天");
  row.state.checkins = [];
  row.state.badges = {};
  const first = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: syncHeaders, body: { action: "checkin", args: {} },
  }));
  const firstData = await first.json();
  assert.ok(firstData.result.newBadges?.some((b) => b.id === "first-checkin"), "首次打卡应解锁徽章");
  assert.ok(row.state.badges["first-checkin"], "解锁记录应存 Store");
  const again = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: syncHeaders, body: { action: "checkin", args: {} },
  }));
  const againData = await again.json();
  assert.ok(!againData.result.newBadges?.length, "重复打卡不重复庆祝");
});

await test("复习自测奖励：访客不能领、主人每日上限3次、attemptId幂等防刷", async () => {
  const visitor = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", body: { action: "quizReward", args: { attemptId: "v1", correct: true } },
  }));
  assert.equal(visitor.status, 401, "访客不能领奖");
  const before = row.state.pet.coins;
  for (const id of ["q1", "q2", "q3"]) {
    const res = await actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: { cookie: ownerCookie },
      body: { action: "quizReward", args: { attemptId: id, correct: true } },
    }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).result.rewarded, true);
  }
  assert.equal(row.state.pet.coins, before + 15, "3次共+15");
  const dup = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: syncHeaders,
    body: { action: "quizReward", args: { attemptId: "q1", correct: true } },
  }));
  assert.equal((await dup.json()).result.duplicate, true, "同步密钥同 attemptId 也不重复发");
  const over = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "quizReward", args: { attemptId: "q4", correct: true } },
  }));
  assert.equal((await over.json()).result.rewarded, false, "超每日上限不发");
  assert.equal(row.state.pet.coins, before + 15, "防刷后金币不变");
  const wrong = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "quizReward", args: { attemptId: "q5", correct: false } },
  }));
  assert.equal((await wrong.json()).result.rewardCoins, 0, "答错不发");
});

await test("回答范围：范围外本地拒绝不调 DeepSeek 省额度", async () => {
  const callsBefore = deepseekCalls;
  for (const q of ["今天天气怎么样？", "讲个笑话吧"]) {
    const res = await actionRoute.POST(req("/api/pet/action", {
      method: "POST", headers: { cookie: ownerCookie },
      body: { action: "chatCommand", args: { text: q } },
    }));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.match(data.result.reply, /Pengu|小企鹅|学习笔记|学习日志|冰屋|冰块|扑棱/);
  }
  assert.equal(deepseekCalls, callsBefore, "范围外不得调用 DeepSeek");
});

console.log(`\n全部 ${passed} 项测试通过`);
