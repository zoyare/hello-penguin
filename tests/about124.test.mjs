import assert from "node:assert";
import fs from "node:fs";
const app = fs.readFileSync("app/components/App.tsx", "utf8");
const dict = fs.readFileSync("app/components/i18n-dict.ts", "utf8");
// 124 added
for (const t of ["正在学什么", "技能进度", "公众号 · 探索AI新视界", "AboutNow", "AboutSkills"]) assert.ok(app.includes(t), t);
// dedup: old skill tree gone, single contact card, no timeline/motto
assert.ok(!app.includes('title="技能树"'), "skill tree merged");
assert.equal((app.match(/<ContactButtons \/>/g) || []).length, 2, "contact buttons: sheet + about only");
assert.ok(!app.includes("个人时间线") && !app.includes("座右铭"), "3/5 not added");
// i18n
for (const t of ["What I'm learning now", "Skill progress", "WeChat official account"]) assert.ok(dict.includes(t), t);
console.log("about124 ok");
