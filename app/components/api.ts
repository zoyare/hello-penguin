// Hello, Penguin 正式版前端数据层：只调用 Vercel 受控 API。
// 读状态公开；写操作需主人 Cookie（PIN 解锁后 90 天记住设备）。
// 浏览器不再直写 Supabase，也拿不到任何服务端密钥。
import { currentLang } from "./i18n";
import {
  FOODS, PLAYS, classifyChat, isInScopeQuestion, judgeQuiz, localReply, makeQuiz, optimisticCheckin, optimisticFeed, refusalReply, thinkingText,
  optimisticBuyOutfit, optimisticEquipOutfit, optimisticFocusComplete, optimisticPlay, optimisticRenamePet,
  optimisticSetReminder, optimisticSleepToggle,
  type ActionResult, type ChatRow, type FoodKey, type PlayKey, type State,
} from "../lib/pet-core";

export {
  FOODS, PLAYS, optimisticCheckin, optimisticFeed, optimisticFocusComplete,
  optimisticBuyOutfit, optimisticEquipOutfit, optimisticPlay, optimisticRenamePet, optimisticSetReminder, optimisticSleepToggle,
  thinkingText, judgeQuiz, makeQuiz,
};
export type { QuizQuestion, QuizRewardResult } from "../lib/pet-core";
export type { ActionResult, ChatRow, FoodKey, PlayKey, State };
export type { PetView, BadgeView, MistakeRow, MessageRow, OutfitItem, OutfitState } from "../lib/pet-core";
export { OUTFITS } from "../lib/pet-core";

export class PetApiClientError extends Error {
  status: number;
  code: string;
  missing?: string[];
  constructor(status: number, code: string, message: string, missing?: string[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.missing = missing;
  }
}

let lastState: State | null = null;

async function requestJson(path: string, init?: RequestInit): Promise<any> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    throw new PetApiClientError(
      res.status,
      data?.code ?? "request_failed",
      data?.message ?? "操作失败了，请稍后再试。",
      data?.missing,
    );
  }
  return data;
}

async function action<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const data = await requestJson("/api/pet/action", {
    method: "POST",
    body: JSON.stringify({ action: name, args }),
  });
  return data.result as T;
}

function inventoryTextFromState(state: State): string {
  const inv = state.pet.inventory;
  const parts = (Object.keys(FOODS) as FoodKey[])
    .filter((k) => inv[k] > 0)
    .map((k) => `${FOODS[k].name} ×${inv[k]}`);
  return parts.length ? parts.join(" · ") : "背包空空，完成今天任务打卡领食物";
}

export const api = {
  async getState(_args: Record<string, never>): Promise<State> {
    const data = await requestJson("/api/pet/state");
    lastState = data.state as State;
    return lastState;
  },
  async unlock(pin: string): Promise<{ ok: boolean; message: string }> {
    return requestJson("/api/pet/unlock", {
      method: "POST",
      body: JSON.stringify({ pin }),
    });
  },
  checkin: (_args: Record<string, never>) => action<ActionResult>("checkin"),
  feed: (args: { food: FoodKey }) => action<ActionResult>("feed", args),
  play: (args: { kind?: PlayKey }) => action<ActionResult>("play", { kind: args?.kind ?? "pat" }),
  sleepToggle: (args: { sleep: boolean }) => action<ActionResult>("sleepToggle", args),
  renamePet: (args: { name: string }) => action<ActionResult>("renamePet", args),
  buyOutfit: (args: { item: string }) => action<ActionResult>("buyOutfit", args),
  equipOutfit: (args: { slot: string; item: string }) => action<ActionResult>("equipOutfit", args),
  addCountdown: (args: { title: string; date: string; note?: string }) => action<{ ok: boolean; message: string }>("addCountdown", args),
  deleteCountdown: (args: { id: string }) => action<{ ok: boolean; message: string }>("deleteCountdown", args),
  generateDiary: () => action<{ ok: boolean; message: string }>("generateDiary", {}),
  editDiary: (args: { id: number; text: string }) => action<{ ok: boolean; message: string }>("editDiary", args),
  deleteDiary: (args: { id: number }) => action<{ ok: boolean; message: string }>("deleteDiary", args),
  saveCourse: (args: { id?: number; title: string; provider: string; progress: number; status: string; note: string }) =>
    action<{ ok: boolean; message: string }>("saveCourse", args),
  deleteCourse: (args: { id: number }) => action<{ ok: boolean; message: string }>("deleteCourse", args),
  toggleFavoritePlayer: (args: { id: string }) => action<{ ok: boolean; message: string; collected: boolean }>("toggleFavoritePlayer", args),
  setReminder: (args: { time: string }) => action<ActionResult>("setReminder", args),
  markReminded: (_args: Record<string, never>) => action<{ ok: boolean }>("markReminded"),
  focusComplete: (args: { minutes: number }) => action<ActionResult>("focusComplete", args),
  quizReward: (args: { attemptId: string; correct: boolean }) =>
    action<import("../lib/pet-core").QuizRewardResult>("quizReward", args),
  addLog: (args: { date: string; title: string; body: string; tags: string; checkText: string }) =>
    action<{ id: number; newBadges?: import("../lib/pet-core").BadgeView[] }>("addLog", args),
  updateLog: (args: { id: number; date: string; title: string; body: string; tags: string; checkText: string }) =>
    action<{ ok: boolean }>("updateLog", args),
  deleteLog: (args: { id: number }) => action<{ ok: boolean }>("deleteLog", args),
  addMistake: (args: { title: string; detail: string; solution: string; tags: string }) =>
    action<{ id: number }>("addMistake", args),
  updateMistake: (args: import("../lib/pet-core").MistakeRow) =>
    action<{ ok: boolean }>("updateMistake", args as unknown as Record<string, unknown>),
  deleteMistake: (args: { id: number }) => action<{ ok: boolean }>("deleteMistake", args),
  reviewMistake: (args: { id: number; resolved: boolean }) =>
    action<{ ok: boolean }>("reviewMistake", args),
  async submitMessage(args: { name: string; text: string; website?: string }): Promise<{ ok: boolean; message: string }> {
    return requestJson("/api/messages", { method: "POST", body: JSON.stringify(args) });
  },
  approveMessage: (args: { id: number }) => action<{ ok: boolean }>("approveMessage", args),
  deleteMessage: (args: { id: number }) => action<{ ok: boolean }>("deleteMessage", args),
  async chat(args: { text: string }): Promise<{
    reply: string; say: string; pet: State["pet"];
    directive: { type: "focus" | "openFood" | "none"; minutes: number };
    userMsg: ChatRow; petMsg: ChatRow; anim?: string; effect?: string[];
    newBadges?: import("../lib/pet-core").BadgeView[];
  }> {
    const text = args.text.trim();
    // 访客：本地问答，不调用 DeepSeek、不写云端；指令类提示解锁。
    if (lastState && !lastState.isOwner) {
      const cmd = classifyChat(text);
      const pet = lastState.pet;
      let henanText = "";
      if (/河南队|赛程|比分|下一场/.test(text)) {
        try {
          const d = await requestJson("/api/henan");
          const last = (d.data?.last ?? []).slice(0, 3)
            .map((m: any) => `· ${m.date} ${m.home} ${m.homeScore ?? "-"}:${m.awayScore ?? "-"} ${m.away}`).join("\n");
          const next = (d.data?.next ?? []).slice(0, 2)
            .map((m: any) => `· 下一场 ${m.date} ${m.timeLocal} ${m.home} vs ${m.away}`).join("\n");
          henanText = last || next ? `河南队动态 ⚽\n${[last, next].filter(Boolean).join("\n")}` : "";
        } catch { henanText = ""; }
      }
      // GitHub 动态：访客读公开接口的缓存数据本地回答。
      let githubText = "";
      if (/github|仓库|提交|项目动态|最近.*项目/i.test(text)) {
        try {
          const d = await requestJson("/api/github");
          const ev = (d.data?.events ?? []).slice(0, 5)
            .map((e: any) => `· ${String(e.createdAt).slice(0, 10)} 在 ${e.repo} ${e.summary}`).join("\n");
          githubText = ev ? `最近的 GitHub 动态 🐧\n${ev}\n项目页有完整的仓库卡片和动态时间线哦。` : "";
        } catch { githubText = ""; }
      }
      const reply = cmd.type === "free" && !isInScopeQuestion(text)
        ? refusalReply(text)
        : cmd.type === "free"
        ? `${localReply(text, {
            coins: pet.coins, hunger: pet.hunger, mood: pet.mood, energy: pet.energy,
            level: pet.level, angry: pet.angry, inventoryText: inventoryTextFromState(lastState),
          }, lastState.checkins, lastState.logs, lastState.badges ?? [], githubText, lastState.mistakes ?? [], henanText)}\n（访客模式是本地问答；主人解锁后可以 AI 聊天和执行打卡喂食）`
        : "这是 zoyare 的小企鹅，访客只能看它散步。主人点面板里的小锁解锁后，才能打卡、喂食和陪玩哦。";
      const now = Date.now();
      return {
        reply, say: cmd.type === "free" ? "" : "访客只能看哦，主人解锁后才能操作",
        pet, directive: { type: "none", minutes: 0 },
        userMsg: { id: now, role: "me", text },
        petMsg: { id: now + 1, role: "pet", text: reply },
      };
    }
    return action("chatCommand", { text, lang: currentLang() });
  },
};
