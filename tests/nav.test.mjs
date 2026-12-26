import assert from "node:assert";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");

// 导航全部在顶部：手机第二行四等分胶囊，桌面居中单行
assert.match(app, /nav-capsule order-3 grid w-full grid-cols-4 items-center gap-1 rounded-full p-1 md:order-none md:mx-auto md:flex md:w-auto/);
// 无手机底部悬浮栏
assert.ok(!app.includes("手机底部悬浮导航"), "bottom nav removed");
assert.ok(!/fixed inset-x-3 bottom-3 z-30 grid grid-cols-4/.test(app), "no fixed bottom nav");
// 头部可换行成两行，桌面单行
assert.match(app, /flex-wrap items-center gap-x-2 gap-y-1.5[^"]*md:flex-nowrap/);
// 语言+联系独立分组，桌面有分隔线
assert.match(app, /md:border-l md:border-\[var\(--border\)\] md:pl-5/);
// 四个导航项齐全
for (const label of ["首页", "项目", "学习日志", "关于我"]) assert.ok(app.includes(label), label);
// 站名手机也显示
assert.match(app, /block whitespace-nowrap font-display text-base/);
// 底部栏取消后主区域不再预留大底部间距
assert.ok(!app.includes("pb-28"), "no pb-28 reserve");

// 美化：毛玻璃、胶囊选中阴影、hover 动效、logo 圆底
assert.match(app, /backdrop-blur-xl backdrop-saturate-150/);
assert.match(app, /nav-pill-active/);
assert.match(app, /hover:bg-\[var\(--surface\)\] hover:text-\[var\(--text\)\]/);
assert.match(app, /logo-badge h-9 w-9 shrink-0 md:h-11 md:w-11/);
console.log("nav tests passed: 11");
