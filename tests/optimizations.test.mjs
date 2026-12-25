// 六个优化隔离测试：SEO/PWA/性能/简历/i18n/访问统计
import assert from "node:assert";
import { readFileSync, existsSync } from "node:fs";
import { emptyAnalytics, normalizeAnalytics, recordView, ANALYTICS_PAGES } from "../app/lib/analytics.ts";
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log(`ok ${passed} - ${name}`); }

await test("统计：计数/页面分布/日期分布，不含 IP 字段", async () => {
  let a = emptyAnalytics();
  a = recordView(a, "home", "2026-12-25");
  a = recordView(a, "home", "2026-12-25");
  a = recordView(a, "about", "2026-12-26");
  assert.equal(a.total, 3); assert.equal(a.pages.home, 2); assert.equal(a.pages.about, 1);
  assert.equal(a.days["2026-12-25"], 2);
  assert.ok(!JSON.stringify(a).match(/\b\d+\.\d+\.\d+\.\d+\b/), "不存 IP");
  assert.deepEqual(normalizeAnalytics(null).total, 0);
  assert.equal(normalizeAnalytics({ total: -5, pages: { home: "x" }, days: { bad: 9 } }).total, 0);
  assert.ok(ANALYTICS_PAGES.includes("log"));
});
await test("SEO：metadata/OG/Twitter/robots/sitemap/og 图", async () => {
  const layout = readFileSync("app/layout.js", "utf8");
  for (const k of ["openGraph", "twitter", "metadataBase", "canonical", "og.png", "summary_large_image"]) assert.ok(layout.includes(k), k);
  assert.ok(existsSync("app/robots.ts") && existsSync("app/sitemap.ts") && existsSync("public/og.png"));
});
await test("PWA：manifest/icons/sw 不缓存 API", async () => {
  const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(m.display, "standalone"); assert.ok(m.icons.length >= 3);
  for (const i of m.icons) assert.ok(existsSync("public" + i.src), i.src);
  const sw = readFileSync("public/sw.js", "utf8");
  assert.ok(sw.includes('startsWith("/api/")'), "API 不缓存");
  assert.ok(readFileSync("app/components/App.tsx", "utf8").includes("serviceWorker.register"));
});
await test("简历 PDF：一页、按钮在关于我", async () => {
  const pdf = readFileSync("public/resume-zoyare.pdf");
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.equal((pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length, 1);
  assert.ok(readFileSync("app/components/App.tsx", "utf8").includes("/resume-zoyare.pdf"));
});
await test("i18n：词典覆盖导航/聊天，默认中文，聊天带 lang", async () => {
  const dict = readFileSync("app/components/i18n-dict.ts", "utf8");
  for (const k of ["首页", "项目", "学习日志", "关于我", "和 Pengu 聊天", "联系我"]) assert.ok(dict.includes(`"${k}"`), k);
  assert.ok(readFileSync("app/components/api.ts", "utf8").includes("lang: currentLang()"));
  assert.ok(readFileSync("app/lib/deepseek.ts", "utf8").includes('reply in English'));
});
await test("性能：压缩/缓存头/图片异步解码/字体预连接", async () => {
  const cfg = readFileSync("next.config.mjs", "utf8");
  assert.ok(cfg.includes("compress: true") && cfg.includes("max-age=604800"));
  assert.ok(readFileSync("app/components/App.tsx", "utf8").includes('decoding="async"'));
  assert.ok(readFileSync("app/layout.js", "utf8").includes("preconnect"));
});
console.log(`optimizations: ${passed} passed`);
