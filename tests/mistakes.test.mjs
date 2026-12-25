// 错题卡点本隔离测试（功能 4/6）。
import assert from "node:assert";
import {
  applyAddMistake, applyDeleteMistake, applyReviewMistake, applyUpdateMistake,
  defaultStore, isInScopeQuestion, isLocalFastQuestion, localReply,
  mistakesReviewText, normalizeStore, stateFromStore,
} from "../app/lib/pet-core.ts";

let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`ok ${passed} - ${name}`); }

await test("增删改查与复习标记", async () => {
  const s = defaultStore();
  const a = applyAddMistake(s, { title: "二分边界", detail: "死循环", solution: "mid+1", tags: "C++" });
  const b = applyAddMistake(s, { title: "input 类型", detail: "", solution: "先 int()", tags: "Python" });
  assert.equal(s.mistakes.length, 2);
  assert.notEqual(a.id, b.id);
  const up = applyUpdateMistake(s, { ...a.mistake, solution: "更新的办法" });
  assert.equal(up.ok, true);
  assert.equal(s.mistakes[0].solution, "更新的办法");
  const rv = applyReviewMistake(s, a.id, false);
  assert.equal(rv.mistake.reviewCount, 1);
  assert.equal(rv.mistake.status, "open");
  const done = applyReviewMistake(s, a.id, true);
  assert.equal(done.mistake.status, "resolved");
  assert.equal(done.mistake.reviewCount, 2);
  assert.equal(applyDeleteMistake(s, b.id).ok, true);
  assert.equal(applyDeleteMistake(s, 999).ok, false);
});

await test("state 暴露 mistakes：未解决优先，访客可读", async () => {
  const s = defaultStore();
  applyAddMistake(s, { title: "已解决的", detail: "", solution: "", tags: "", status: "resolved" });
  applyAddMistake(s, { title: "待解决的", detail: "", solution: "", tags: "" });
  const visitor = stateFromStore(s, false);
  assert.equal(visitor.mistakes.length, 2);
  assert.equal(visitor.mistakes[0].title, "待解决的");
  assert.deepEqual(visitor.chat, []);
});

await test("normalize 旧数据无 mistakes 不崩，坏数据过滤", async () => {
  const old = normalizeStore({ pet: defaultStore().pet, checkins: [], logs: [], chat: [], nextLogId: 1, nextChatId: 1 });
  assert.deepEqual(old.mistakes, []);
  const dirty = normalizeStore({ ...defaultStore(), mistakes: [{ title: "好的" }, { title: "" }, "x", { title: "状态怪", status: "weird" }] });
  assert.equal(dirty.mistakes.length, 2);
  assert.equal(dirty.mistakes[1].status, "open");
  assert.ok(dirty.nextMistakeId > 2);
});

await test("Pengu 复习提醒：未解决优先、空本与全解决文案", async () => {
  assert.match(mistakesReviewText([]), /还是空的/);
  const s = defaultStore();
  applyAddMistake(s, { title: "卡点A", detail: "详情", solution: "", tags: "" });
  assert.match(mistakesReviewText(s.mistakes), /1 个卡点还没解决/);
  applyReviewMistake(s, s.mistakes[0].id, true);
  assert.match(mistakesReviewText(s.mistakes), /全部解决/);
  assert.equal(isInScopeQuestion("我的错题卡点有哪些？"), true);
  assert.equal(isLocalFastQuestion("我的错题卡点有哪些？"), true);
  const reply = localReply("复习卡点", { coins: 0, hunger: 50, mood: 50, energy: 50, level: 1, angry: false, inventoryText: "" }, [], [], [], "", s.mistakes);
  assert.match(reply, /全部解决/);
});

console.log(`\nmistakes tests: ${passed} passed`);
