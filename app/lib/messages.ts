// 访客留言板（功能 6/6）：提交待审核、主人 PIN 审核后显示。
// 防刷：IP 限流 + 长度限制 + 敏感词过滤 + 链接数量限制。
export interface MessageRow {
  id: number; name: string; text: string;
  status: "pending" | "approved"; createdAt: string;
}

export const MESSAGE_NAME_MAX = 20;
export const MESSAGE_TEXT_MAX = 300;
export const MESSAGE_RATE_LIMIT = 3; // 每 IP 每小时最多 3 条
export const MESSAGE_RATE_WINDOW_MS = 60 * 60 * 1000;

const SENSITIVE_RE = /代写|作弊|赌博|色情|毒品|刷单|兼职赚钱|加微信|加QQ|私聊领|免费领|点击链接|http[s]?:\/\/[^\s]*\.(xyz|top|click|vip)/i;

export function validateMessage(nameRaw: unknown, textRaw: unknown): { ok: true; name: string; text: string } | { ok: false; message: string } {
  const name = typeof nameRaw === "string" ? nameRaw.trim().slice(0, MESSAGE_NAME_MAX) : "";
  const text = typeof textRaw === "string" ? textRaw.trim() : "";
  if (!text) return { ok: false, message: "留言不能为空哦，写点什么再发送吧 🐧" };
  if (text.length > MESSAGE_TEXT_MAX) return { ok: false, message: `留言太长啦，最多 ${MESSAGE_TEXT_MAX} 字，精简一下吧。` };
  if (SENSITIVE_RE.test(text) || SENSITIVE_RE.test(name)) {
    return { ok: false, message: "这条留言好像含有不合适的内容，Pengu 帮你拦下来啦，换个说法试试。" };
  }
  const links = text.match(/https?:\/\//g)?.length ?? 0;
  if (links > 1) return { ok: false, message: "留言里链接太多啦，最多放一个哦。" };
  if (/(.)\1{19,}/.test(text)) return { ok: false, message: "不要刷屏哦，Pengu 的眼睛会花 🐧" };
  return { ok: true, name: name || "路过的小伙伴", text };
}

/** 简单内存限流（serverless 实例内有效，配合审核兜底）。 */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;
  constructor(limit = MESSAGE_RATE_LIMIT, windowMs = MESSAGE_RATE_WINDOW_MS) {
    this.limit = limit;
    this.windowMs = windowMs;
  }
  allow(key: string, now = Date.now()): boolean {
    const arr = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (arr.length >= this.limit) { this.hits.set(key, arr); return false; }
    arr.push(now);
    this.hits.set(key, arr);
    return true;
  }
  reset(): void { this.hits.clear(); }
}
export const messageRateLimiter = new RateLimiter();
