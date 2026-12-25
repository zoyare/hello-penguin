// 河南队赛程隔离测试（功能 5/6）：mock fetch。
import assert from "node:assert";
import { getHenanData, henanSummaryText, normalizeMatches, resetHenanCache, HENAN_CACHE_TTL_MS } from "../app/lib/henan.ts";
import { isInScopeQuestion, isLocalFastQuestion, localReply } from "../app/lib/pet-core.ts";
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`ok ${passed} - ${name}`); }
const lastRaw = { results: [{ strEvent: "Henan FC vs Beijing Guoan", strHomeTeam: "Henan FC", strAwayTeam: "Beijing Guoan", intHomeScore: "3", intAwayScore: "4", dateEventLocal: "2026-10-24", strTimeLocal: "15:30:00", strLeague: "Chinese Super League", strVenue: "Zhengzhou Hanghai Stadium", strStatus: "FT" }] };
const nextRaw = { events: null };
const okFetch = async (url) => ({ ok: true, status: 200, json: async () => (String(url).includes("eventsnext") ? nextRaw : lastRaw) });
const failFetch = async () => ({ ok: false, status: 500, json: async () => ({}) });

await test("normalizeMatches 比分与字段", async () => {
  const m = normalizeMatches(lastRaw, "results");
  assert.equal(m[0].homeScore, 3);
  assert.equal(m[0].timeLocal, "15:30");
  assert.deepEqual(normalizeMatches(nextRaw, "events"), []);
  assert.deepEqual(normalizeMatches(null, "events"), []);
});
await test("live 拉取 + 休赛期 next 为空不算失败", async () => {
  resetHenanCache();
  const d = await getHenanData({ fetchFn: okFetch, now: 1000000 });
  assert.equal(d.source, "live");
  assert.equal(d.last.length, 1);
  assert.equal(d.next.length, 0);
});
await test("缓存 6 小时内不重复请求，失败回退 stale", async () => {
  let calls = 0;
  const counting = async (u) => { calls++; return okFetch(u); };
  const d1 = await getHenanData({ fetchFn: counting, now: 1000000 + HENAN_CACHE_TTL_MS - 1 });
  assert.equal(calls, 0);
  assert.equal(d1.source, "cache");
  const d2 = await getHenanData({ fetchFn: failFetch, now: 1000000 + HENAN_CACHE_TTL_MS + 1 });
  assert.equal(d2.stale, true);
  assert.equal(d2.last[0].homeScore, 3);
});
await test("无缓存失败回退静态且不编造比分", async () => {
  resetHenanCache();
  const d = await getHenanData({ fetchFn: failFetch, now: 9000000 });
  assert.equal(d.source, "static");
  assert.match(henanSummaryText(d), /不编造比分/);
});
await test("Pengu 聊天河南队在范围内本地快速", async () => {
  assert.equal(isInScopeQuestion("河南队下一场什么时候？"), true);
  assert.equal(isLocalFastQuestion("河南队比分多少"), true);
  resetHenanCache();
  const d = await getHenanData({ fetchFn: okFetch, now: 11000000 });
  const reply = localReply("河南队比分", { coins: 0, hunger: 50, mood: 50, energy: 50, level: 1, angry: false, inventoryText: "" }, [], [], [], "", [], henanSummaryText(d));
  assert.match(reply, /3:4|3 : 4|Henan FC 3/);
});
console.log(`\nhenan tests: ${passed} passed`);
