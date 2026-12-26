// 追加 2457：2 心情日记 / 4 课程进度墙 / 5 AI周报 （本地验证，待上传）
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { defaultStore, normalizeStore, stateFromStore, applyGenerateDiary, applyEditDiary, applyDeleteDiary, composeDiaryText } from "../app/lib/pet-core.ts";
let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`ok ${passed} - ${name}`); }
const seed = () => { const s = defaultStore(); s.pet.coins = 42; s.pet.mood = 88; return s; };

test("2 心情日记：按真实状态生成、幂等更新、主人亲改不覆盖", () => {
  const s = seed();
  s.checkins = ["2026-12-26"];
  s.logs = [{ id: 1, date: "2026-12-26", title: "Python 变量", body: "x", tags: "Python", checkText: "" }];
  const r = applyGenerateDiary(s, "2026-12-26");
  assert.equal(r.ok, true); assert.equal(r.diary.length, 1);
  assert.match(r.diary[0].text, /Python 变量/); assert.match(r.diary[0].text, /金币 42/);
  assert.equal(r.diary[0].emoji, "🥳");
  applyGenerateDiary(s, "2026-12-26");
  assert.equal(s.diary.length, 1, "同日不重复");
  assert.equal(applyEditDiary(s, r.diary[0].id, "主人改的日记").ok, true);
  assert.equal(applyGenerateDiary(s, "2026-12-26").ok, false, "亲改不覆盖");
  assert.equal(s.diary[0].text, "主人改的日记");
  assert.equal(applyDeleteDiary(s, r.diary[0].id).ok, true);
  assert.equal(applyDeleteDiary(s, 999).ok, false);
  assert.match(composeDiaryText(seed(), "2026-12-26"), /还没打卡/);
  const st = stateFromStore(normalizeStore(s), false);
  assert.ok(Array.isArray(st.diary), "访客可读日记");
  const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");
  assert.match(app, /Pengu 心情日记/); assert.match(app, /生成今日日记/);
});
console.log(`features5: ${passed} passed`);

import { applySaveCourse, applyDeleteCourse, DEFAULT_COURSES } from "../app/lib/pet-core.ts";
test("4 课程墙：默认课程、主人编辑进度/状态、新增删除、访客只读数据", () => {
  const s = seed();
  assert.equal(stateFromStore(normalizeStore(s), false).courses.length, DEFAULT_COURSES.length);
  const r = applySaveCourse(s, { id: 1, title: DEFAULT_COURSES[0].title, provider: "黑马程序员 · B站", progress: 35, status: "doing", note: "函数与类" });
  assert.equal(r.ok, true); assert.equal(r.courses[0].progress, 35);
  assert.equal(applySaveCourse(s, { title: "", provider: "", progress: 0, status: "todo", note: "" }).ok, false);
  const added = applySaveCourse(s, { title: "新课程", provider: "自学", progress: 150, status: "done", note: "" });
  assert.equal(added.courses.at(-1).progress, 100, "进度封顶且完成=100");
  assert.equal(applyDeleteCourse(s, added.courses.at(-1).id).ok, true);
  assert.equal(applyDeleteCourse(s, 999).ok, false);
  const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");
  assert.match(app, /课程进度墙/); assert.match(app, /访客只读/);
});
console.log(`features5 cumulative: ${passed} passed`);
