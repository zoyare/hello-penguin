// 中英文切换：默认中文；英文时用词典翻译界面文案（用户日志正文保持原文）。
// 语言存 localStorage，Pengu 聊天通过 currentLang() 跟随。
import { DICT } from "./i18n-dict";

export type Lang = "zh" | "en";
const KEY = "pengu-lang";
let lang: Lang = "zh";
let observer: MutationObserver | null = null;
const originals = new WeakMap<Text, string>();
const entries = Object.entries(DICT).sort((a, b) => b[0].length - a[0].length);

export function currentLang(): Lang { return lang; }
export function savedLang(): Lang {
  try { return localStorage.getItem(KEY) === "en" ? "en" : "zh"; } catch { return "zh"; }
}
function translateText(s: string): string {
  let out = s;
  for (const [zh, en] of entries) {
    if (out.includes(zh)) out = out.split(zh).join(en);
  }
  return out;
}
function walk(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const n of nodes) {
    if (!originals.has(n)) originals.set(n, n.nodeValue ?? "");
    const orig = originals.get(n) ?? "";
    const next = lang === "en" ? translateText(orig) : orig;
    if (n.nodeValue !== next) n.nodeValue = next;
  }
  if (root instanceof Element) {
    root.querySelectorAll("[placeholder],[aria-label],[title]").forEach((el) => {
      for (const attr of ["placeholder", "aria-label", "title"]) {
        const v = el.getAttribute(attr);
        if (!v) continue;
        const store = `data-zh-${attr}`;
        if (!el.hasAttribute(store)) el.setAttribute(store, v);
        const orig = el.getAttribute(store) ?? v;
        el.setAttribute(attr, lang === "en" ? translateText(orig) : orig);
      }
    });
  }
}
export function applyLang(next: Lang) {
  lang = next;
  try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  document.documentElement.lang = next === "en" ? "en" : "zh-CN";
  document.title = next === "en" ? "Hello, Penguin · zoyare" : "Hello, Penguin · zoyare";
  walk(document.body);
  if (!observer) {
    observer = new MutationObserver((muts) => {
      if (lang !== "en") return;
      for (const m of muts) {
        m.addedNodes.forEach((n) => { if (n.nodeType === 1 || n.nodeType === 3) walk(n); });
        if (m.type === "characterData" && m.target.nodeType === 3) {
          const n = m.target as Text;
          // React 更新了文本：以新中文为原文再翻译
          if (/[\u4e00-\u9fff]/.test(n.nodeValue ?? "")) {
            originals.set(n, n.nodeValue ?? "");
            n.nodeValue = translateText(n.nodeValue ?? "");
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}
