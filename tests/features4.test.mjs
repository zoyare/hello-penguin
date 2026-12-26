// 追加功能逐项测试：1 换装（后续功能继续往这里加）
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { applyBuyOutfit, applyEquipOutfit, normalizeOutfit, normalizeStore, stateFromStore, defaultStore } from "../app/lib/pet-core.ts";

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`ok ${passed} - ${name}`); }
const seed = (coins=100) => { const s=defaultStore(); s.pet.coins=coins; s.pet.name="小企鹅"; return s; };

test("1 换装：金币不足不扣费不拥有", () => {
  const s=seed(10); const r=applyBuyOutfit(s,"wool-hat");
  assert.equal(r.ok,false); assert.equal(s.pet.coins,10); assert.deepEqual(s.outfit.owned,[]);
});
test("1 换装：购买扣币、自动穿上、重复购买不重复扣", () => {
  const s=seed(100); const r=applyBuyOutfit(s,"wool-hat");
  assert.equal(r.ok,true); assert.equal(s.pet.coins,55); assert.equal(r.pet.outfit.equipped.head,"wool-hat");
  const again=applyBuyOutfit(s,"wool-hat"); assert.equal(again.ok,false,"已拥有拒绝"); assert.equal(s.pet.coins,55,"不重复扣币");
});
test("1 换装：同槽替换、点已穿脱下、全部脱下、未拥有拒绝", () => {
  const s=seed(200); applyBuyOutfit(s,"wool-hat"); applyBuyOutfit(s,"bow");
  assert.equal(s.outfit.equipped.head,"bow");
  assert.equal(applyEquipOutfit(s,"head","").pet.outfit.equipped.head,undefined);
  applyEquipOutfit(s,"head","wool-hat"); applyBuyOutfit(s,"glasses");
  assert.equal(applyEquipOutfit(s,"face","").pet.outfit.equipped.face,undefined);
  assert.equal(applyEquipOutfit(s,"head","crown").ok,false); assert.equal(applyEquipOutfit(s,"face","bow").ok,false,"部位不匹配拒绝");
});
test("1 换装：normalize 过滤坏数据且未拥有不能装备", () => {
  assert.deepEqual(normalizeOutfit({owned:["wool-hat","bad"],equipped:{head:"wool-hat",face:"glasses"}}),
    {owned:["wool-hat"],equipped:{head:"wool-hat"}});
  const s=normalizeStore({...seed(),outfit:{owned:["glasses"],equipped:{face:"glasses"}}});
  assert.equal(stateFromStore(s,false).pet.outfit.equipped.face,"glasses","访客可看装扮");
});
test("1 换装：面板商店与身上叠加，访客购买走主人守卫", () => {
  const pet=readFileSync(new URL("../app/components/Pet.tsx",import.meta.url),"utf8");
  assert.match(pet,/Pengu 换装/); assert.match(pet,/OutfitOverlay/);
  assert.match(pet,/guardOwner\(\)\) outfitMut\.mutate/);
  assert.match(pet,/pet\.name === "小企鹅" \? "Pengu"/);
});
console.log(`features4: ${passed} passed`);

import { weeklyProgress, overallProgress, skillRadar } from "../app/lib/progress.ts";
test("2 进度：12 周条形按真实打卡/日志，未来周为 0", () => {
  const weeks = weeklyProgress("2026-12-28", ["2026-12-28","2026-12-29","2027-01-04"], [{date:"2026-12-29"}], "2027-01-05");
  assert.equal(weeks.length,12); assert.equal(weeks[0].checkins,2); assert.equal(weeks[0].logs,1);
  assert.equal(weeks[1].state,"current"); assert.equal(weeks[11].percent,0);
  assert.equal(overallProgress(weeks),4);
});
test("2 雷达：无记录全低、相关日志涨对应轴且封顶 100", () => {
  const empty=skillRadar({logs:[{tags:"",title:"小企鹅的诞生",body:"出生啦"}],stats:{quizCorrect:9,focusCount:9},badges:[{unlocked:true}],totalCheckins:2});
  assert.deepEqual(empty.map(x=>x.label),["Python","FastAPI","AI·RAG","数据库","C++ 算法","工程化"]);
  assert.ok(empty.every(x=>x.value===0),"无关日志/徽章/打卡不预填");
  const many=skillRadar({logs:Array.from({length:30},()=>({tags:"Python,FastAPI",title:"Python FastAPI",body:"RAG 大模型 C++ 算法 Git 复盘"})),stats:{quizCorrect:9,focusCount:9},totalCheckins:50});
  assert.ok(many.every(x=>x.value<=100)); assert.ok(many.find(x=>x.label==="Python").value>50);
  const app=readFileSync(new URL("../app/components/App.tsx",import.meta.url),"utf8");
  assert.match(app,/技能雷达（活动量估算）/); assert.match(app,/每周完成度/);
});
console.log(`features4 cumulative: ${passed} passed`);

import { matchdayReminder } from "../app/lib/henan.ts";
test("3 比赛日：今天/明天/3天内提醒，远期与无赛程不吵", () => {
  const m=(date)=>({event:"",home:"Henan FC",away:"Rival",homeScore:null,awayScore:null,date,timeLocal:"19:35",league:"CSL",venue:"航海体育场",status:""});
  assert.equal(matchdayReminder([m("2027-03-01")],"2027-03-01").level,"today");
  assert.equal(matchdayReminder([m("2027-03-02")],"2027-03-01").level,"tomorrow");
  assert.equal(matchdayReminder([m("2027-03-04")],"2027-03-01").level,"soon");
  assert.equal(matchdayReminder([m("2027-03-20")],"2027-03-01").level,"none");
  assert.equal(matchdayReminder([],"2027-03-01").match,null);
  assert.equal(matchdayReminder([m("2027-02-01")],"2027-03-01").match,null,"过去比赛不提醒");
  const app=readFileSync(new URL("../app/components/App.tsx",import.meta.url),"utf8");
  const pet=readFileSync(new URL("../app/components/Pet.tsx",import.meta.url),"utf8");
  assert.match(app,/比赛日提醒/); assert.match(app,/Notification\.requestPermission/);
  assert.match(pet,/henan-bubble-/);
});
console.log(`features4 cumulative: ${passed} passed`);

import { OUTFITS } from "../app/lib/pet-core.ts";
test("1 换装契约：9 件 id/价格与云端一致，action 参数 item 与 slot/item", () => {
  assert.deepEqual(OUTFITS.map(x=>[x.id,x.price,x.slot]), [
    ["red-scarf",30,"neck"],["bow",25,"head"],["cap",40,"head"],["wool-hat",45,"head"],
    ["glasses",35,"face"],["sunglasses",50,"face"],["henan-jersey",60,"body"],
    ["grad-cap",80,"head"],["crown",120,"head"]]);
  const db=readFileSync(new URL("../app/lib/pet-db.ts",import.meta.url),"utf8");
  assert.match(db,/buyOutfit \{ item \}/); assert.match(db,/equipOutfit \{ slot, item \}/);
  // 河南队球衣是红色：自绘 SVG，不用会渲染成绿色的 👕
  const pet=readFileSync(new URL("../app/components/Pet.tsx",import.meta.url),"utf8");
  assert.match(pet,/HenanJerseyIcon/); assert.match(pet,/fill="#d92323"/);
  assert.ok(!pet.includes("👕") && !OUTFITS.some(x=>x.emoji==="👕"), "no green shirt emoji");
  // 9 件逐件贴合配置齐全（位置/比例/角度/层级）
  for (const x of OUTFITS) assert.ok(pet.includes(`"${x.id}":`), `fit ${x.id}`);
  assert.match(pet,/transformOrigin: "50% 85%"/);
  const st=stateFromStore(normalizeStore({...seed(),outfit:{owned:["bow"],equipped:{head:"bow"}}}),false);
  assert.deepEqual(st.pet.outfit,{owned:["bow"],equipped:{head:"bow"}});
  assert.deepEqual(st.outfit,st.pet.outfit);
});
console.log(`features4 cumulative: ${passed} passed`);

import { parseContributions } from "../app/lib/github.ts";
test("4 贡献墙：解析真实日历 HTML 的日期/计数/色阶，坏数据为空不编造", () => {
  const html = `<td data-date="2026-12-25" id="contribution-day-component-4-52" data-level="3"></td>
  <tool-tip for="contribution-day-component-4-52">7 contributions on December 25th.</tool-tip>
  <td data-date="2026-12-24" id="contribution-day-component-3-52" data-level="0"></td>
  <tool-tip for="contribution-day-component-3-52">No contributions on December 24th.</tool-tip>`;
  const c = parseContributions(html);
  assert.deepEqual(c.days.map(d=>[d.date,d.count,d.level]), [["2026-12-24",0,0],["2026-12-25",7,3]]);
  assert.equal(c.total,7); assert.equal(c.activeDays,1);
  assert.deepEqual(parseContributions("<html>nope</html>"), {days:[],total:0,activeDays:0});
  const app=readFileSync(new URL("../app/components/App.tsx",import.meta.url),"utf8");
  assert.match(app,/GitHub 贡献墙/);
});
console.log(`features4 cumulative: ${passed} passed`);

import { applyGiveHeart, normalizeHearts } from "../app/lib/pet-core.ts";
test("5 爱心：设备每日5颗/间隔2秒/全站上限，计数真实累加", () => {
  const s = seed(); const hash = "a".repeat(32); const t0 = Date.parse("2026-12-26T10:00:00Z");
  assert.equal(applyGiveHeart(s, hash, "2026-12-26", t0).ok, true);
  assert.equal(applyGiveHeart(s, hash, "2026-12-26", t0 + 500).ok, false, "2秒内拒绝");
  for (let i = 1; i < 5; i++) assert.equal(applyGiveHeart(s, hash, "2026-12-26", t0 + i * 3000).ok, true);
  const sixth = applyGiveHeart(s, hash, "2026-12-26", t0 + 30000);
  assert.equal(sixth.ok, false); assert.equal(sixth.total, 5); assert.equal(sixth.remaining, 0);
  assert.equal(applyGiveHeart(s, "b".repeat(32), "2026-12-26", t0 + 31000).total, 6, "别的设备可送");
  assert.equal(applyGiveHeart(s, "not-a-hash", "2026-12-26", t0 + 32000).ok, false);
  const full = seed(); full.hearts = { total: 5000, byDate: { "2026-12-26": 5000 }, devices: {} };
  assert.equal(applyGiveHeart(full, hash, "2026-12-26", t0).ok, false, "全站上限");
  assert.deepEqual(normalizeHearts({ total: "x", byDate: { bad: 3 }, devices: { raw: {} } }), { total: 0, byDate: {}, devices: {} });
  const route = readFileSync(new URL("../app/api/hearts/route.ts", import.meta.url), "utf8");
  assert.match(route, /createHash\("sha256"\)/); assert.match(route, /website/);
  const st = stateFromStore(normalizeStore(s), false);
  assert.equal(st.hearts.total, 6, "访客可见计数且不暴露设备哈希");
  assert.equal(JSON.stringify(st.hearts).includes(hash), false);
});
console.log(`features4 cumulative: ${passed} passed`);

import { countdownViews, BUILTIN_COUNTDOWNS } from "../app/lib/countdowns.ts";
import { applyAddCountdown, applyDeleteCountdown } from "../app/lib/pet-core.ts";
test("6 倒计时：内置节点/天数/生日循环/自定义增删与校验", () => {
  assert.equal(BUILTIN_COUNTDOWNS.length, 6);
  const views = countdownViews([], "2026-12-26");
  const start = views.find(v => v.id === "plan-start");
  assert.equal(start.days, 2); assert.equal(start.label, "还有 2 天");
  assert.equal(views.find(v => v.id === "pengu-birthday").date, "2027-12-25", "生日过了倒数下一年");
  assert.equal(countdownViews([], "2026-12-28").find(v => v.id === "plan-start").label, "就是今天 🎉");
  const s = seed();
  assert.equal(applyAddCountdown(s, "", "2027-05-01", "").ok, false);
  assert.equal(applyAddCountdown(s, "投递截止", "bad", "").ok, false);
  const added = applyAddCountdown(s, "投递截止", "2027-05-01", "别错过");
  assert.equal(added.ok, true); assert.equal(added.countdowns[0].id, "custom-1");
  assert.equal(applyDeleteCountdown(s, "plan-start").ok, false, "内置不能删");
  assert.equal(applyDeleteCountdown(s, "custom-1").ok, true);
  const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");
  assert.match(app, /重要日期倒计时/); assert.match(app, /state\.isOwner && \(/);
});
console.log(`features4 cumulative: ${passed} passed`);

import { festivalForDate } from "../app/lib/festivals.ts";
test("7 节日彩蛋：固定/农历节日、Pengu 生日优先、平日无彩蛋", () => {
  assert.equal(festivalForDate("2027-01-01").name, "元旦");
  assert.equal(festivalForDate("2027-02-06").name, "春节");
  assert.equal(festivalForDate("2027-02-20").name, "元宵节");
  assert.equal(festivalForDate("2027-06-09").name, "端午节");
  assert.equal(festivalForDate("2027-09-15").name, "中秋节");
  assert.match(festivalForDate("2026-12-25").name, /Pengu 生日/);
  assert.equal(festivalForDate("2026-12-26"), null);
  assert.equal(festivalForDate("bad"), null);
  const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");
  const pet = readFileSync(new URL("../app/components/Pet.tsx", import.meta.url), "utf8");
  assert.match(app, /FestivalBanner/); assert.match(pet, /festival-bubble-/);
});
console.log(`features4 cumulative: ${passed} passed`);
