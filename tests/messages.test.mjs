// 访客留言板隔离测试（功能 6/6）。
import assert from "node:assert";
import { RateLimiter, validateMessage } from "../app/lib/messages.ts";
import { applyApproveMessage, applyDeleteMessage, applySubmitMessage, defaultStore, normalizeStore, stateFromStore } from "../app/lib/pet-core.ts";
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`ok ${passed} - ${name}`); }

await test("校验：空/超长/敏感词/多链接/刷屏拦截，正常通过", async () => {
  assert.equal(validateMessage("a", "").ok, false);
  assert.equal(validateMessage("a", "x".repeat(301)).ok, false);
  assert.equal(validateMessage("a", "加微信领福利").ok, false);
  assert.equal(validateMessage("a", "看 https://a.com 和 https://b.com").ok, false);
  assert.equal(validateMessage("a", "好".repeat(30)).ok, false);
  const ok = validateMessage("", "Pengu 好可爱，学习加油！");
  assert.equal(ok.ok, true);
  assert.equal(ok.name, "路过的小伙伴");
});
await test("限流：每小时 3 条，超限拒绝，窗口后恢复", async () => {
  const rl = new RateLimiter(3, 3600000);
  assert.equal(rl.allow("1.2.3.4", 0), true);
  assert.equal(rl.allow("1.2.3.4", 1000), true);
  assert.equal(rl.allow("1.2.3.4", 2000), true);
  assert.equal(rl.allow("1.2.3.4", 3000), false);
  assert.equal(rl.allow("5.6.7.8", 3000), true, "不同 IP 不受影响");
  assert.equal(rl.allow("1.2.3.4", 3600001), true, "窗口后恢复");
});
await test("提交待审核：访客看不到，主人审核后访客可见，删除生效", async () => {
  const s = defaultStore();
  const { id } = applySubmitMessage(s, "小明", "加油！");
  assert.equal(stateFromStore(s, false).messages.length, 0, "未审核访客不可见");
  assert.equal(stateFromStore(s, true).messages.length, 1, "主人可见待审核");
  assert.equal(applyApproveMessage(s, id).ok, true);
  assert.equal(stateFromStore(s, false).messages.length, 1, "审核后访客可见");
  assert.equal(applyDeleteMessage(s, id).ok, true);
  assert.equal(stateFromStore(s, true).messages.length, 0);
});
await test("normalize 旧数据无 messages 不崩", async () => {
  const old = normalizeStore({ pet: defaultStore().pet, checkins: [], logs: [], chat: [], nextLogId: 1, nextChatId: 1 });
  assert.deepEqual(old.messages, []);
  assert.deepEqual(stateFromStore(old, false).messages, []);
});
console.log(`\nmessages tests: ${passed} passed`);
