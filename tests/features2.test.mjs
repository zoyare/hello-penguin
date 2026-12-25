import assert from "node:assert";
import { readFileSync } from "node:fs";
import { buildRss, escapeXml } from "../app/lib/rss.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

ok("RSS：XML 转义、倒序、分类、guid", () => {
  const xml = buildRss([
    { id: 1, date: "2026-12-25", title: "诞生 <b>&", body: "a & b", tags: "Python, 复盘" },
    { id: 2, date: "2026-12-26", title: "第二天", body: "x", tags: "" },
  ]);
  assert.ok(xml.startsWith('<?xml version="1.0"'));
  assert.ok(xml.indexOf("第二天") < xml.indexOf("诞生"), "newest first");
  assert.ok(xml.includes("&lt;b&gt;&amp;") && xml.includes("a &amp; b"));
  assert.ok(xml.includes("<category>Python</category>"));
  assert.ok(xml.includes("hello-penguin-log-1"));
  assert.equal(escapeXml(`"'`), "&quot;&apos;");
  assert.ok(buildRss([]).includes("<channel>"), "empty logs still valid channel");
});

ok("RSS 路由：公开、只读日志、rss content-type", () => {
  const r = read("app/rss.xml/route.ts");
  assert.match(r, /readPetState\(false\)/);
  assert.match(r, /application\/rss\+xml/);
  assert.match(read("app/layout.js"), /application\/rss\+xml/);
});

ok("搜索增强：计数/清除/RSS 入口", () => {
  const app = read("app/components/App.tsx");
  assert.match(app, /type="search"/);
  assert.match(app, /清除搜索/);
  assert.match(app, /找到 \{filtered\.length\} 篇/);
  assert.match(app, /href="\/rss\.xml"/);
});

ok("数据导出：主人限定、附件、含日志卡点打卡", () => {
  const r = read("app/api/export/route.ts");
  assert.match(r, /isOwnerRequest\(req\)/);
  assert.match(r, /status: 401/);
  assert.match(r, /Content-Disposition.*attachment/);
  for (const k of ["logs", "mistakes", "checkins"]) assert.ok(r.includes(k), k);
  assert.match(read("app/components/App.tsx"), /href="\/api\/export"/);
});

ok("企鹅 404 页", () => {
  const p = read("app/not-found.tsx");
  assert.match(p, /404/);
  assert.match(p, /penguinMain/);
  assert.match(p, /href="\/"[^>]*>\s*回到首页/);
});

ok("无障碍：skip link/焦点/aria", () => {
  const app = read("app/components/App.tsx");
  assert.match(app, /skip-link/);
  assert.match(app, /id="main"/);
  assert.match(app, /role="img" aria-label=\{`12 周打卡热力图/);
  const css = read("app/globals.css");
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.skip-link:focus-visible/);
});

ok("留言待审核 Pengu 提醒主人", () => {
  const pet = read("app/components/Pet.tsx");
  assert.match(pet, /pendingMessages/);
  assert.match(pet, /isOwner\s*\n?\s*\? \(state\.messages/);
  assert.match(pet, /条留言待审核，去关于我页看看/);
  assert.match(pet, /lastPendingRef/, "same count not repeated");
});

console.log(`features2: ${n} passed`);
