// public 二进制资产以 base64 文本存仓库（推送通道只支持 UTF-8），构建前解码。
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
mkdirSync("public", { recursive: true });
for (const n of ["icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png","og.png","resume-zoyare.pdf"]) {
  writeFileSync(`public/${n}`, Buffer.from(readFileSync(`assets-src/${n}.b64`, "utf8").trim(), "base64"));
}
console.log("assets decoded");
