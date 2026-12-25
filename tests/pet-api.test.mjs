// 安全版 API 隔离测试：mock Supabase REST + DeepSeek，不碰线上数据/额度。
// 运行：node tests/pet-api.test.mjs
import assert from "node:assert";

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
    checkins: [], logs: [], chat: [], nextLogId: 1, nextChatId: 1,
  };
}
let row = { state: seedStore(), updated_at: "2026-12-25T13:00:00.000Z" };
let checkinRows = [];
let conflictOnce = false;
let deepseekCalls = 0;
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
    return json({ choices: [{ message: { content: "嘎嘎，我在陪你学习。" } }] });
  }
  assert.equal(u.hostname, "example.supabase.co");
  lastSupabaseHeaders = init.headers ?? {};
  const table = u.pathname.split("/").pop();
  if (table === "pet_state" && method === "GET") return json(row ? [row] : []);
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
    const date = (u.searchParams.get("checkin_date") ?? "").replace("eq.", "");
    return json(checkinRows.filter((r) => r.checkin_date === date));
  }
  if (table === "checkins" && method === "POST") {
    const body = JSON.parse(init.body);
    if (!checkinRows.some((r) => r.checkin_date === body.checkin_date)) checkinRows.push(body);
    return new Response(null, { status: 201 });
  }
  if (table === "study_logs") return new Response(null, { status: 201 });
  return json({ message: "not mocked" }, 404);
};

const http = await import("../app/lib/pet-http.ts");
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

await test("访客可读状态且 isOwner=false", async () => {
  const res = await stateRoute.GET(req("/api/pet/state"));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.state.isOwner, false);
  assert.equal(data.state.pet.coins, 30);
  assert.equal(data.state.config.writeConfigured, true);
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

await test("主人 Cookie 可喂食且背包优先不扣金币", async () => {
  const res = await actionRoute.POST(req("/api/pet/action", {
    method: "POST", headers: { cookie: ownerCookie },
    body: { action: "feed", args: { food: "fish" } },
  }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.result.ok, true);
  assert.equal(data.result.pet.coins, 30);
  assert.equal(data.result.pet.inventory.fish, 0);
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
    const state = await (await stateRoute.GET(req("/api/pet/state"))).json();
    assert.equal(state.state.config.writeConfigured, false);
  } finally {
    process.env.SUPABASE_SERVICE_ROLE_KEY = saved;
  }
});

console.log(`\n全部 ${passed} 项测试通过`);
