// 设计词库推荐组合 8 项落地断言（与云端版同步）+ OG 新域名 + 性能
import { readFileSync } from "node:fs";
import assert from "node:assert";
const css = readFileSync("app/globals.css", "utf8");
const app = readFileSync("app/components/App.tsx", "utf8");
const fx = readFileSync("app/components/design-fx.tsx", "utf8");
const layout = readFileSync("app/layout.js", "utf8");
const badges = readFileSync("app/components/Badges.tsx", "utf8");

// 1 便当网格 2 黏土 3 弹簧过冲 4 交错显现 5 聚光灯 6 数字递增 7 渐变边框 8 磁性
assert.ok(css.includes(".fx-bento") && app.includes("fx-bento"), "便当网格");
assert.ok(css.includes(".fx-clay") && badges.includes("fx-clay"), "黏土拟态徽章");
assert.ok(css.includes("cubic-bezier(.34,1.56,.64,1)"), "弹簧过冲");
assert.ok(fx.includes("fx-reveal-in") && app.includes("<Reveal"), "交错滚动显现");
assert.ok(css.includes(".fx-spotlight") && css.includes("(hover:hover) and (pointer:fine)"), "桌面聚光灯手机降级");
assert.ok(fx.includes("CountUp") && app.includes("<CountUp"), "数字递增");
assert.ok(css.includes(".fx-gradient") && (app.match(/fx-gradient/g) || []).length >= 3, "渐变边框重点卡>=3");
assert.ok(fx.includes("Magnetic") && fx.includes("Math.min(6"), "磁性按钮封顶6px");
assert.ok(fx.includes("prefers-reduced-motion"), "减少动态降级");
// 手机顶部导航不变（无底部导航）
assert.ok(!/bottom-nav|fixed bottom/.test(app), "无底部导航");
// OG 新域名 + 性能：字体 link 非 CSS @import、hero fetchPriority
assert.ok(layout.includes("https://www.hellopengu.bond") && layout.includes("/og.png"), "OG新域名");
assert.ok(!css.includes("@import url('https://fonts"), "字体不走CSS @import");
assert.ok(layout.includes('rel="stylesheet" href="https://fonts.googleapis.com'), "字体link加载");
assert.ok(app.includes('fetchPriority="high"'), "hero图优先加载");
const og = readFileSync("public/og.png");
assert.ok(og.length < 90000, `og.png 已压缩 ${og.length}`);
console.log("design-fx tests passed");
