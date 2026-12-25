import assert from "node:assert";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");

// 桌面：导航居中胶囊，手机隐藏
assert.match(app, /mx-auto hidden items-center gap-1 rounded-full bg-\[var\(--surface2\)\] p-1 md:flex/);
// 手机：底部悬浮四等分导航，桌面隐藏
assert.match(app, /fixed inset-x-3 bottom-3 z-30 grid grid-cols-4[^"]*md:hidden/);
// 语言+联系独立分组，桌面有分隔线
assert.match(app, /md:border-l md:border-\[var\(--border\)\] md:pl-5/);
// 四个导航项齐全
for (const label of ["首页", "项目", "学习日志", "关于我"]) assert.ok(app.includes(label), label);
// 站名手机也显示（不再 min-[420px] 才出现）
assert.match(app, /block whitespace-nowrap font-display text-lg/);

console.log("nav tests passed: 5");
