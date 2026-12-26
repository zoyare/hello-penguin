import assert from "node:assert";
import { readFileSync } from "node:fs";
import { weekStats } from "../app/lib/poster.ts";

const app = readFileSync(new URL("../app/components/App.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

// 海报汇总只算近7天真实数据
const st = weekStats({
  today: "2026-12-26",
  checkins: ["2026-12-20", "2026-12-25", "2026-12-26"],
  logs: [{ date: "2026-12-19", title: "旧" }, { date: "2026-12-25", title: "小企鹅的诞生" }],
  badges: [
    { name: "破壳第一天", unlocked: true, unlockedAt: "2026-12-25" },
    { name: "三天小火苗", unlocked: false, unlockedAt: "" },
  ],
  coins: 22, streak: 1, level: 2,
});
assert.equal(st.start, "2026-12-20");
assert.equal(st.checkinDays, 3);
assert.equal(st.logCount, 1);
assert.deepEqual(st.badgesThisWeek, ["破壳第一天"]);
assert.match(app, /每周学习海报/);
assert.match(app, /toDataURL\("image\/png"\)/);
// 海报预览：统计区横排网格在海报内，桌面/手机不竖排不溢出；下载图长标题按宽度截断
assert.match(app, /grid-cols-2 gap-3 md:grid-cols-3/);
assert.match(app, /min-w-0 overflow-hidden rounded-\[22px\]/);
assert.match(app, /whitespace-nowrap font-round/);
assert.match(app, /measureText\(t\)\.width > maxWidth/);
assert.match(app, /⬇ 下载海报/);

// 深色：跟随系统默认 + 手动覆盖 + 记住
assert.match(css, /:root\[data-theme="dark"\]/);
assert.match(css, /prefers-color-scheme: dark/);
assert.match(app, /hp-theme/);
assert.match(app, /企鹅夜空/);

// 项目详情：真实项目与链接
for (const id of ["hello-penguin", "dsh-chinese", "food-locator"]) assert.ok(app.includes(id), id);
assert.match(app, /https:\/\/github\.com\/zoyare\/hello-penguin/);
assert.match(app, /查看详情/);
assert.match(app, /返回项目列表/);

console.log("features3: 8 passed");
