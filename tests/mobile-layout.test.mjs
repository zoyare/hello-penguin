import assert from "node:assert";
import fs from "node:fs";
const app = fs.readFileSync("app/components/App.tsx", "utf8");
const pet = fs.readFileSync("app/components/Pet.tsx", "utf8");
const css = fs.readFileSync("app/globals.css", "utf8");
// 数据备份/添加到主屏幕/海报标题：手机上下排，文字占满整行不被按钮挤成竖排
assert.ok(app.includes("card mt-3 flex flex-col gap-3 p-5 sm:flex-row"), "backup card stacks on mobile");
assert.ok(app.includes("card mt-5 flex flex-col gap-3 p-5 sm:flex-row"), "install card stacks on mobile");
assert.ok((app.match(/min-w-0 w-full flex-1 sm:w-auto/g) || []).length >= 3, "text blocks full width on mobile");
assert.ok(app.includes("flex flex-wrap gap-2"), "export buttons wrap");
assert.ok(!app.includes("card mt-3 flex flex-wrap items-center"), "old squeeze pattern gone");
// 气泡不溢出：宽度封顶 + 边缘内收
assert.ok(pet.includes("max-w-[min(220px,calc(100vw-16px))]"), "bubble width capped to viewport");
assert.ok(pet.includes("bubbleRef") && pet.includes("window.innerWidth - 8 - r.right"), "bubble clamped inside viewport");
// 全局防横向溢出
assert.ok(css.includes("overflow-x: clip"), "no horizontal scroll");
console.log("mobile-layout ok");
// 访问统计近7天柱状图恢复
assert.ok(app.includes("近 7 天访问柱状图"), "analytics bar chart present");
assert.ok(app.includes("maxDay"), "bars scaled by real max");
console.log("analytics-chart ok");
