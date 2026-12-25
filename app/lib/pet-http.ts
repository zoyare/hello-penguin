// 受控宠物 API 的 HTTP 处理层（标准 Response，便于隔离测试）。
import {
  clearPinFailures, configStatus, createOwnerCookieValue, isOwnerRequest,
  ownerCookieHeader, pinRateLimited, recordPinFailure, requestIp, sleep,
  verifyOwnerPin, verifySyncSecret,
} from "./pet-auth.ts";
import { PetApiError, executePetAction, readPetState, submitVisitorMessage } from "./pet-db.ts";
import { messageRateLimiter, validateMessage } from "./messages.ts";
import { deepseekChat, deepseekReplyForStore, type ChatContext, type HistoryItem } from "./deepseek.ts";

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
function errorResponse(e: unknown, fallback: string): Response {
  if (e instanceof PetApiError) {
    return json({ ok: false, code: e.code, message: e.message, missing: e.missing }, e.status);
  }
  return json({ ok: false, code: "internal", message: fallback }, 503);
}

export async function handlePetState(req: Request): Promise<Response> {
  try {
    const state = await readPetState(isOwnerRequest(req));
    return json({ ok: true, state }, 200, { "Cache-Control": "no-store" });
  } catch (e) {
    return errorResponse(e, "云端数据暂时读不到，请稍后再试。");
  }
}

export async function handlePetUnlock(req: Request): Promise<Response> {
  const config = configStatus();
  if (!config.authConfigured) {
    return json({
      ok: false, code: "config_missing",
      message: "主人模式还没配置好：请先在 Vercel 后台填写 PIN 和同步密钥。",
      missing: config.missing,
    }, 503);
  }
  const ip = requestIp(req);
  if (pinRateLimited(ip)) {
    await sleep(800);
    return json({ ok: false, code: "rate_limited", message: "尝试次数有点多，过一会儿再试。" }, 429);
  }
  let body: { pin?: unknown };
  try { body = await req.json(); } catch { body = {}; }
  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!verifyOwnerPin(pin)) {
    recordPinFailure(ip);
    await sleep(600);
    return json({ ok: false, code: "invalid_pin", message: "PIN 不对，再想想。" }, 401);
  }
  clearPinFailures(ip);
  return json(
    { ok: true, message: "解锁成功，这台设备 90 天内不用再输 PIN。" },
    200,
    { "Set-Cookie": ownerCookieHeader(createOwnerCookieValue()) },
  );
}

export async function handlePetAction(req: Request): Promise<Response> {
  let body: { action?: unknown; args?: unknown };
  try { body = await req.json(); } catch {
    return json({ ok: false, code: "bad_request", message: "请求格式不正确。" }, 400);
  }
  if (typeof body.action !== "string" || !body.action) {
    return json({ ok: false, code: "bad_request", message: "缺少操作名称。" }, 400);
  }
  const syncAuthorized = verifySyncSecret(req);
  // importStore 一次性迁移只认同步密钥，主人 Cookie 不够。
  const authorized = body.action === "importStore" ? syncAuthorized : isOwnerRequest(req);
  if (!authorized) {
    return json(
      { ok: false, code: "unauthorized", message: "访客只能看小企鹅，主人解锁后才能操作。" },
      401,
    );
  }
  try {
    const result = await executePetAction(body.action, body.args ?? {}, {
      deepseek: deepseekReplyForStore,
      syncAuthorized,
    });
    return json({ ok: true, result });
  } catch (e) {
    return errorResponse(e, "操作失败了，请稍后再试。");
  }
}

export async function handleChat(req: Request): Promise<Response> {
  if (!isOwnerRequest(req)) {
    return json(
      { ok: false, reason: "unauthorized", message: "访客聊天走本地问答，主人解锁后才能用 AI 聊天。" },
      401,
    );
  }
  if (!process.env.DEEPSEEK_API_KEY) return json({ ok: false, reason: "no_key" });
  let body: { text?: string; context?: ChatContext; history?: HistoryItem[] };
  try { body = await req.json(); } catch {
    return json({ ok: false, reason: "bad_request" }, 400);
  }
  const text = (body.text ?? "").trim().slice(0, 1000);
  if (!text) return json({ ok: false, reason: "empty" }, 400);
  const reply = await deepseekChat(text, body.context ?? {}, body.history ?? []);
  if (!reply) return json({ ok: false, reason: "upstream_or_timeout" });
  return json({ ok: true, reply });
}

export async function handleSubmitMessage(req: Request): Promise<Response> {
  const ip = requestIp(req);
  if (!messageRateLimiter.allow(ip)) {
    return json({ ok: false, code: "rate_limited", message: "留言太频繁啦，过一会儿再来，Pengu 先去吃条小鱼干 🐧" }, 429);
  }
  let body: { name?: unknown; text?: unknown; website?: unknown };
  try { body = await req.json(); } catch { body = {}; }
  // 蜜罐字段：机器人填了隐藏字段直接拒绝（不提示原因细节）
  if (typeof body.website === "string" && body.website.trim()) {
    return json({ ok: false, code: "rejected", message: "留言没通过检查，换个说法试试。" }, 400);
  }
  const v = validateMessage(body.name, body.text);
  if (v.ok === false) return json({ ok: false, code: "invalid_message", message: v.message }, 400);
  try {
    const { id } = await submitVisitorMessage(v.name, v.text);
    return json({ ok: true, id, message: "留言收到啦！等 zoyare 审核通过就会显示，Pengu 先替你保管 🐧" });
  } catch (e) {
    return errorResponse(e, "留言暂时存不上，请稍后再试。");
  }
}
