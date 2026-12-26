import assert from "node:assert";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8");
for (const f of ["app/layout.js", "app/sitemap.ts", "app/robots.ts", "app/lib/rss.ts"]) {
  assert.ok(read(f).includes("https://www.hellopengu.bond"), f + " 应使用 www 域名");
  assert.ok(!read(f).includes("hello-penguin.vercel.app"), f + " 不应残留旧域名");
}
const cfg = JSON.parse(read("vercel.json"));
const hosts = cfg.redirects.map((r) => r.has[0].value);
assert.ok(hosts.includes("hellopengu.bond") && hosts.includes("hello-penguin.vercel.app"), "两旧域名都应跳转");
assert.ok(cfg.redirects.every((r) => r.permanent && r.destination.startsWith("https://www.hellopengu.bond")), "永久跳转 www");
console.log("domain tests passed");
