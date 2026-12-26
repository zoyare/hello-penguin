"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  api, judgeQuiz, makeQuiz, optimisticBuyOutfit, optimisticCheckin, optimisticEquipOutfit, optimisticFeed, optimisticFocusComplete, optimisticPlay,
  optimisticSetReminder, optimisticSleepToggle, thinkingText, OUTFITS,
  PetApiClientError, type PlayKey, type QuizQuestion, type State,
} from "./api";

const FIELDS: any = { chat: { text: {} } };
import { FOODS_UI, PLAYS_UI } from "./content";
import { BadgeWall } from "./Badges";
import { penguinMain, penguinSmall } from "./penguin-assets";
import { matchdayReminder } from "../lib/henan";
import { festivalForDate } from "../lib/festivals";


const ROAM_LINES = [
  "整个页面都是我的冰场～", "想去哪就去哪，不走直线", "今天也要空白重写哦",
  "12 月 28 日开工，我先热身", "河南队，加油！", "卡住 20 分钟，只求一个提示",
  "RAG 在第 7 周等我们", "教程当字典，不当电视剧", "点我干嘛，痒痒的",
  "周日空白重建，雷打不动", "拖我也可以，轻点放下哦", "点我可以喂食、陪玩、聊天哦",
];
const ANGRY_LINES = [
  "哼！学习任务没完成，我生气了", "不打卡就不理你，哼", "我的金币和食物呢？任务呢？",
  "气呼呼…快去学习打卡哄我", "再不打卡，我就一直跺脚",
];

/** 小企鹅内置时钟：Asia/Shanghai 实时日期时间（含星期），每秒更新。 */
function PenguinClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!now) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const y = Number(get("year")), m = Number(get("month")), d = Number(get("day"));
  const weekday = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][
    new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  ];
  const time = `${String(Number(get("hour")) % 24).padStart(2, "0")}:${get("minute")}:${get("second")}`;
  return (
    <div className="mb-2 flex justify-end">
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ice-soft)] px-2.5 py-1 text-[11px] font-bold leading-none text-[var(--dim)]"
        role="timer" aria-label={`现在是北京时间 ${y}年${m}月${d}日 ${weekday} ${time}`}>
        <span aria-hidden>🕐</span>
        <span>{m}月{d}日 {weekday.replace("星期", "周")}</span>
        <b className="font-round text-[12px] text-[var(--text)]">{time}</b>
      </span>
    </div>
  );
}

interface FloatItem { id: number; text: string; dx: number }
interface BurstItem { id: number; dx: number; dy: number; rot: number; color: string }

/** 河南队红色球衣（自绘 SVG，避免衬衫表情在部分平台渲染成绿色） */
export function HenanJerseyIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="河南队红色球衣" className="inline-block align-[-4px]">
      <path d="M22 8 L8 16 L14 30 L20 26 L20 56 L44 56 L44 26 L50 30 L56 16 L42 8 Q32 16 22 8 Z"
        fill="#d92323" stroke="#8f1414" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M22 8 Q32 16 42 8 Q32 20 22 8 Z" fill="#ffffff" />
      <rect x="20" y="48" width="24" height="4" fill="#ffffff" opacity="0.9" />
      <text x="32" y="42" textAnchor="middle" fontSize="15" fontWeight="900" fill="#ffffff" fontFamily="sans-serif">豫</text>
    </svg>
  );
}

export function OutfitOverlay({ outfit, size = 92 }: { outfit?: State["pet"]["outfit"]; size?: number }) {
  const equipped = outfit?.equipped ?? {};
  // 逐件贴合：按企鹅头身比例调位置/大小/角度，阴影贴身不飘，层级 body<neck<face<head
  const fit: Record<string, { left: string; top: string; scale: number; rotate: number; z: number }> = {
    "red-scarf":    { left: "50%", top: "44%", scale: 0.46, rotate: -4, z: 5 },
    "bow":          { left: "63%", top: "-1%", scale: 0.33, rotate: 12, z: 7 },
    "cap":          { left: "50%", top: "-7%", scale: 0.5, rotate: -5, z: 7 },
    "wool-hat":     { left: "50%", top: "-6%", scale: 0.47, rotate: -3, z: 7 },
    "glasses":      { left: "50%", top: "25%", scale: 0.43, rotate: -2, z: 6 },
    "sunglasses":   { left: "50%", top: "24%", scale: 0.45, rotate: -2, z: 6 },
    "henan-jersey": { left: "50%", top: "49%", scale: 0.54, rotate: 0, z: 4 },
    "grad-cap":     { left: "52%", top: "-9%", scale: 0.52, rotate: -8, z: 7 },
    "crown":        { left: "50%", top: "-11%", scale: 0.42, rotate: -6, z: 7 },
  };
  return (<>
    {OUTFITS.filter((item) => equipped[item.slot] === item.id).map((item) => {
      const f = fit[item.id] ?? { left: "50%", top: "20%", scale: 0.42, rotate: 0, z: 5 };
      return (
        <span key={item.id} aria-hidden data-outfit={item.id}
          className="pointer-events-none absolute leading-none"
          style={{
            left: f.left, top: f.top, zIndex: f.z,
            transform: `translateX(-50%) rotate(${f.rotate}deg)`,
            transformOrigin: "50% 85%",
            fontSize: size * f.scale,
            filter: "drop-shadow(0 3px 3px rgba(34,49,64,.28)) saturate(1.05)",
          }}>
          {item.id === "henan-jersey" ? <HenanJerseyIcon size={size * f.scale} /> : item.emoji}
        </span>
      );
    })}
  </>);
}

export function Pet({ state }: { state: State }) {
  const pet = state.pet;
  const queryClient = useQueryClient();

  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState<"pet" | "chat">("pet");
  const [foodOpen, setFoodOpen] = useState(false);
  const [playOpen, setPlayOpen] = useState(false);
  const [outfitOpen, setOutfitOpen] = useState(false);
  const [actionAnim, setActionAnim] = useState("");
  const [effectTags, setEffectTags] = useState<string[]>([]);
  const animTimer = useRef<number>(0);
  const triggerAnim = useCallback((anim?: string, effect?: string[]) => {
    if (effect?.length) setEffectTags(effect);
    if (!anim) return;
    setActionAnim("");
    window.requestAnimationFrame(() => setActionAnim(anim));
    window.clearTimeout(animTimer.current);
    animTimer.current = window.setTimeout(() => { setActionAnim(""); setEffectTags([]); }, 1600);
  }, []);
  const [bubble, setBubble] = useState("");
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const [notice, setNotice] = useState("");
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const isOwner = state.isOwner;
  const writeConfigured = state.config?.writeConfigured ?? false;
  const openUnlock = useCallback(() => {
    setPanelOpen(true);
    setTab("pet");
    setPinOpen(true);
    setPinError("");
  }, []);
  useEffect(() => {
    const onUnlock = () => openUnlock();
    window.addEventListener("pet-unlock-request", onUnlock);
    return () => window.removeEventListener("pet-unlock-request", onUnlock);
  }, [openUnlock]);
  const guardOwner = useCallback((): boolean => {
    if (isOwner) return true;
    openUnlock();
    setNotice(writeConfigured
      ? "访客只能看小企鹅，主人输入 PIN 解锁后就能操作，90 天内不用再输。"
      : "主人模式还没配置好：请先在 Vercel 后台填写服务端密钥和 PIN，当前只能看小企鹅。");
    return false;
  }, [isOwner, openUnlock, writeConfigured]);
  const mutationError = useCallback((fallback: string) => (e: unknown) => {
    if (e instanceof PetApiClientError) {
      setNotice(e.message);
      if (e.status === 401 || e.status === 503) openUnlock();
    } else setNotice(fallback);
  }, [openUnlock]);
  const submitPin = async () => {
    if (!pin.trim() || unlocking) return;
    setUnlocking(true);
    setPinError("");
    try {
      await api.unlock(pin.trim());
      setPin("");
      setPinOpen(false);
      setNotice("解锁成功！这台设备 90 天内不用再输 PIN。");
      say("主人回来啦，可以喂我打卡了", 3200);
      await queryClient.invalidateQueries({ queryKey: ["state"] });
    } catch (e) {
      setPinError(e instanceof PetApiClientError ? e.message : "解锁失败了，再试一次。");
    } finally { setUnlocking(false); }
  };
  const bubbleTimer = useRef<number>(0);

  const say = useCallback((text: string, ms = 3400) => {
    setBubble(text);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(""), ms);
  }, []);
  const bubbleRef = useRef<HTMLDivElement>(null);
  // 气泡靠屏幕边缘时自动内收，绝不溢出左右/顶部
  useEffect(() => {
    const el = bubbleRef.current;
    if (!bubble || !el) return;
    el.style.transform = "translateX(-50%)";
    const r = el.getBoundingClientRect();
    let shift = 0;
    if (r.right > window.innerWidth - 8) shift = window.innerWidth - 8 - r.right;
    if (r.left + shift < 8) shift = 8 - r.left;
    el.style.transform = `translateX(calc(-50% + ${Math.round(shift)}px))`;
    if (r.top < 8) { el.style.bottom = "auto"; el.style.top = "calc(100% + 4px)"; }
    else { el.style.top = "auto"; el.style.bottom = "calc(100% + 4px)"; }
  }, [bubble]);

  // 节日彩蛋：节日当天 Pengu 冒泡祝福一次
  useEffect(() => {
    try {
      const festival = festivalForDate(pet.today);
      if (!festival) return;
      const key = `festival-bubble-${pet.today}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
      const t = window.setTimeout(() => say(festival.line, 6000), 1200);
      return () => window.clearTimeout(t);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet.today]);

  // 河南队比赛日：Pengu 每天最多冒泡提醒一次（无赛程不编造）
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const key = `henan-bubble-${pet.today}`;
        if (localStorage.getItem(key)) return;
        const res = await fetch("/api/henan");
        const data = await res.json();
        if (cancelled || !data?.ok) return;
        const reminder = matchdayReminder(data.data.next ?? [], pet.today);
        if (reminder.level !== "none") {
          localStorage.setItem(key, "1");
          say(reminder.text, 6000);
        }
      } catch { /* 赛程拉不到就不提醒 */ }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet.today]);

  // 留言待审核：Pengu 提醒主人（访客看不到待审核，也不会被提醒）
  const pendingMessages = isOwner
    ? (state.messages ?? []).filter((m) => m.status === "pending").length
    : 0;
  const lastPendingRef = useRef(-1);
  useEffect(() => {
    if (pendingMessages > 0 && pendingMessages !== lastPendingRef.current) {
      say(`主人，有 ${pendingMessages} 条留言待审核，去关于我页看看～`, 5200);
    }
    lastPendingRef.current = pendingMessages;
  }, [pendingMessages, say]);

  const addFloat = useCallback((text: string, dx = 0) => {
    const id = Date.now() + Math.random();
    setFloats((f) => [...f, { id, text, dx }]);
    window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1350);
  }, []);
  const hearts = useCallback(() => {
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => addFloat("♥", Math.round(Math.random() * 56 - 28)), i * 160);
    }
  }, [addFloat]);
  const celebrate = useCallback((big = false) => {
    const colors = ["var(--red)", "var(--amber)", "var(--navy)", "#f6b3c0", "var(--green)"];
    const count = big ? 14 : 8;
    const items: BurstItem[] = Array.from({ length: count }, (_, i) => {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = (big ? 66 : 48) + Math.random() * 44;
      return {
        id: Date.now() + i + Math.random(),
        dx: Math.round(Math.cos(ang) * dist),
        dy: Math.round(Math.sin(ang) * dist - 24),
        rot: Math.round(Math.random() * 160 - 80),
        color: colors[i % colors.length] ?? "#f6b3c0",
      };
    });
    setBursts((b) => [...b, ...items]);
    window.setTimeout(() => setBursts((b) => b.filter((x) => !items.includes(x))), 850);
    hearts();
  }, [hearts]);

  /* ---------- roaming / dragging ---------- */
  const roamRef = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 22, y: 0 });
  const target = useRef<{ x: number; y: number } | null>(null);
  const mode = useRef<"idle" | "walk" | "drag" | "parked" | "sit">("idle");
  const idleUntil = useRef(0);
  const dragInfo = useRef<{ dx: number; dy: number; moved: boolean; lastX: number; lastY: number; vx: number; vy: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const [walking, setWalking] = useState(false);
  const [facingLeft, setFacingLeft] = useState(false);
  const walkingRef = useRef(false);
  const facingRef = useRef(false);
  // 只在状态真正变化时 setState，避免散步动画每帧重渲染整个面板（聊天卡顿元凶之一）
  const setWalkingOnce = useCallback((v: boolean) => {
    if (walkingRef.current !== v) { walkingRef.current = v; setWalking(v); }
  }, []);
  const setFacingOnce = useCallback((v: boolean) => {
    if (facingRef.current !== v) { facingRef.current = v; setFacingLeft(v); }
  }, []);
  const reduced = useRef(false);
  const petRef = useRef(pet);
  petRef.current = pet;
  const panelOpenRef = useRef(panelOpen);
  panelOpenRef.current = panelOpen;

  const SIZE = 92;
  const bounds = useCallback(() => ({
    maxX: Math.max(8, window.innerWidth - SIZE - 8),
    maxY: Math.max(70, window.innerHeight - SIZE - (window.innerWidth <= 860 ? 96 : 16)),
  }), []);

  const place = useCallback(() => {
    const el = roamRef.current;
    if (el) el.style.transform = `translate(${pos.current.x}px, ${pos.current.y}px)`;
  }, []);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const b = bounds();
    pos.current = { x: 22, y: b.maxY };
    place();
    let raf = 0;
    let last = performance.now();
    let lastFoot = { ...pos.current };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = petRef.current;
      if (mode.current === "drag" || reduced.current) return;
      if (p.sleeping || panelOpenRef.current) { setWalkingOnce(false); return; }
      if (mode.current === "parked") { setWalkingOnce(false); return; }
      if (!target.current) {
        if (now < idleUntil.current) { setWalkingOnce(false); return; }
        const bb = bounds();
        // pick a far-ish random spot anywhere in the viewport
        let best = { x: Math.random() * bb.maxX, y: 70 + Math.random() * (bb.maxY - 70) };
        let bestScore = -1;
        for (let i = 0; i < 9; i++) {
          const c = { x: Math.random() * bb.maxX, y: 70 + Math.random() * (bb.maxY - 70) };
          const d = Math.hypot(c.x - pos.current.x, c.y - pos.current.y);
          const score = Math.min(d, 560) + Math.random() * 180;
          if (score > bestScore) { bestScore = score; best = c; }
        }
        target.current = best;
        mode.current = "walk";
      }
      const t = target.current;
      const dx = t.x - pos.current.x;
      const dy = t.y - pos.current.y;
      const dist = Math.hypot(dx, dy);
      const speed = p.angry ? 55 : 76;
      if (dist < 6) {
        target.current = null;
        mode.current = "idle";
        idleUntil.current = now + 2200 + Math.random() * 4200;
        setWalkingOnce(false);
        if (Math.random() < 0.45) {
          const lines = p.angry ? ANGRY_LINES : ROAM_LINES;
          say(lines[Math.floor(Math.random() * lines.length)] ?? "", 3000);
        }
        return;
      }
      // waddle: perpendicular sway while walking
      const sway = Math.sin(now / 160) * 14 * dt;
      const nx = dx / dist, ny = dy / dist;
      pos.current.x += (nx * speed - ny * sway * 4) * dt;
      pos.current.y += (ny * speed + nx * sway * 4) * dt;
      const bb = bounds();
      pos.current.x = Math.max(4, Math.min(bb.maxX, pos.current.x));
      pos.current.y = Math.max(60, Math.min(bb.maxY, pos.current.y));
      setFacingOnce(dx < -4);
      setWalkingOnce(true);
      place();
      // footprints
      if (Math.hypot(pos.current.x - lastFoot.x, pos.current.y - lastFoot.y) > 34) {
        lastFoot = { ...pos.current };
        const foot = document.createElement("div");
        foot.className = "pet-foot";
        foot.style.left = `${pos.current.x + SIZE / 2 - 4 + (Math.random() * 10 - 5)}px`;
        foot.style.top = `${pos.current.y + SIZE - 8}px`;
        document.body.appendChild(foot);
        window.setTimeout(() => foot.remove(), 2450);
      }
    };
    raf = requestAnimationFrame(tick);
    const onResize = () => {
      const bb = bounds();
      pos.current.x = Math.min(pos.current.x, bb.maxX);
      pos.current.y = Math.min(pos.current.y, bb.maxY);
      place();
    };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, [bounds, place, say, setWalkingOnce, setFacingOnce]);

  const onPointerDown = (e: React.PointerEvent) => {
    const el = roamRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    dragInfo.current = {
      dx: e.clientX - pos.current.x, dy: e.clientY - pos.current.y,
      moved: false, lastX: e.clientX, lastY: e.clientY, vx: 0, vy: 0,
    };
    mode.current = "drag";
    target.current = null;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragInfo.current;
    if (!d || mode.current !== "drag") return;
    if (Math.hypot(e.clientX - d.lastX, e.clientY - d.lastY) > 3) d.moved = true;
    d.vx = e.clientX - d.lastX; d.vy = e.clientY - d.lastY;
    d.lastX = e.clientX; d.lastY = e.clientY;
    const bb = bounds();
    pos.current.x = Math.max(4, Math.min(bb.maxX, e.clientX - d.dx));
    pos.current.y = Math.max(60, Math.min(bb.maxY, e.clientY - d.dy));
    place();
  };
  const onPointerUp = () => {
    const d = dragInfo.current;
    dragInfo.current = null;
    if (d?.moved) {
      suppressClickUntil.current = Date.now() + 250;
      // fling: slide a bit in the throw direction, then stay
      const bb = bounds();
      pos.current.x = Math.max(4, Math.min(bb.maxX, pos.current.x + d.vx * 6));
      pos.current.y = Math.max(60, Math.min(bb.maxY, pos.current.y + d.vy * 6));
      const el = roamRef.current;
      if (el) {
        el.style.transition = "transform .45s cubic-bezier(.2,.8,.3,1)";
        place();
        window.setTimeout(() => { el.style.transition = ""; }, 480);
      }
      mode.current = "idle";
      idleUntil.current = performance.now() + 6000;
      say("哇——滑冰一样！我就待在这儿啦", 2600);
    } else {
      mode.current = "idle";
    }
  };
  const onPetClick = () => {
    if (Date.now() < suppressClickUntil.current) return;
    if (pet.sleeping && !panelOpen) {
      say("Zzz…我还在睡觉，点面板里的「叫醒」喊我", 3000);
    }
    setPanelOpen((o) => !o);
  };
  const onDoubleClick = () => {
    const bb = bounds();
    if (mode.current === "parked") {
      mode.current = "idle";
      idleUntil.current = 0;
      say("休息好啦，继续散步！", 2600);
    } else {
      pos.current = { x: bb.maxX, y: bb.maxY };
      const el = roamRef.current;
      if (el) {
        el.style.transition = "transform .6s cubic-bezier(.2,.8,.3,1)";
        place();
        window.setTimeout(() => { el.style.transition = ""; }, 640);
      }
      mode.current = "parked";
      target.current = null;
      say("我回右下角休息，双击我继续散步", 3200);
    }
  };

  /* ---------- actions ---------- */
  const celebratedBadges = useRef<Set<string>>(new Set());
  const celebrateBadges = useCallback((newBadges?: { id: string; name: string; emoji: string }[]) => {
    const fresh = (newBadges ?? []).filter((b) => !celebratedBadges.current.has(b.id));
    if (!fresh.length) return;
    fresh.forEach((b) => celebratedBadges.current.add(b.id));
    const names = fresh.map((b) => `${b.emoji}「${b.name}」`).join("、");
    window.setTimeout(() => {
      say(`🏅 解锁新徽章 ${names}！去徽章墙看看`, 5200);
      celebrate(true); hearts(); addFloat("🏅", 0);
    }, 650);
  }, [say, celebrate, hearts, addFloat]);
  const handleResult = useCallback((r: { ok: boolean; message: string; say: string; leveled: boolean; pet: State["pet"]; effect?: string[]; anim?: string; newBadges?: { id: string; name: string; emoji: string; unlockedAt?: string }[] }, kind: string, alreadyAnimated = false) => {
    setNotice(r.message);
    if (r.say) say(r.say, kind === "checkin" ? 4600 : 3000);
    if (!alreadyAnimated) triggerAnim(r.anim, r.effect);
    if (r.ok && kind === "checkin" && !alreadyAnimated) { celebrate(true); addFloat("🪙", -30); }
    if (r.ok && kind === "feed" && !alreadyAnimated) { addFloat("♥", 0); window.setTimeout(hearts, 350); }
    if (r.ok && kind === "play" && !alreadyAnimated) hearts();
    if (r.leveled) window.setTimeout(() => { say("升级啦！我变得更厉害了", 3400); hearts(); }, 900);
    celebrateBadges(r.newBadges);
    // 直接把结果写进缓存，不再整份数据重拉，避免面板闪一下/卡顿
    queryClient.setQueryData<State>(["state"], (old) => old ? {
      ...old,
      pet: { ...r.pet, quizRewardedToday: Math.max(old.pet.quizRewardedToday, r.pet.quizRewardedToday) },
      checkins: kind === "checkin" && r.ok && !old.checkins.includes(r.pet.today)
        ? [...old.checkins, r.pet.today].sort() : old.checkins,
      badges: r.newBadges?.length
        ? (old.badges ?? []).map((b) => {
            const hit = r.newBadges!.find((n) => n.id === b.id);
            return hit ? { ...b, unlocked: true, progress: b.goal, unlockedAt: hit.unlockedAt ?? b.unlockedAt } : b;
          })
        : old.badges,
    } : old);
  }, [say, celebrate, addFloat, hearts, queryClient, triggerAnim, celebrateBadges]);

  // 乐观更新：点击瞬间动画+数值先行（同一套核心规则预测），
  // 服务端结果覆盖校准；服务端拒绝或网络失败回滚到点击前快照。
  // pending 期间按钮禁用，连点不会重复扣费（服务端 CAS 再兜底）。
  // 所有写操作（打卡/喂食/陪玩/睡觉/提醒/专注）统一走这里，
  // 不留零反馈等待；预测被拒也立刻给气泡+提示。
  const optimistic = useCallback(async (
    predict: (s: State) => { ok: boolean; message: string; say: string; leveled: boolean; pet: State["pet"]; effect?: string[]; anim?: string; newBadges?: { id: string; name: string; emoji: string }[] },
    kind: string,
  ) => {
    await queryClient.cancelQueries({ queryKey: ["state"] });
    const snapshot = queryClient.getQueryData<State>(["state"]);
    if (snapshot) {
      const r = predict(snapshot);
      setNotice(r.message);
      if (r.say) say(r.say, kind === "checkin" ? 4600 : 3000);
      if (r.ok) {
        queryClient.setQueryData<State>(["state"], {
          ...snapshot, pet: r.pet,
          checkins: kind === "checkin" && !snapshot.checkins.includes(r.pet.today)
            ? [...snapshot.checkins, r.pet.today].sort() : snapshot.checkins,
        });
        triggerAnim(r.anim, r.effect);
        if (kind === "feed") { addFloat("♥", 0); window.setTimeout(hearts, 350); }
        else if (kind === "play" || kind === "focus") hearts();
        else if (kind === "checkin") { celebrate(true); addFloat("🪙", -30); }
        else if (kind === "sleep") addFloat(r.pet.sleeping ? "💤" : "☀️", 0);
        if (r.leveled) window.setTimeout(() => { say("升级啦！我变得更厉害了", 3400); hearts(); }, 900);
        celebrateBadges(r.newBadges);
      }
    }
    return { snapshot };
  }, [queryClient, say, triggerAnim, addFloat, hearts, celebrate, celebrateBadges]);
  const rollback = useCallback((ctx: { snapshot?: State } | undefined) => {
    if (ctx?.snapshot) queryClient.setQueryData<State>(["state"], ctx.snapshot);
  }, [queryClient]);
  const checkinMut = useMutation({
    mutationFn: () => api.checkin({}),
    onMutate: () => optimistic((s) => optimisticCheckin(s), "checkin"),
    onSuccess: (r, _v, ctx) => { if (!r.ok) rollback(ctx); handleResult(r, "checkin", true); },
    onError: (e, _v, ctx) => { rollback(ctx); mutationError("打卡失败了，网络好像不太好，再试一次。")(e); },
  });
  const feedMut = useMutation({
    mutationFn: (food: "fish" | "noodle" | "icecream" | "milk") => api.feed({ food }),
    onMutate: (food) => optimistic((s) => optimisticFeed(s, food), "feed"),
    onSuccess: (r, _food, ctx) => {
      if (!r.ok) rollback(ctx);
      handleResult(r, "feed", true);
    },
    onError: (e, _food, ctx) => { rollback(ctx); mutationError("喂食失败了，再试一次。")(e); },
  });
  const playMut = useMutation({
    mutationFn: (kind: PlayKey) => api.play({ kind }),
    onMutate: (kind) => optimistic((s) => optimisticPlay(s, kind), "play"),
    onSuccess: (r, _kind, ctx) => {
      if (!r.ok) rollback(ctx);
      handleResult(r, "play", true);
    },
    onError: (e, _kind, ctx) => { rollback(ctx); mutationError("陪玩失败了，再试一次。")(e); },
  });
  const sleepMut = useMutation({
    mutationFn: (sleep: boolean) => api.sleepToggle({ sleep }),
    onMutate: (sleep) => optimistic((s) => optimisticSleepToggle(s, sleep), "sleep"),
    onSuccess: (r, _v, ctx) => { if (!r.ok) rollback(ctx); handleResult(r, "sleep", true); },
    onError: (e, _v, ctx) => { rollback(ctx); mutationError("操作失败了，再试一次。")(e); },
  });
  const outfitMut = useMutation({
    mutationFn: (v: { id: string; slot: string; buy: boolean; wearing: boolean }) =>
      v.buy ? api.buyOutfit({ item: v.id }) : api.equipOutfit({ slot: v.slot, item: v.wearing ? "" : v.id }),
    onMutate: (v) => optimistic((s) => v.buy ? optimisticBuyOutfit(s, v.id) : optimisticEquipOutfit(s, v.slot, v.wearing ? "" : v.id), "outfit"),
    onSuccess: (r, _v, ctx) => { if (!r.ok) rollback(ctx); handleResult(r, "outfit", true); if (r.ok) celebrate(true); },
    onError: (e, _v, ctx) => { rollback(ctx); mutationError("换装失败了，再试一次。")(e); },
  });
  const reminderMut = useMutation({
    mutationFn: (time: string) => api.setReminder({ time }),
    onMutate: (time) => optimistic((s) => optimisticSetReminder(s, time), "reminder"),
    onSuccess: (r, _v, ctx) => { if (!r.ok) rollback(ctx); handleResult(r, "reminder", true); },
    onError: (e, _v, ctx) => { rollback(ctx); mutationError("提醒设置失败了，再试一次。")(e); },
  });

  /* ---------- focus timer ---------- */
  const [focusMin, setFocusMin] = useState(25);
  const [focusLeft, setFocusLeft] = useState(25 * 60000);
  const [focusRunning, setFocusRunning] = useState(false);
  const focusEnd = useRef(0);
  const focusTimer = useRef<number>(0);
  const focusMut = useMutation({
    mutationFn: (minutes: number) => api.focusComplete({ minutes }),
    onMutate: (minutes) => optimistic((s) => optimisticFocusComplete(s, minutes), "focus"),
    onSuccess: (r, _v, ctx) => { if (!r.ok) rollback(ctx); handleResult(r, "focus", true); },
    onError: (e, _v, ctx) => { rollback(ctx); mutationError("专注记录失败了，再试一次。")(e); },
  });
  const startFocus = useCallback((min?: number) => {
    const m = min ?? focusMin;
    if (min) { setFocusMin(min); setFocusLeft(min * 60000); }
    const left = min ? min * 60000 : focusLeft;
    focusEnd.current = Date.now() + left;
    setFocusRunning(true);
    window.clearInterval(focusTimer.current);
    focusTimer.current = window.setInterval(() => {
      const remain = focusEnd.current - Date.now();
      if (remain <= 0) {
        window.clearInterval(focusTimer.current);
        setFocusRunning(false);
        setFocusLeft(m * 60000);
        if (isOwner) focusMut.mutate(m);
        else setNotice("专注完成！访客模式不记录经验，主人解锁后专注完成会给小企鹅加经验。");
      } else {
        setFocusLeft(remain);
      }
    }, 250);
    say(m <= 5 ? `休息 ${m} 分钟，我陪你放空` : `开始专注 ${m} 分钟，我安静陪你`, 3200);
  }, [focusMin, focusLeft, say, focusMut]);
  const pauseFocus = () => {
    window.clearInterval(focusTimer.current);
    setFocusRunning(false);
    say("暂停一下，回来点继续", 2200);
  };
  const fmtClock = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };

  /* ---------- greeting + reminder nag ---------- */
  const greeted = useRef(false);
  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    const t = window.setTimeout(() => {
      if (pet.angry && !pet.sleeping) {
        say(pet.angryDays > 0
          ? `哼！${pet.angryDays} 天没完成学习任务，我生气了。完成今天任务打卡哄我`
          : "哼！今天的任务还没完成，我生气了。快学习打卡哄我", 5600);
      } else if (pet.sleeping) say("Zzz…我还在睡觉，点我可以叫醒", 3600);
      else if (pet.hunger < 30) say("肚子咕咕叫了…点我喂点吃的吧", 4200);
      else if (pet.energy < 25) say("好困…点我让我睡觉恢复精力", 4200);
      else if (pet.mood < 30) say("有点闷，点我陪我玩一会儿嘛", 4200);
      else if (!pet.checkedToday && pet.planDayIndex < 0)
        say(`还有 ${-pet.planDayIndex} 天开工。点我可以喂食、聊天、提前打卡哦`, 4600);
      else if (!pet.checkedToday)
        say("zoyare，今天的任务开始了吗？学完记得打卡领金币和食物喂我", 4800);
      else say("今天已经打卡啦，金币和食物都领到了，状态满满！", 4200);
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const check = () => {
      const p = petRef.current;
      if (p.checkedToday || panelOpenRef.current) return;
      const [rh = 9, rm = 30] = p.reminder.split(":").map(Number);
      const now = new Date();
      const due = now.getHours() * 60 + now.getMinutes() >= rh * 60 + rm;
      const key = `penguin-reminded-${p.today}`;
      if (due && !localStorage.getItem(key)) {
        localStorage.setItem(key, "1");
        say(p.angry
          ? "我生气了！今天任务还没完成，快开始学习，打卡领金币和食物哄我"
          : "学习时间到！学完打卡领金币和食物，我陪你专注一会儿吧", 5600);
        celebrate(false);
        if (petRef.current && isOwner) api.markReminded({}).catch(() => {});
      }
    };
    const id = window.setInterval(check, 30000);
    check();
    return () => window.clearInterval(id);
  }, [say, celebrate]);

  const statusText = pet.angry && pet.sleeping ? "气呼呼地睡着了…打卡才能哄好"
    : pet.angry ? (pet.angryDays > 0 ? `生气了！${pet.angryDays} 天没完成学习任务，哼` : "生气了！今天的任务还没完成，哼")
    : pet.sleeping ? "睡得正香，精力恢复中…"
    : pet.hunger < 25 ? "肚子咕咕叫，想吃东西"
    : pet.energy < 25 ? "困得睁不开眼，想睡觉"
    : pet.mood < 25 ? "有点闷闷不乐，想被陪玩"
    : pet.hunger > 70 && pet.mood > 70 && pet.energy > 70 ? "元气满满，心情超好"
    : "状态不错，陪你学习";

  const invText = FOODS_UI.filter((f) => pet.inventory[f.key] > 0)
    .map((f) => `${f.name} ×${pet.inventory[f.key]}`).join(" · ")
    || "背包空空，完成今天任务打卡领食物";

  const checkinLine = pet.checkedToday
    ? `今天已打卡 ✓ 奖励已领 · 累计 ${pet.totalCheckins} 天${pet.streak > 1 ? ` · 连续 ${pet.streak} 天` : ""}，明天完成任务再领`
    : pet.angry
      ? "我生气了！完成今天的学习任务打卡，领 30 金币 + 1 份食物，还能把我哄好"
      : pet.planDayIndex < 0
        ? `12 月 28 日开工，完成今天的热身学习任务打卡，领 30 金币 + 1 份食物 · 累计 ${pet.totalCheckins} 天`
        : `完成今天的学习任务打卡，领 30 金币 + 1 份随机食物${pet.streak > 0 ? ` · 已连续 ${pet.streak} 天` : ""}`;

  const showBadge = pet.angry || pet.hunger < 30 || pet.mood < 30 || pet.energy < 25 || pendingMessages > 0;

  return (
    <>
      {/* roaming penguin */}
      <div
        ref={roamRef}
        role="button"
        aria-label={`小企鹅${pet.name === "小企鹅" ? "Pengu" : pet.name}，点开宠物面板，可以拖动`}
        tabIndex={0}
        className={`fixed left-0 top-0 z-40 select-none touch-none cursor-grab active:cursor-grabbing ${
          pet.angry ? "pet-angry" : pet.sleeping ? "pet-sleeping" : walking ? "pet-walking" : "pet-idle"}`}
        style={{ width: SIZE, height: SIZE }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onClick={onPetClick}
        onDoubleClick={onDoubleClick}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPanelOpen((o) => !o); } }}
      >
        {bubble && (
          <div ref={bubbleRef} className="absolute bottom-full left-1/2 mb-1 w-max max-w-[min(220px,calc(100vw-16px))] -translate-x-1/2 rounded-2xl rounded-bl-sm border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] font-bold leading-snug shadow-[var(--shadow)]">
            {bubble}
          </div>
        )}
        {pet.sleeping && (
          <span className="absolute -top-2 right-0 font-round text-lg font-bold text-[var(--dim)]"
            style={{ animation: "pg-zzz 2.2s ease-in-out infinite" }}>Z z z</span>
        )}
        {pet.angry && !pet.sleeping && (
          <span className="absolute -top-3 right-0 text-xl" aria-hidden>💢</span>
        )}
        {pendingMessages > 0 ? (
          <span aria-label={`${pendingMessages} 条留言待审核`}
            className="absolute right-0 top-0 z-[6] flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--red)] px-1 text-[12px] font-extrabold text-white">
            {pendingMessages}
          </span>
        ) : showBadge && (
          <span className="absolute right-1 top-1 z-[6] h-3.5 w-3.5 rounded-full border-2 border-white bg-[var(--red)]" aria-hidden />
        )}
        <img
          src={penguinMain.src}
          alt=""
          draggable={false}
          className={`pet-img pointer-events-none h-full w-full object-contain drop-shadow-[0_8px_10px_rgba(34,49,64,.25)] ${actionAnim ? `pet-act-${actionAnim}` : ""}`}
          style={{ transform: facingLeft ? "scaleX(-1)" : undefined }}
        />
        <OutfitOverlay outfit={pet.outfit} size={SIZE} />
        {floats.map((f) => (
          <span key={f.id} className="pet-float" style={{ marginLeft: f.dx }}>{f.text}</span>
        ))}
        {bursts.map((b) => (
          <span key={b.id} className="pet-burst"
            style={{ background: b.color, ["--dx" as string]: `${b.dx}px`, ["--dy" as string]: `${b.dy}px`, ["--rot" as string]: `${b.rot}deg` }} />
        ))}
      </div>

      {/* pet panel */}
      {panelOpen && (
        <div
          className={`fixed inset-x-3 bottom-3 z-50 mx-auto flex w-auto max-w-[400px] flex-col overflow-hidden overscroll-contain rounded-[26px] border-[1.5px] border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[400px] ${tab === "chat" ? "h-[82dvh] sm:h-[640px] sm:max-h-[82dvh]" : "max-h-[82dvh]"}`}
          role="dialog" aria-label="小企鹅宠物面板"
        >
          <div className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface2)] px-4 py-3">
            <span className="relative block h-12 w-12 shrink-0"><img decoding="async" src={penguinSmall.src} alt="" className={`h-12 w-12 object-contain ${actionAnim ? `pet-act-${actionAnim}` : ""}`} /><OutfitOverlay outfit={pet.outfit} size={48} />{actionAnim && <span className="reaction-emoji absolute -right-2 -top-2 text-base" aria-hidden>{actionAnim.startsWith("feed") ? "😋" : "✨"}</span>}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate px-1 font-display text-xl text-[var(--text)]">{pet.name === "小企鹅" ? "Pengu" : pet.name}</span>
                <span className="chip" style={{ background: "var(--amber-soft)" }}>Lv.{pet.level}</span>
              </div>
              <p className="truncate text-[13px] font-bold text-[var(--dim)]">{statusText}</p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                <div className="h-full rounded-full bg-[var(--amber)] transition-all"
                  style={{ width: `${Math.min(100, (pet.exp / pet.expNeed) * 100)}%` }} />
              </div>
            </div>
            <button type="button" aria-label="关闭宠物面板" onClick={() => setPanelOpen(false)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-lg font-bold text-[var(--dim)]">×</button>
          </div>

          <div className="flex gap-2 px-4 pt-3" role="tablist" aria-label="宠物面板页签">
            <button type="button" role="tab" aria-selected={tab === "pet"} onClick={() => setTab("pet")}
              className={`flex-1 rounded-full py-2 font-extrabold ${tab === "pet" ? "bg-[var(--red)] text-white" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              养宠物
            </button>
            <button type="button" role="tab" aria-selected={tab === "chat"} onClick={() => setTab("chat")}
              className={`flex-1 rounded-full py-2 font-extrabold ${tab === "chat" ? "bg-[var(--red)] text-white" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              和 Pengu 聊天
            </button>
          </div>

          {tab === "pet" ? (
            <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pb-4 pt-3 [-webkit-overflow-scrolling:touch]">
              <PenguinClock />
              {pet.angry && (
                <div className="mb-3 rounded-2xl bg-[var(--red-soft)] px-3 py-2.5 text-sm font-bold leading-relaxed">
                  <b>💢 生气了！</b>
                  {pet.angryDays > 0
                    ? `已经 ${pet.angryDays} 天没完成学习任务了，我的心情很差，也不想陪玩。`
                    : "都晚上 9 点了，今天的学习任务还没完成！"}
                  完成今天的任务点「学习打卡」，领到金币和食物，我就消气。
                </div>
              )}
              <div className="flex items-center gap-2 rounded-2xl bg-[var(--amber-soft)] px-3 py-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--amber)] font-display text-sm text-white">金</span>
                <b className="font-round text-xl">{pet.coins}</b><span className="font-bold">金币</span>
                {pet.streak > 0 && <span className="ml-auto text-[13px] font-extrabold text-[var(--red)]">连续打卡 {pet.streak} 天</span>}
              </div>
              <p className="mt-2 text-[13px] font-bold text-[var(--dim)]">背包：{invText}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--dim)]">
                金币和食物只能靠每天完成学习任务打卡获得，没完成任务就没有、也喂不了（打卡领 30 金币 + 1 份随机食物，喂食先吃背包、没有再花金币买）。12 月 28 日开工后，哪天没打卡小企鹅就会生气，补上打卡才能哄好。
              </p>

              <div className="mt-3 space-y-2">
                {([["饱腹", pet.hunger, "var(--amber)"], ["心情", pet.mood, "var(--pink)"], ["精力", pet.energy, "var(--green)"]] as const).map(
                  ([label, value, color]) => (
                    <div key={label} className="flex items-center gap-2 text-sm font-bold">
                      <span className="w-10">{label}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
                        <div className="h-full rounded-full transition-all"
                          style={{ width: `${value}%`, background: value < 30 ? "var(--red)" : color }} />
                      </div>
                      <span className="w-8 text-right font-round">{value}</span>
                    </div>
                  ))}
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                <button type="button" aria-expanded={foodOpen} disabled={pet.sleeping}
                  onClick={() => { if (guardOwner()) setFoodOpen((o) => !o); }}
                  className={`rounded-2xl py-2.5 font-extrabold disabled:opacity-40 ${foodOpen ? "bg-[var(--red)] text-white" : "bg-[var(--surface2)]"}`}>
                  喂食
                </button>
                <button type="button" aria-expanded={playOpen} disabled={pet.sleeping}
                  onClick={() => { if (guardOwner()) setPlayOpen((o) => !o); }}
                  className={`rounded-2xl py-2.5 font-extrabold disabled:opacity-40 ${playOpen ? "bg-[var(--red)] text-white" : "bg-[var(--surface2)]"}`}>
                  陪玩
                </button>
                <button type="button" disabled={sleepMut.isPending}
                  onClick={() => { if (guardOwner()) sleepMut.mutate(!pet.sleeping); }}
                  className={`rounded-2xl py-2.5 font-extrabold ${pet.sleeping ? "bg-[var(--navy)] text-white" : "bg-[var(--surface2)]"}`}>
                  {pet.sleeping ? "叫醒" : "睡觉"}
                </button>
                <button type="button" disabled={checkinMut.isPending}
                  onClick={() => { if (guardOwner()) checkinMut.mutate(); }}
                  className={`rounded-2xl py-2.5 font-extrabold ${pet.checkedToday ? "bg-[var(--green)] text-white" : "bg-[var(--red)] text-white"}`}>
                  {pet.checkedToday ? "已打卡 ✓" : "学习打卡"}
                </button>
              </div>

              {foodOpen && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {FOODS_UI.map((f) => {
                    const have = pet.inventory[f.key];
                    const cant = have === 0 && pet.coins < f.price;
                    return (
                      <button key={f.key} type="button" disabled={feedMut.isPending}
                        aria-label={`喂${f.name}`}
                        onClick={() => { if (guardOwner()) feedMut.mutate(f.key); }}
                        className={`rounded-2xl border-[1.5px] px-3 py-2.5 text-left ${cant ? "border-[var(--border)] opacity-55" : "border-[var(--border)] bg-[var(--surface2)]"}`}>
                        <span className="font-extrabold">{f.emoji} {f.name}</span>
                        {have > 0 && <span className="chip ml-1.5" style={{ background: "var(--green-soft)" }}>背包 ×{have}</span>}
                        <small className="block text-[12px] font-bold text-[var(--dim)]">
                          {f.desc} · {have > 0 ? "吃背包里的" : `${f.price} 金币`}
                        </small>
                      </button>
                    );
                  })}
                </div>
              )}

              {playOpen && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {PLAYS_UI.map((pl) => (
                    <button key={pl.key} type="button" disabled={playMut.isPending}
                      aria-label={pl.name}
                      onClick={() => { if (guardOwner()) playMut.mutate(pl.key); }}
                      className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-left disabled:opacity-50">
                      <span className="font-extrabold">{pl.emoji} {pl.name}</span>
                      <small className="block text-[12px] font-bold text-[var(--dim)]">{pl.desc}</small>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 rounded-2xl bg-[var(--surface2)] px-3 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold">👗 Pengu 换装</h3>
                  <span className="text-[12px] font-bold text-[var(--dim)]">金币买装扮，买了自动穿上</span>
                  <button type="button" aria-expanded={outfitOpen} onClick={() => setOutfitOpen((o) => !o)}
                    className="ml-auto rounded-full bg-[var(--surface)] px-3 py-1 text-[12px] font-extrabold text-[var(--red)] active:scale-95">
                    {outfitOpen ? "收起" : "逛商店"}
                  </button>
                </div>
                {outfitOpen && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {OUTFITS.map((item) => {
                      const owned = pet.outfit.owned.includes(item.id);
                      const wearing = pet.outfit.equipped[item.slot] === item.id;
                      return (
                        <button key={item.id} type="button" disabled={outfitMut.isPending}
                          aria-label={`${owned ? wearing ? "脱下" : "穿上" : "购买"}${item.name}`}
                          onClick={() => { if (guardOwner()) outfitMut.mutate({ id: item.id, slot: item.slot, buy: !owned, wearing }); }}
                          className={`rounded-2xl border-[1.5px] px-3 py-2.5 text-left disabled:opacity-50 ${wearing ? "border-[var(--red)] bg-[var(--red-soft)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
                          <span className="text-xl" aria-hidden>{item.id === "henan-jersey" ? <HenanJerseyIcon size={26} /> : item.emoji}</span>
                          <span className="ml-1 font-extrabold">{item.name}</span>
                          <small className="block text-[12px] font-bold text-[var(--dim)]">{item.desc}</small>
                          <small className="font-extrabold text-[var(--red)]">
                            {wearing ? "穿着呢 · 点脱下" : owned ? "已拥有 · 点穿上" : `${item.price} 金币购买`}
                          </small>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {!isOwner && (
                <div className="mt-3 rounded-2xl bg-[var(--amber-soft)] px-3 py-2.5 text-center">
                  <p className="text-[13px] font-extrabold">
                    {writeConfigured
                      ? "访客模式：只能看小企鹅散步，主人解锁后才能喂食和打卡"
                      : "主人模式待配置：请在 Vercel 后台填写服务端密钥和 PIN，当前只能看小企鹅"}
                  </p>
                  <button type="button" onClick={openUnlock} aria-expanded={pinOpen}
                    className="mt-2 rounded-full bg-[var(--surface)] px-4 py-1.5 text-[13px] font-extrabold text-[var(--red)] active:scale-95">
                    🔒 主人解锁
                  </button>
                  {pinOpen && (
                    <div className="mt-2.5 flex items-center justify-center gap-2">
                      <input
                        aria-label="主人 PIN"
                        type="password"
                        inputMode="numeric"
                        autoComplete="current-password"
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") void submitPin(); }}
                        placeholder="输入 PIN"
                        className="w-32 rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-center font-bold outline-none focus:border-[var(--red)]"
                      />
                      <button type="button" disabled={unlocking || !pin.trim()} onClick={() => void submitPin()}
                        className="rounded-full bg-[var(--red)] px-4 py-1.5 text-[13px] font-extrabold text-white disabled:opacity-50">
                        {unlocking ? "解锁中…" : "解锁"}
                      </button>
                    </div>
                  )}
                  {pinOpen && (
                    <p className="mt-1.5 text-[12px] font-bold text-[var(--dim)]">
                      解锁后这台设备记住 90 天，不用每次都输。
                    </p>
                  )}
                  {pinError && <p role="alert" className="mt-1.5 text-[13px] font-extrabold text-[var(--red)]">{pinError}</p>}
                </div>
              )}
              {isOwner && (
                <p className="mt-3 text-center text-[12px] font-bold text-[var(--dim)]">🔓 主人模式 · 这台设备已记住</p>
              )}
              <p className="mt-3 text-center text-[13px] font-bold text-[var(--dim)]">{checkinLine}</p>
              {notice && (
                <div role="status" className="mt-2 rounded-2xl bg-[var(--ice-soft)] px-3 py-2.5 text-sm font-bold leading-relaxed">
                  {notice}
                  {effectTags.length > 0 && (
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {effectTags.map((t) => (
                        <span key={t} className="chat-msg-in rounded-full bg-[var(--surface)] px-2 py-0.5 text-[12px] font-extrabold text-[var(--red)]">{t}</span>
                      ))}
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 rounded-2xl bg-[var(--surface2)] px-3 py-3">
                <h3 className="flex items-baseline justify-between font-extrabold">
                  陪学专注
                  <span className="font-round text-2xl">{fmtClock(focusLeft)}</span>
                </h3>
                <p className="text-[13px] text-[var(--dim)]">开始后我会安安静静陪你，时间到喊你休息。</p>
                <div className="mt-2 flex items-center gap-2">
                  {[25, 45, 5].map((m) => (
                    <button key={m} type="button" aria-pressed={focusMin === m}
                      aria-label={m <= 5 ? `休息 ${m} 分` : `专注 ${m} 分`}
                      onClick={() => { pauseFocus(); setFocusMin(m); setFocusLeft(m * 60000); }}
                      className={`rounded-full px-3 py-1.5 text-sm font-extrabold ${focusMin === m ? "bg-[var(--navy)] text-white" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                      {m <= 5 ? `休息 ${m} 分` : `专注 ${m} 分`}
                    </button>
                  ))}
                  <button type="button"
                    onClick={() => (focusRunning ? pauseFocus() : startFocus())}
                    className={`ml-auto rounded-full px-5 py-2 font-extrabold text-white ${focusRunning ? "bg-[var(--amber)]" : "bg-[var(--red)]"}`}>
                    {focusRunning ? "暂停" : focusLeft < focusMin * 60000 ? "继续" : "开始"}
                  </button>
                </div>
              </div>

              <div className="mt-3 rounded-2xl bg-[var(--surface2)] px-3 py-3">
                <h3 className="font-extrabold">🏅 成就徽章</h3>
                <div className="mt-1">
                  <BadgeWall badges={state.badges ?? []} compact />
                </div>
              </div>

              <div className="mt-3 rounded-2xl bg-[var(--surface2)] px-3 py-3">
                <h3 className="font-extrabold">学习提醒</h3>
                <p className="text-[13px] text-[var(--dim)]">每天到这个时间还没打卡，我就冒出来喊你开始学习（页面开着时）。</p>
                <div className="mt-2 flex items-center gap-2">
                  <label htmlFor="reminderTime" className="text-sm font-extrabold">提醒时间</label>
                  <input id="reminderTime" type="time" value={pet.reminder} disabled={!isOwner || reminderMut.isPending}
                    className="rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 font-bold"
                    onChange={(e) => { if (e.target.value) reminderMut.mutate(e.target.value); }} />
                </div>
              </div>
            </div>
          ) : (
            <ChatPane
              state={state}
              say={say}
              onDirective={(d) => {
                if (d.type === "focus") { setTab("pet"); startFocus(d.minutes); }
                if (d.type === "openFood") { setTab("pet"); setFoodOpen(true); }
              }}
              onCelebrate={() => celebrate(true)}
              onAnim={triggerAnim}
            />
          )}
        </div>
      )}
    </>
  );
}

function ChatPane({ state, say, onDirective, onCelebrate, onAnim }: {
  state: State;
  say: (t: string, ms?: number) => void;
  onDirective: (d: { type: string; minutes: number }) => void;
  onCelebrate: () => void;
  onAnim: (anim?: string, effect?: string[]) => void;
}) {
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  // 乐观消息：发送瞬间就显示，不等服务端；失败保留并可重试
  const [pending, setPending] = useState<{ tempId: number; text: string; failed: boolean; thinking: string; sentAt: number } | null>(null);
  const [slow, setSlow] = useState(false);
  const [freshIds, setFreshIds] = useState<Set<number>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const slowTimer = useRef<number>(0);
  const tempSeq = useRef(0);
  // 复习自测：本地出题判题（基于学习日志），答对走 quizReward 服务端发奖防刷
  const [quiz, setQuiz] = useState<QuizQuestion | null>(null);
  const [quizMsgs, setQuizMsgs] = useState<{ id: number; role: "me" | "pet"; text: string }[]>([]);
  const pushQuizMsg = useCallback((role: "me" | "pet", text: string) => {
    setQuizMsgs((prev) => [...prev, { id: -(Date.now() + ++tempSeq.current), role, text }].slice(-20));
  }, []);
  const startQuiz = useCallback(() => {
    const q = makeQuiz(state.logs, Date.now() + Math.floor(Math.random() * 100000));
    if (!q) {
      pushQuizMsg("pet", "学习日志还是空的，我没法出题呢。先写一篇日志喂给我，再来考考你 🐧");
      return;
    }
    setQuiz(q);
    say("翻你的笔记中…", 3000);
    pushQuizMsg("pet", `${q.question}\n（答对 +5 金币，每天最多领 3 次；直接在下面输入答案）`);
  }, [state.logs, pushQuizMsg, say]);

  const messages = state.chat;
  const typing = pending !== null && !pending.failed;
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, pending, slow, quizMsgs.length]);

  const send = useCallback((text: string) => {
    const t = text.trim();
    if (!t || typing) return;
    if (/考考我|出道题|复习自测/.test(t) && !quiz) { setInput(""); startQuiz(); return; }
    if (quiz) {
      setInput("");
      pushQuizMsg("me", t);
      const { correct, hits } = judgeQuiz(t, quiz);
      const done = quiz;
      setQuiz(null);
      if (correct) {
        pushQuizMsg("pet", `答对啦！🎉 命中关键词：${hits.join("、")}。\n讲解：${done.explanation}`);
        say("答对啦！", 3000);
        onCelebrate();
        if (state.isOwner) {
          api.quizReward({ attemptId: done.attemptId, correct: true }).then((r) => {
            queryClient.setQueryData<State>(["state"], (old) => old ? {
              ...old, pet: r.pet,
              stats: old.stats ? { ...old.stats, quizCorrect: old.stats.quizCorrect + 1 } : old.stats,
              badges: r.newBadges?.length
                ? (old.badges ?? []).map((b) => r.newBadges!.some((n) => n.id === b.id)
                    ? { ...b, unlocked: true, progress: b.goal } : b)
                : old.badges,
            } : old);
            pushQuizMsg("pet", r.message);
            if (r.newBadges?.length) {
              const names = r.newBadges.map((b) => `${b.emoji}「${b.name}」`).join("、");
              pushQuizMsg("pet", `🏅 解锁新徽章：${names}！去关于我页的徽章墙看看。`);
              say(`解锁新徽章 ${names}！`, 5200);
              onCelebrate();
            }
          }).catch(() => pushQuizMsg("pet", "奖励发放失败了，网络好像不太好，下一题再试。"));
        } else {
          pushQuizMsg("pet", "访客模式答对也不发金币哦，主人解锁后答对每次 +5 金币。");
        }
      } else {
        pushQuizMsg("pet", `差一点点 🐧 正确答案要点：${done.keywords.slice(0, 5).join("、")}。\n讲解：${done.explanation}\n再点「考考我」来一题？`);
        say("差一点点，再来一题？", 3000);
      }
      return;
    }
    const tempId = -(Date.now() + ++tempSeq.current);
    const thinking = thinkingText(t);
    // 发送瞬间思考气泡立刻出现（聊天列表 + 散步企鹅头顶气泡），回复到达才替换
    setPending({ tempId, text: t, failed: false, thinking, sentAt: Date.now() });
    say(thinking, 8000);
    setFreshIds((prev) => new Set(prev).add(tempId));
    setSlow(false);
    window.clearTimeout(slowTimer.current);
    slowTimer.current = window.setTimeout(() => setSlow(true), 8000);
    setInput("");
    const sentAt = Date.now();
    api.chat({ text: t }).then(async (r) => {
      // 快速指令也让思考气泡至少短暂可见（约 300ms），回复一到立刻替换，不做额外人工延迟
      const wait = 300 - (Date.now() - sentAt);
      if (wait > 0) await new Promise((res) => window.setTimeout(res, wait));
      window.clearTimeout(slowTimer.current);
      setSlow(false);
      // 同一帧把乐观消息换成真实消息 + 回复淡入，不整份重拉、不闪消失
      setFreshIds((prev) => new Set(prev).add(r.petMsg.id));
      queryClient.setQueryData<State>(["state"], (old) => {
        if (!old) return old;
        const chat = [...old.chat];
        if (!chat.some((m) => m.id === r.userMsg.id)) chat.push(r.userMsg);
        if (!chat.some((m) => m.id === r.petMsg.id)) chat.push(r.petMsg);
        return {
          ...old, pet: r.pet, chat: chat.slice(-50),
          checkins: r.pet.checkedToday && !old.checkins.includes(r.pet.today)
            ? [...old.checkins, r.pet.today].sort() : old.checkins,
        };
      });
      setPending(null);
      if (r.say) say(r.say, 3600);
      onAnim(r.anim, r.effect);
      if (/打卡成功|热身打卡|消气啦/.test(r.reply) || r.newBadges?.length) onCelebrate();
      if (r.directive.type !== "none") onDirective(r.directive);
    }).catch(() => {
      window.clearTimeout(slowTimer.current);
      setSlow(false);
      setPending((cur) => cur ? { ...cur, failed: true } : cur);
    });
  }, [typing, queryClient, say, onAnim, onCelebrate, onDirective, quiz, startQuiz, pushQuizMsg, state.isOwner]);

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3">
      <div ref={scrollRef} data-chat-scroll
        className="min-h-0 flex-1 touch-pan-y space-y-2.5 overflow-y-auto overscroll-contain pr-1 [-webkit-overflow-scrolling:touch]">
        {messages.length === 0 && !pending && (
          <div className="flex items-start gap-2">
            <img decoding="async" src={penguinSmall.src} alt="" className="h-8 w-8 shrink-0 object-contain" />
            <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-[var(--surface2)] px-3 py-2 text-sm leading-relaxed">
              {state.isOwner
                ? `你好呀 zoyare，我是 Pengu，你的知识库小助手 🐧\n你写进学习日志的东西都喂给我了，随时问我学了什么、某篇笔记记了什么，我会注明来自哪天哪篇。也能告诉你今天学什么、陪你专注、打卡喂食。`
                : `你好呀，我是 Pengu，zoyare 的知识库小助手 🐧\n访客模式下我只能陪你本地问答、看我散步；主人解锁后才能 AI 聊天、打卡和喂食哦。`}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex items-start gap-2 ${m.role === "me" ? "flex-row-reverse" : ""} ${freshIds.has(m.id) ? "chat-msg-in" : ""}`}>
            {m.role === "pet" && <img decoding="async" src={penguinSmall.src} alt="" className="h-8 w-8 shrink-0 object-contain" />}
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${
              m.role === "me"
                ? "rounded-tr-sm bg-[var(--red)] text-white"
                : "rounded-tl-sm bg-[var(--surface2)]"}`}>
              {m.text}
            </div>
          </div>
        ))}
        {quizMsgs.map((m) => (
          <div key={m.id} className={`chat-msg-in flex items-start gap-2 ${m.role === "me" ? "flex-row-reverse" : ""}`}>
            {m.role === "pet" && <img decoding="async" src={penguinSmall.src} alt="" className="h-8 w-8 shrink-0 object-contain" />}
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${
              m.role === "me" ? "rounded-tr-sm bg-[var(--red)] text-white" : "rounded-tl-sm bg-[var(--amber-soft)]"}`}>
              {m.text}
            </div>
          </div>
        ))}
        {pending && (
          <div className="chat-msg-in flex flex-row-reverse items-start gap-2">
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm px-3 py-2 text-sm leading-relaxed text-white ${pending.failed ? "bg-[var(--dim)]" : "bg-[var(--red)]"}`}>
              {pending.text}
              {pending.failed && (
                <span className="mt-1.5 flex items-center gap-2 text-[12px] font-bold">
                  没发出去，网络好像不太好
                  <button type="button" onClick={() => send(pending.text)}
                    className="rounded-full bg-white px-2.5 py-0.5 font-extrabold text-[var(--red)]">
                    再发一次
                  </button>
                </span>
              )}
            </div>
          </div>
        )}
        {typing && pending && (
          <div className="chat-msg-in flex items-start gap-2" role="status" aria-live="polite" aria-label="Pengu 正在思考" data-thinking-bubble>
            <img decoding="async" src={penguinSmall.src} alt="" className="chat-thinking-img h-10 w-10 shrink-0 object-contain" />
            <div className="thinking-bubble relative rounded-2xl rounded-tl-sm bg-[var(--ice-soft)] px-3.5 py-2.5 text-sm font-extrabold text-[var(--navy)] shadow-[var(--shadow)]">
              {slow ? "网络有点慢，我还在想…" : pending.thinking}
              <span className="thought-dot" /><span className="thought-dot" /><span className="thought-dot" /><span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
            </div>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {["考考我", "今天学什么？", "今天几号？", "讲个笑话", "我学完了，打卡", "摸摸头", "陪我专注"].map((q) => (
          <button key={q} type="button" onClick={() => send(q)} disabled={typing}
            className="rounded-full bg-[var(--ice-soft)] px-3 py-1.5 text-[13px] font-extrabold text-[var(--navy)] disabled:opacity-50">
            {q}
          </button>
        ))}
      </div>
      <form
        className="mt-2.5 flex gap-2"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input
          aria-label="给 Pengu 发消息"
          value={input}
          {...FIELDS.chat.text}
          onChange={(e) => setInput(e.target.value)}
          placeholder="问问 Pengu…"
          className="min-w-0 flex-1 rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-4 py-2.5 outline-none focus:border-[var(--red)]"
        />
        <button type="submit" disabled={typing || !input.trim()}
          className="shrink-0 rounded-full bg-[var(--red)] px-5 font-extrabold text-white disabled:opacity-50">
          发送
        </button>
      </form>
    </div>
  );
}
