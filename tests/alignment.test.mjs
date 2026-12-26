import assert from "node:assert";
import { readFileSync } from "node:fs";
import { normalizeEspnPlayers, findEspnTeamId } from "../app/lib/henan.ts";
import { HEART_GLOBAL_DAILY_CAP } from "../app/lib/pet-core.ts";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const app = read("app/components/App.tsx"), css = read("app/globals.css"), pet = read("app/components/Pet.tsx");
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
// 导航精修/深色星空/变量/动画
for (const cls of ["site-header","logo-badge","nav-capsule","nav-pill-active","nav-chip","lang-pill","thinking-bubble","thought-dot","festival-accessory","matchday-ball","heart-float-rot","pg-act-slurp","pg-act-wake","--amber-text: #8f5200","--green-text: #1c7046","--bg: #0e1a24"])
  ok(css.includes(cls), cls);
ok(app.includes('className="site-header') && app.includes("nav-pill-active"), "nav classes used");
ok(pet.includes("thinking-bubble") && pet.includes("reaction-emoji"), "pet thinking/reaction");
// 哈希路由/安装卡/RSS双按钮/搜索文案
ok(app.includes("pageFromHash") && app.includes("hashchange") && app.includes("#/projects"), "hash routing");
ok(app.includes("添加到主屏幕") && app.includes("beforeinstallprompt"), "install card");
ok(app.includes("复制 RSS 链接") && app.includes("RSS 订阅"), "rss dual");
ok(app.includes("搜索学习日志：标题 / 标签 / 内容…"), "search placeholder");
// 顺序：首页路线图后进度区；日志热力→海报→周报→课程→卡点；关于球员→徽章墙→技能→留言→统计
const idx = (s) => { const i = app.indexOf(s); assert.ok(i >= 0, s); return i; };
ok(idx("12 周路线图") < idx("进度与倒计时") && idx("进度与倒计时") < idx("我的学习方法"), "home order");
ok(idx("12 周打卡热力图") < idx("<WeeklyPoster") && idx("<WeeklyPoster") < idx("<WeeklyReport") && idx("<WeeklyReport") < idx("<CourseWall") && idx("<CourseWall") < idx("<Mistakes"), "log order");
ok(idx("<PlayerCards") < idx("成就徽章墙") && idx("成就徽章墙") < idx("技能树") && idx("可能会被问到的") < idx("<MessageBoard"), "about order");
ok(idx("正在孵化中") < idx("PROJECT_DETAILS.map"), "projects order");
// 自动生成/导出/爱心上限
ok(app.includes("autoTried") && app.includes("genMut.mutate()"), "diary auto");
ok(app.includes("if (state.isOwner) setOpen(true)"), "weekly auto open");
ok(read("app/api/export/route.ts").includes('format") === "md"'), "export md");
ok(app.includes("导出 Markdown") && app.includes("导出 JSON"), "export buttons");
assert.equal(HEART_GLOBAL_DAILY_CAP, 5000); n++;
// ESPN 解析
const teams = { sports: [{ leagues: [{ teams: [{ team: { id: "123", displayName: "Henan FC" } }, { team: { id: "9", displayName: "Beijing Guoan" } }] }] }] };
assert.equal(findEspnTeamId(teams), "123"); n++;
const roster = { athletes: [{ id: "7", displayName: "Gustavo", jersey: "9", position: { name: "Forward" }, citizenship: "Brazil",
  statistics: { splits: { categories: [{ stats: [
    { name: "appearances", value: 28 }, { name: "goals", value: 15 }, { name: "assists", value: 6 }] }] } } }] };
const ps = normalizeEspnPlayers(roster);
assert.equal(ps.length, 1); assert.equal(ps[0].goals, 15); assert.equal(ps[0].assists, 6); assert.equal(ps[0].appearances, 28); n += 4;
ok(app.includes("数据源 ESPN") && app.includes("出场 {player.appearances}"), "player stats ui");
console.log(`alignment tests passed: ${n}`);
