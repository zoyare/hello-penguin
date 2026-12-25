// 隔离回归测试：共享业务核心 pet-core.ts，内存 Store，不碰线上数据。
// 运行：node tests/pet-logic.test.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  applyCheckin, applyFeed, applyPlay, applyQuizReward, classifyChat, judgeQuiz,
  localReply, makeQuiz, migrateOldStore,
  optimisticCheckin, optimisticFeed, optimisticFocusComplete, optimisticPlay,
  optimisticRenamePet, optimisticSetReminder, optimisticSleepToggle, stateFromStore,
  thinkingText, isLocalFastQuestion, isInScopeQuestion, refusalReply, REFUSAL_LINES, applyFocusComplete, applyAddLog,
} from "../app/lib/pet-core.ts";
import { evaluateBadges, syncBadgeUnlocks, maxStreakInfo } from "../app/lib/badges.ts";

function seedStore(petOverrides = {}, storeOverrides = {}) {
  return {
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
}
let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

await test("旧版状态迁移不丢打卡/背包", async () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  const s = migrateOldStore({ coins: 30, bag: { "小鱼干": 1 }, checkins: { [today]: true }, exp: 20, level: 1, name: "小企鹅" });
  const st = stateFromStore(s, true);
  assert.equal(st.pet.coins, 30);
  assert.equal(st.pet.inventory.fish, 1);
  assert.equal(st.pet.checkedToday, true);
  const r = applyCheckin(s);
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 30, "迁移后同日打卡不得再发30");
});

await test("打卡只发一次奖励（重复）", async () => {
  const s = seedStore();
  const r = applyCheckin(s);
  assert.equal(r.ok, true);
  assert.equal(r.checkinInsert.reward_coins, 30);
  const again = applyCheckin(s);
  assert.equal(again.ok, false);
  assert.equal(again.pet.coins, 30);
  assert.equal(stateFromStore(s, true).pet.totalCheckins, 1);
});

await test("checkins 表已有记录时不重复发奖", async () => {
  const s = seedStore({ coins: 30 });
  const r = applyCheckin(s, true);
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 30);
  assert.equal(r.pet.checkedToday, true);
});

await test("喂食背包优先且不扣金币", async () => {
  const s = seedStore({ coins: 30, invFish: 1 });
  const r = applyFeed(s, "fish");
  assert.equal(r.ok, true);
  assert.equal(r.pet.coins, 30);
  assert.equal(r.pet.inventory.fish, 0);
  assert.ok(r.effect?.some((e) => e.startsWith("饱腹 +")));
  assert.equal(r.anim, "feed-fish");
});
await test("喂食金币扣费准确", async () => {
  const r = applyFeed(seedStore({ coins: 30 }), "noodle");
  assert.equal(r.ok, true);
  assert.equal(r.pet.coins, 12);
});
await test("金币不足拒绝且不扣费", async () => {
  const r = applyFeed(seedStore({ coins: 5 }), "fish");
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 5);
  assert.equal(r.pet.hunger, 50);
});
await test("太饱拒绝且不扣背包/金币", async () => {
  const r = applyFeed(seedStore({ coins: 30, invFish: 1, hunger: 98 }), "fish");
  assert.equal(r.ok, false);
  assert.equal(r.pet.coins, 30);
  assert.equal(r.pet.inventory.fish, 1);
});

await test("四种陪玩各有效果与动画", async () => {
  for (const kind of ["pat", "skate", "toss", "spin"]) {
    const r = applyPlay(seedStore({ mood: 40, energy: 90 }), kind);
    assert.equal(r.ok, true, kind);
    assert.ok(r.pet.mood > 40, kind);
    assert.equal(r.anim, `play-${kind}`);
    assert.ok(r.effect?.length, kind);
  }
});
await test("精力太低剧烈玩法拒绝、摸摸头可以", async () => {
  const s = seedStore({ energy: 8, mood: 40 });
  assert.equal(applyPlay(s, "skate").ok, false);
  assert.equal(applyPlay(s, "pat").ok, true);
});
await test("睡着拒绝陪玩和喂食", async () => {
  const s = seedStore({ sleeping: 1, coins: 30, invFish: 1 });
  assert.equal(applyPlay(s, "pat").ok, false);
  const f = applyFeed(s, "fish");
  assert.equal(f.ok, false);
  assert.equal(f.pet.inventory.fish, 1);
});

await test("聊天指令分类", async () => {
  assert.deepEqual(classifyChat("摸摸头"), { type: "play", kind: "pat" });
  assert.deepEqual(classifyChat("陪你滑冰"), { type: "play", kind: "skate" });
  assert.equal(classifyChat("十二周打卡图只能在下周一开始吗").type, "free");
  assert.equal(classifyChat("今天的任务我完成了").type, "checkin");
  assert.equal(classifyChat("今天几号？星期几？").type, "free");
  assert.deepEqual(classifyChat("以后叫你小冰"), { type: "rename", name: "小冰" });
  assert.deepEqual(classifyChat("把你的名字改成 Pengu"), { type: "rename", name: "Pengu" });
  assert.equal(classifyChat("你叫什么名字？").type, "free");
});

await test("聊天即时反馈与访客只读实现", async () => {
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  assert.match(pet, /pending\.thinking/, "思考气泡文案随问题类型变化");
  assert.match(pet, /网络有点慢/);
  assert.match(pet, /8000/);
  assert.match(pet, /再发一次/);
  assert.match(pet, /setPending\(\{ tempId/);
  assert.match(pet, /chat-msg-in/);
  assert.match(pet, /主人解锁/);
  assert.match(pet, /90 天/);
  assert.equal((pet.match(/invalidateQueries/g) ?? []).length, 1, "仅解锁后刷新身份，聊天不再整份重拉");
  const api = readFileSync(new URL("../app/components/api.ts", import.meta.url), "utf8");
  assert.ok(!api.includes("createClient"), "浏览器不再直连 Supabase");
  assert.ok(!api.includes("localStorage"), "浏览器不再本地存宠物数据");
  assert.match(api, /\/api\/pet\/action/);
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /pg-hero-jump-spin/);
  assert.ok(!/rotate\(360deg\)[^}]*hero|hero[^}]*rotate\(360deg\)/.test(css), "大企鹅不旋转");
});

await test("生气时拒绝陪玩", async () => {
  const RealDate = Date;
  const fakeNow = RealDate.parse("2026-12-30T12:00:00+08:00");
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [fakeNow])); }
    static now() { return fakeNow; }
  }
  globalThis.Date = FakeDate;
  try {
    const s = seedStore({ mood: 40, energy: 90, economySince: "2026-12-25", lastTs: fakeNow });
    const st = stateFromStore(s, true);
    assert.equal(st.pet.angry, true);
    assert.equal(applyPlay(s, "pat").ok, false);
  } finally { globalThis.Date = RealDate; }
});

await test("乐观更新：喂食/陪玩预测与服务端规则一致，拒绝不扣费", async () => {
  const s = seedStore({ coins: 30, invFish: 1, hunger: 50, mood: 50, energy: 90 });
  const st = stateFromStore(s, true);
  const fed = optimisticFeed(st, "fish");
  assert.equal(fed.ok, true);
  assert.equal(fed.pet.inventory.fish, 0, "背包优先");
  assert.equal(fed.pet.coins, 30, "吃背包不扣金币");
  assert.ok(fed.pet.hunger > 50 && fed.anim === "feed-fish");
  const played = optimisticPlay(st, "pat");
  assert.equal(played.ok, true);
  assert.ok(played.pet.mood > 50 && played.anim === "play-pat");
  const poor = stateFromStore(seedStore({ coins: 3, hunger: 50 }), true);
  const refused = optimisticFeed(poor, "noodle");
  assert.equal(refused.ok, false);
  assert.equal(refused.pet.coins, 3, "金币不足预测不扣费");
  const angry = stateFromStore(seedStore({ angry: 1 }), true);
  angry.pet.angry = true;
  assert.equal(optimisticPlay(angry, "pat").ok, false, "生气拒绝陪玩");
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  assert.match(pet, /onMutate: \(food\) => optimistic/);
  assert.match(pet, /rollback\(ctx\)/, "失败回滚快照");
  assert.match(pet, /overscroll-contain/, "聊天滚动不链到主页面");
  assert.match(pet, /data-chat-scroll/);
  assert.match(pet, /touch-pan-y/);
  assert.match(pet, /和 Pengu 聊天/, "页签文案为「和 Pengu 聊天」");
  assert.doesNotMatch(pet, />\s*Pengu 聊天\s*</, "旧页签文案已去掉");
});

await test("乐观更新：睡觉/打卡/专注/提醒预测与服务端规则一致，面板无改名入口", async () => {
  const st = stateFromStore(seedStore({ coins: 22, energy: 40 }), true);
  const slept = optimisticSleepToggle(st, true);
  assert.equal(slept.ok, true);
  assert.equal(slept.pet.sleeping, true, "点击瞬间进入睡觉状态");
  assert.match(slept.say, /晚安/);
  const woke = optimisticSleepToggle({ ...st, pet: slept.pet }, false);
  assert.equal(woke.ok, true);
  assert.equal(woke.pet.sleeping, false, "叫醒瞬间醒来");
  assert.equal(optimisticSleepToggle(st, false).ok, false, "醒着叫醒被拒且有文案");
  const checked = optimisticCheckin(st);
  assert.equal(checked.ok, true);
  assert.equal(checked.pet.checkedToday, true);
  assert.ok(checked.pet.coins >= 52, "打卡金币即时到账预测");
  assert.equal(optimisticCheckin({ ...st, pet: checked.pet, checkins: [checked.pet.today] }).ok, false, "重复打卡预测拒绝");
  const focused = optimisticFocusComplete(st, 25);
  assert.equal(focused.ok, true);
  assert.ok(focused.pet.exp > st.pet.exp || focused.pet.level > st.pet.level, "专注经验即时预测");
  assert.equal(optimisticRenamePet(st, "Pengu").pet.name, "Pengu");
  assert.equal(optimisticSetReminder(st, "08:00").pet.reminder, "08:00");
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  for (const fn of ["optimisticSleepToggle", "optimisticCheckin", "optimisticFocusComplete", "optimisticSetReminder"]) {
    assert.match(pet, new RegExp(`onMutate:[^\\n]*${fn}`), `${fn} 已接 onMutate 即时反馈`);
  }
  assert.doesNotMatch(pet, /点这里可以改名|renameMut|FIELDS\.renamePet/, "宠物面板不显示修改名称入口");
  assert.match(pet, /<span className="truncate px-1 font-display text-xl[^>]*>\{pet\.name\}<\/span>/, "宠物面板只显示名字");
  assert.match(pet, /disabled=\{sleepMut\.isPending\}/, "睡觉按钮 pending 防连点");
  assert.match(pet, /disabled=\{checkinMut\.isPending\}/, "打卡按钮 pending 防连点");
  const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");
  assert.match(app, /乐观删除/, "日志删除即时反馈");
  assert.match(app, /乐观保存/, "日志保存即时反馈");
});

await test("思考气泡：文案随问题类型变化且发送即出现", async () => {
  assert.equal(thinkingText("最近学了什么？看看学习日志"), "翻你的笔记中…");
  assert.equal(thinkingText("你什么时候出生的？"), "翻你的笔记中…");
  assert.equal(thinkingText("今天几号？"), "看看我的小时钟…");
  assert.equal(thinkingText("今天学什么？"), "翻翻学习计划…");
  assert.equal(thinkingText("我学完了，打卡"), "收到，马上办…");
  assert.equal(thinkingText("讲个笑话"), "让我想想…");
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  assert.match(pet, /data-thinking-bubble/, "思考气泡有明确标记");
  assert.match(pet, /thinkingText\(t\)/, "发送时按问题类型生成思考文案");
  assert.match(pet, /300 - \(Date\.now\(\) - sentAt\)/, "思考气泡最少停留约300ms，回复一到立刻替换");
  assert.match(pet, /chat-thinking-img/, "企鹅歪头眨眼动画");
});

await test("本地问答能读学习日志：出生与笔记查询", async () => {
  const logs = [
    { id: 1, date: "2026-12-25", title: "小企鹅的诞生", body: "12.25日20：00出生啦！！！", tags: "", checkText: "" },
    { id: 2, date: "2026-12-28", title: "Python 函数", body: "空白重写了任务管理器", tags: "Python", checkText: "" },
  ];
  const pet = { coins: 22, hunger: 80, mood: 90, energy: 90, level: 2, angry: false, inventoryText: "背包空空" };
  const birth = localReply("你什么时候出生的？", pet, [], logs);
  assert.match(birth, /小企鹅的诞生/);
  assert.match(birth, /20：00/);
  const recent = localReply("最近学了什么？看看学习日志", pet, [], logs);
  assert.match(recent, /Python 函数/);
  const hit = localReply("笔记里 Python 函数记了什么", pet, [], logs);
  assert.match(hit, /空白重写/);
  assert.match(localReply("你什么时候出生的？", pet, [], []), /还没写进学习日志/);
});

await test("复习自测：基于日志出题判题，奖励每日上限3次防刷幂等", async () => {
  const logs = [
    { id: 1, date: "2026-12-28", title: "Python 函数与 JSON", body: "空白重写任务管理器，字典存取与 json 序列化", tags: "Python,JSON", checkText: "能独立写出增删改查" },
  ];
  const q = makeQuiz(logs, 12345);
  assert.ok(q && q.question.includes("Python"), "基于日志出题");
  assert.equal(makeQuiz([], 1), null, "无日志不出题");
  assert.equal(judgeQuiz("Python 函数和 JSON 序列化", q).correct, true, "命中关键词判对");
  assert.equal(judgeQuiz("不知道", q).correct, false, "无关答案判错");
  assert.equal(judgeQuiz("", q).correct, false, "空答案判错");
  const s = seedStore({ coins: 22 });
  assert.equal(applyQuizReward(s, "a1", false).rewardCoins, 0, "答错不发奖");
  assert.equal(s.pet.coins, 22);
  const r1 = applyQuizReward(s, "a1", true);
  assert.equal(r1.rewarded, true); assert.equal(s.pet.coins, 27, "答对+5");
  const dup = applyQuizReward(s, "a1", true);
  assert.equal(dup.duplicate, true); assert.equal(s.pet.coins, 27, "同 attemptId 不重复发");
  applyQuizReward(s, "a2", true); applyQuizReward(s, "a3", true);
  assert.equal(s.pet.coins, 37, "每日3次共+15");
  const over = applyQuizReward(s, "a4", true);
  assert.equal(over.rewarded, false); assert.equal(s.pet.coins, 37, "超上限不发奖防刷");
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  assert.match(pet, /考考我/, "聊天有考考我入口");
  assert.match(pet, /quizReward/, "答对调用服务端发奖");
});

await test("成就徽章：判定边界/进度/推导日期/不重复解锁", async () => {
  const m = {
    checkins: ["2026-12-28", "2026-12-29", "2026-12-30", "2027-01-02"],
    logDates: ["2026-12-25"], level: 2, quizCorrect: 9, focusCount: 10,
  };
  const badges = evaluateBadges(m, {});
  const byId = Object.fromEntries(badges.map((b) => [b.id, b]));
  assert.equal(byId["first-checkin"].unlocked, true);
  assert.equal(byId["first-checkin"].unlockedAt, "2026-12-28");
  assert.equal(byId["streak-3"].unlocked, true);
  assert.equal(byId["streak-3"].unlockedAt, "2026-12-30");
  assert.equal(byId["streak-7"].unlocked, false);
  assert.equal(byId["streak-7"].progress, 3);
  assert.equal(byId["quiz-10"].progress, 9);
  assert.equal(byId["focus-10"].unlocked, true);
  assert.equal(maxStreakInfo(m.checkins).max, 3);
  const first = syncBadgeUnlocks(m, {}, "2027-01-02");
  assert.ok(first.newly.length >= 4);
  const second = syncBadgeUnlocks(m, first.recorded, "2027-01-03");
  assert.equal(second.newly.length, 0, "已记录不重复解锁");
  // 空数据全灰、进度 0
  const empty = evaluateBadges({ checkins: [], logDates: [], level: 1, quizCorrect: 0, focusCount: 0 });
  assert.ok(empty.every((b) => !b.unlocked && b.progress <= b.goal));
});

await test("徽章计数：专注/自测累计与写日志解锁", async () => {
  const s = seedStore();
  applyFocusComplete(s, 25);
  applyFocusComplete(s, 5); // 休息不计数
  assert.equal(s.stats.focusCount, 1);
  const r = applyAddLog(s, { date: "2026-12-25", title: "第一篇", body: "x", tags: "", checkText: "" });
  assert.ok(r.newBadges?.some((b) => b.id === "logs-1"));
  const st = stateFromStore(s, false);
  assert.ok(st.badges.find((b) => b.id === "logs-1").unlocked, "访客状态含徽章墙");
});

await test("聊天本地快速路径分类：事实问题走本地，解释类走 AI", async () => {
  for (const q of ["你什么时候出生的？", "我最近学了什么？", "今天几号？", "我有多少金币？", "我解锁了哪些徽章？"]) {
    assert.equal(isLocalFastQuestion(q), true, q);
  }
  for (const q of ["解释一下二分查找原理", "为什么 FastAPI 快？", "帮我写一段代码"]) {
    assert.equal(isLocalFastQuestion(q), false, q);
  }
});

await test("Pengu 回答范围：范围外拒绝轮换，范围内放行", async () => {
  for (const q of ["今天天气怎么样？", "讲个笑话", "帮我写作业", "考试答案是什么", "某明星的手机号是多少", "推荐一部电影"]) {
    assert.equal(isInScopeQuestion(q), false, q);
  }
  for (const q of ["解释一下二分查找原理", "总结我的学习日志", "今天学什么？", "我最近学了什么？", "好累想放弃，鼓励我一下", "这个网站的项目怎么讲？"]) {
    assert.equal(isInScopeQuestion(q), true, q);
  }
  const lines = new Set(["天气", "笑话", "新闻", "八卦", "彩票", "电影"].map((q) => refusalReply(q)));
  assert.ok(lines.size >= 3, "拒绝话术应轮换多句");
  assert.ok([...lines].every((l) => REFUSAL_LINES.includes(l)));
});

console.log(`\n全部 ${passed} 项测试通过`);
