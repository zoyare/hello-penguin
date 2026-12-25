// GitHub 动态同步隔离测试：mock fetch，不碰真实网络。
// 运行：node tests/github.test.mjs
import assert from "node:assert";
import {
  getGithubActivity, githubSummaryText, normalizeEvents, normalizeRepos,
  resetGithubCache, GITHUB_CACHE_TTL_MS,
} from "../app/lib/github.ts";
import { isInScopeQuestion, isLocalFastQuestion, localReply, thinkingText } from "../app/lib/pet-core.ts";

let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`ok ${passed} - ${name}`); }

const reposRaw = [
  { name: "hello-penguin", description: "个人网站", language: "TypeScript", stargazers_count: 3, forks_count: 1, pushed_at: "2026-12-25T10:00:00Z", html_url: "https://github.com/zoyare/hello-penguin", fork: false },
  { name: "dsh-chinese", description: null, language: null, stargazers_count: 0, forks_count: 0, pushed_at: "2026-12-24T10:00:00Z", html_url: "https://github.com/zoyare/dsh-chinese", fork: false },
  { bogus: true },
];
const eventsRaw = [
  { type: "PushEvent", repo: { name: "zoyare/hello-penguin" }, payload: { ref: "refs/heads/main", commits: [{}, {}] }, created_at: "2026-12-25T11:00:00Z" },
  { type: "CreateEvent", repo: { name: "zoyare/food-locator" }, payload: { ref_type: "branch", ref: "dev" }, created_at: "2026-12-24T09:00:00Z" },
  { type: "WatchEvent", repo: { name: "someone/else" }, payload: {}, created_at: "2026-12-23T09:00:00Z" },
  { nope: 1 },
];
const okFetch = async (url) => ({
  ok: true, status: 200,
  json: async () => (String(url).includes("/repos") ? reposRaw : eventsRaw),
});
const failFetch = async () => ({ ok: false, status: 403, json: async () => ({ message: "rate limit" }) });

await test("normalizeRepos：字段映射、排序、坏数据过滤", async () => {
  const repos = normalizeRepos(reposRaw);
  assert.equal(repos.length, 2);
  assert.equal(repos[0].name, "hello-penguin");
  assert.equal(repos[0].stars, 3);
  assert.equal(repos[1].description, "");
  assert.deepEqual(normalizeRepos(null), []);
  assert.deepEqual(normalizeRepos("x"), []);
});

await test("normalizeEvents：中文摘要与坏数据过滤", async () => {
  const events = normalizeEvents(eventsRaw);
  assert.equal(events.length, 3);
  assert.match(events[0].summary, /2 个提交.*main/);
  assert.match(events[1].summary, /创建了分支 dev/);
  assert.deepEqual(normalizeEvents(undefined), []);
});

await test("API 成功：live 数据并写入缓存", async () => {
  resetGithubCache();
  const d = await getGithubActivity({ fetchFn: okFetch, now: 1000000 });
  assert.equal(d.source, "live");
  assert.equal(d.stale, false);
  assert.equal(d.repos.length, 2);
  assert.equal(d.events.length, 3);
});

await test("缓存：1 小时内不重复请求", async () => {
  let calls = 0;
  const counting = async (url) => { calls++; return okFetch(url); };
  const d = await getGithubActivity({ fetchFn: counting, now: 1000000 + GITHUB_CACHE_TTL_MS - 1 });
  assert.equal(calls, 0, "缓存期内不得发请求");
  assert.equal(d.source, "cache");
  assert.equal(d.stale, false);
});

await test("限流失败回退上次缓存并标 stale", async () => {
  const d = await getGithubActivity({ fetchFn: failFetch, now: 1000000 + GITHUB_CACHE_TTL_MS + 1 });
  assert.equal(d.source, "cache");
  assert.equal(d.stale, true);
  assert.equal(d.repos[0].name, "hello-penguin", "回退旧数据不白屏");
});

await test("无缓存且失败回退静态项目卡", async () => {
  resetGithubCache();
  const d = await getGithubActivity({ fetchFn: failFetch, now: 5000000 });
  assert.equal(d.source, "static");
  assert.ok(d.repos.some((r) => r.name === "hello-penguin"));
});

await test("空数据视为失败回退静态", async () => {
  resetGithubCache();
  const empty = async () => ({ ok: true, status: 200, json: async () => [] });
  const d = await getGithubActivity({ fetchFn: empty, now: 6000000 });
  assert.equal(d.source, "static");
});

await test("Pengu 聊天：GitHub 问题在范围内、本地快速、摘要可答", async () => {
  assert.equal(isInScopeQuestion("最近 GitHub 有什么动态？"), true);
  assert.equal(isLocalFastQuestion("最近 GitHub 有什么动态？"), true);
  assert.equal(thinkingText("看看 GitHub 动态"), "看看 GitHub 动态…");
  resetGithubCache();
  const d = await getGithubActivity({ fetchFn: okFetch, now: 7000000 });
  const summary = githubSummaryText(d);
  assert.match(summary, /hello-penguin/);
  const reply = localReply("最近项目动态怎么样", { coins: 0, hunger: 50, mood: 50, energy: 50, level: 1, angry: false, inventoryText: "" }, [], [], [], summary);
  assert.match(reply, /GitHub 动态/);
});

console.log(`\ngithub tests: ${passed} passed`);
