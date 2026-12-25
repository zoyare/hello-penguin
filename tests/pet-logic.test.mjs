// 隔离回归测试：无 Supabase env，localStorage 内存 mock，不碰线上数据。
// 运行：node tests/pet-logic.test.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";

let seq = 0;
function seedStore(petOverrides = {}, storeOverrides = {}) {
  const store = {
    pet: {
      name: "小企鹅", hunger: 50, mood: 50, energy: 90, level: 1, exp: 0,
      sleeping: 0, coins: 0, invFish: 0, invNoodle: 0, invIcecream: 0, invMilk: 0,
      reminder: "09:30", lastRemindDate: "", economySince: "2026-12-25",
      angry: 0, angryDays: 0, angryPenaltyDate: "", missedDates: "[]", lastTs: Date.now(),
      ...petOverrides,
    },
    checkins: [], logs: [], chat: [], nextLogId: 1, nextChatId: 1,
    ...storeOverrides,
  };
  globalThis.localStorage = {
    _d: { "hello-penguin-store-v2": JSON.stringify(store) },
    getItem(k) { return this._d[k] ?? null; },
    setItem(k, v) { this._d[k] = v; },
  };
  return store;
}
async function freshApi() {
  return (await import(`../app/components/api.ts?case=${++seq}`)).api;
}
let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

// 1) 旧版迁移：coins+checkins对象+bag 一并保留，同日不再重复发奖（60金币根源）
await test("旧版状态迁移不丢打卡/背包", async () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  globalThis.localStorage = {
    _d: { "hello-penguin-store-v2": JSON.stringify({ coins: 30, bag: { "小鱼干": 1 }, checkins: { [today]: true }, exp: 20, level: 1, name: "小企鹅" }) },
    getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; },
  };
  const api = await freshApi();
  const st = await api.getState({});
  assert.equal(st.pet.coins, 30);
  assert.equal(st.pet.inventory.fish, 1);
  assert.equal(st.pet.checkedToday, true);
  const r = await api.checkin({});
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 30, "迁移后同日打卡不得再发30");
});

// 2) 打卡 + 重复 + 并发连点
await test("打卡只发一次奖励（重复/并发）", async () => {
  seedStore();
  const api = await freshApi();
  const results = await Promise.all(Array.from({ length: 5 }, () => api.checkin({})));
  assert.equal(results.filter((r) => r.ok).length, 1);
  const st = await api.getState({});
  assert.equal(st.pet.coins, 30);
  assert.equal(st.pet.totalCheckins, 1);
  const inv = Object.values(st.pet.inventory).reduce((a, b) => a + b, 0);
  assert.equal(inv, 1);
  const again = await api.checkin({});
  assert.equal(again.ok, false);
  assert.equal(again.pet.coins, 30);
});

// 3) 喂食背包优先 / 扣费准确 / 不足不扣 / 太饱不扣 / 并发只扣一次
await test("喂食背包优先且不扣金币", async () => {
  seedStore({ coins: 30, invFish: 1 });
  const api = await freshApi();
  const r = await api.feed({ food: "fish" });
  assert.equal(r.ok, true);
  assert.equal(r.pet.coins, 30);
  assert.equal(r.pet.inventory.fish, 0);
  assert.ok(r.effect?.some((e) => e.startsWith("饱腹 +")));
  assert.equal(r.anim, "feed-fish");
});
await test("喂食金币扣费准确", async () => {
  seedStore({ coins: 30 });
  const api = await freshApi();
  const r = await api.feed({ food: "noodle" });
  assert.equal(r.ok, true);
  assert.equal(r.pet.coins, 12);
});
await test("金币不足拒绝且不扣费", async () => {
  seedStore({ coins: 5 });
  const api = await freshApi();
  const r = await api.feed({ food: "fish" });
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 5);
  assert.equal(r.pet.hunger, 50);
});
await test("太饱拒绝且不扣背包/金币", async () => {
  seedStore({ coins: 30, invFish: 1, hunger: 98 });
  const api = await freshApi();
  const r = await api.feed({ food: "fish" });
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 30);
  assert.equal(r.pet.inventory.fish, 1);
});
await test("并发喂食只扣一次", async () => {
  seedStore({ coins: 8 });
  const api = await freshApi();
  const results = await Promise.all(Array.from({ length: 5 }, () => api.feed({ food: "fish" })));
  assert.equal(results.filter((r) => r.ok).length, 1);
  const st = await api.getState({});
  assert.equal(st.pet.coins, 0);
});

// 4) 四种陪玩 + 精力不足/睡着拒绝
await test("四种陪玩各有效果与动画", async () => {
  for (const kind of ["pat", "skate", "toss", "spin"]) {
    seedStore({ mood: 40, energy: 90 });
    const api = await freshApi();
    const r = await api.play({ kind });
    assert.equal(r.ok, true, kind);
    assert.ok(r.pet.mood > 40, kind);
    assert.equal(r.anim, `play-${kind}`);
    assert.ok(r.effect?.length, kind);
  }
});
await test("精力太低剧烈玩法拒绝、摸摸头可以", async () => {
  seedStore({ energy: 8, mood: 40 });
  const api = await freshApi();
  assert.equal((await api.play({ kind: "skate" })).ok, false);
  assert.equal((await api.play({ kind: "pat" })).ok, true);
});
await test("睡着拒绝陪玩和喂食", async () => {
  seedStore({ sleeping: 1, coins: 30, invFish: 1 });
  const api = await freshApi();
  assert.equal((await api.play({ kind: "pat" })).ok, false);
  const f = await api.feed({ food: "fish" });
  assert.equal(f.ok, false);
  assert.equal(f.pet.inventory.fish, 1);
});

// 5) 聊天指令：陪玩触发、问句不误打卡、完成任务打卡、时钟快答
await test("聊天指令触发陪玩", async () => {
  seedStore({ mood: 40 });
  const api = await freshApi();
  const r = await api.chat({ text: "摸摸头" });
  assert.equal(r.anim, "play-pat");
  const r2 = await api.chat({ text: "陪你滑冰" });
  assert.equal(r2.anim, "play-skate");
  assert.ok(r.userMsg.id < r.petMsg.id);
});
await test("聊天问句提到打卡不误触发", async () => {
  seedStore();
  const api = await freshApi();
  await api.chat({ text: "十二周打卡图只能在下周一开始吗" });
  const st = await api.getState({});
  assert.equal(st.pet.totalCheckins, 0);
  assert.equal(st.pet.coins, 0);
});
await test("聊天说任务完成会真打卡", async () => {
  seedStore();
  const api = await freshApi();
  const r = await api.chat({ text: "今天的任务我完成了" });
  assert.match(r.reply, /打卡成功|热身打卡/);
  assert.equal(r.pet.coins, 30);
});
await test("聊天时钟问题本地快答", async () => {
  seedStore();
  const api = await freshApi();
  const t0 = Date.now();
  const r = await api.chat({ text: "今天几号？星期几？" });
  assert.ok(Date.now() - t0 < 3000);
  assert.match(r.reply, /北京时间/);
});

// 6) 刷新一致：新模块实例读同一 localStorage
await test("刷新后金币/背包/打卡一致", async () => {
  seedStore({ coins: 30, invFish: 1 });
  const api1 = await freshApi();
  await api1.checkin({});
  const before = (await api1.getState({})).pet;
  const api2 = await freshApi();
  const after = (await api2.getState({})).pet;
  assert.equal(after.coins, before.coins);
  assert.deepEqual(after.inventory, before.inventory);
  assert.equal(after.checkedToday, true);
  assert.equal((await api2.checkin({})).ok, false);
});

// 7) 聊天即时反馈源码断言（乐观消息/思考气泡/慢提示/重试/不整份重拉）
await test("聊天即时反馈实现", async () => {
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  assert.match(pet, /让我想想…/);
  assert.match(pet, /网络有点慢/);
  assert.match(pet, /8000/);
  assert.match(pet, /再发一次/);
  assert.match(pet, /setPending\(\{ tempId/);
  assert.match(pet, /chat-msg-in/);
  assert.ok(!pet.includes("invalidateQueries"), "不再整份重拉");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /pg-hero-jump-spin/);
  assert.ok(!/rotate\(360deg\)[^}]*hero|hero[^}]*rotate\(360deg\)/.test(css), "大企鹅不旋转");
});

// 8) 生气拒绝陪玩（伪造日期到开工后漏打卡）
await test("生气时拒绝陪玩", async () => {
  const RealDate = Date;
  const fakeNow = RealDate.parse("2026-12-30T12:00:00+08:00");
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [fakeNow])); }
    static now() { return fakeNow; }
  }
  globalThis.Date = FakeDate;
  try {
    seedStore({ mood: 40, energy: 90, economySince: "2026-12-25", lastTs: fakeNow });
    const api = await freshApi();
    const st = await api.getState({});
    assert.equal(st.pet.angry, true);
    assert.equal((await api.play({ kind: "pat" })).ok, false);
  } finally { globalThis.Date = RealDate; }
});

console.log(`\n全部 ${passed} 项测试通过`);
