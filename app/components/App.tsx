"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type State } from "./api";

const FIELDS: any = { addLog: { title: {}, body: {}, tags: {}, checkText: {} } };
import { OutfitOverlay, Pet } from "./Pet";
import { BadgeWall } from "./Badges";
import { PLAN_NOTES, PLAN_START, PLAN_DAYS, RESOURCES, ROAD, addDaysStr, dateLabel } from "./content";
import { penguinMain, penguinSmall } from "./penguin-assets";
import { applyLang, savedLang, type Lang } from "./i18n";
import { weekStats } from "../lib/poster";
import { overallProgress, skillRadar, weeklyProgress } from "../lib/progress";
import { matchdayReminder } from "../lib/henan";
import { countdownViews } from "../lib/countdowns";
import { festivalForDate } from "../lib/festivals";
import { weeklyReport } from "../lib/weekly-report";
import { CountUp, Magnetic, Reveal, spotlightProps } from "./design-fx";
import { GlobalSearch } from "./GlobalSearch";
import type { SearchItem } from "../lib/global-search";

type Page = "home" | "projects" | "log" | "about";

const EMAIL = "zoyaire@gmail.com";
const GITHUB_URL = "https://github.com/zoyare";

/** Copy with a textarea fallback — clipboard API can be blocked in iframes. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

type CopyState = "idle" | "copied" | "failed";

/**
 * GitHub + email contact actions with visible feedback.
 * A bare mailto: silently does nothing when no mail app is set up (the
 * original bug), so clicking the email also copies the address and says so.
 */
function ContactButtons() {
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copyEmail = async () => {
    const ok = await copyText(EMAIL);
    setCopyState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopyState("idle"), 4000);
  };

  return (
    <div className="flex flex-col gap-2">
      <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer"
        aria-label="在新窗口打开 zoyare 的 GitHub 主页"
        className="btn-ghost justify-center active:scale-95">
        GitHub · github.com/zoyare ↗
      </a>
      <a href={`mailto:${EMAIL}`} onClick={() => void copyEmail()}
        aria-label={`给 ${EMAIL} 发邮件（同时复制邮箱地址）`}
        className="btn-red justify-center active:scale-95">
        ✉️ 邮箱 · {EMAIL}
      </a>
      <button type="button" onClick={() => void copyEmail()}
        aria-label="复制邮箱地址"
        className="btn-ghost justify-center active:scale-95">
        {copyState === "copied" ? "✓ 已复制邮箱" : "📋 复制邮箱地址"}
      </button>
      <p aria-live="polite" className="min-h-5 text-center text-sm font-bold">
        {copyState === "copied" && (
          <span className="text-[var(--green)]">✓ 邮箱已复制：{EMAIL}，粘贴到任意邮箱就能联系我</span>
        )}
        {copyState === "failed" && (
          <span className="text-[var(--red)]">复制没成功，请长按或手动记下：{EMAIL}</span>
        )}
        {copyState === "idle" && (
          <span className="text-[var(--dim)]">点邮箱会打开邮件应用并复制地址，没装邮件应用也不怕</span>
        )}
      </p>
    </div>
  );
}

function ContactSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="联系我">
      <button type="button" aria-label="关闭联系面板" onClick={onClose}
        className="absolute inset-0 bg-black/45" />
      <div className="card relative mx-3 mb-3 w-full max-w-sm p-5 pb-safe sm:mb-0">
        <div className="mb-3 flex items-start gap-3">
          <img decoding="async" src={penguinSmall.src} alt="" className="h-12 w-12 object-contain" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[22px] leading-tight">联系我</h2>
            <p className="text-sm font-bold text-[var(--dim)]">实习机会、项目交流，或者单纯想聊聊企鹅，都欢迎。</p>
          </div>
          <button type="button" onClick={onClose} aria-label="关闭"
            className="shrink-0 rounded-full bg-[var(--surface2)] px-3 py-1.5 font-extrabold text-[var(--dim)] active:scale-95">
            ✕
          </button>
        </div>
        <ContactButtons />
      </div>
    </div>
  );
}

const NAV: { key: Page; label: string }[] = [
  { key: "home", label: "首页" },
  { key: "projects", label: "项目" },
  { key: "log", label: "学习日志" },
  { key: "about", label: "关于我" },
];

const PAGE_HASH: Record<Page,string> = { home:"#/", projects:"#/projects", log:"#/log", about:"#/about" };
function pageFromHash(): Page {
  if (typeof window === "undefined") return "home";
  const h = window.location.hash.replace(/^#\/?/, "");
  return h === "projects" || h === "log" || h === "about" ? h : "home";
}
export function App() {
  const [page, setPage] = useState<Page>("home");
  useEffect(() => {
    setPage(pageFromHash());
    const onHash = () => setPage(pageFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [lang, setLang] = useState<Lang>("zh");
  useEffect(() => {
    const l = savedLang();
    setLang(l);
    if (l === "en") applyLang("en");
    const onInstall = (e: Event) => { e.preventDefault(); (window as unknown as { __hpInstallPrompt?: Event }).__hpInstallPrompt = e; };
    window.addEventListener("beforeinstallprompt", onInstall);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* PWA 可选 */ });
    }
  }, []);
  useEffect(() => {
    // 访问统计：每页每会话只报一次，只计数不存任何访客标识
    try {
      const k = `hp-view-${page}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch { /* ignore */ }
    fetch("/api/analytics", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page }), keepalive: true }).catch(() => { /* ignore */ });
  }, [page]);
  const toggleLang = () => {
    const next: Lang = lang === "en" ? "zh" : "en";
    setLang(next);
    applyLang(next);
  };
  const [contactOpen, setContactOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [projectDetail, setProjectDetail] = useState<string | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault(); setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [theme, setTheme] = useState<"auto" | "dark" | "light">("auto");
  useEffect(() => {
    try {
      const t = localStorage.getItem("hp-theme");
      if (t === "dark" || t === "light") { setTheme(t); document.documentElement.dataset.theme = t; }
    } catch { /* ignore */ }
  }, []);
  const cycleTheme = () => {
    const next = theme === "auto" ? "dark" : theme === "dark" ? "light" : "auto";
    setTheme(next);
    try {
      if (next === "auto") { localStorage.removeItem("hp-theme"); delete document.documentElement.dataset.theme; }
      else { localStorage.setItem("hp-theme", next); document.documentElement.dataset.theme = next; }
    } catch { /* ignore */ }
  };
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });

  const go = (p: Page) => {
    setPage(p);
    try { window.history.replaceState(null, "", PAGE_HASH[p]); } catch { /* ignore */ }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // 全站搜索直达：切页后滚到对应卡片并闪烁高亮；项目打开详情
  const searchNavigate = (item: SearchItem) => {
    if (item.projectId && PROJECT_DETAILS.some((d) => d.id === item.projectId)) {
      setProjectDetail(item.projectId);
    } else if (item.page === "projects") {
      setProjectDetail(null);
    }
    go(item.page);
    const anchor = item.anchor ?? (item.projectId ? `project-${item.projectId}` : undefined);
    if (anchor) {
      window.setTimeout(() => {
        const el = document.querySelector(`[data-search-anchor="${anchor}"]`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add("search-flash");
          window.setTimeout(() => el.classList.remove("search-flash"), 2200);
        }
      }, 160);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <a href="#main" className="skip-link">跳到主要内容</a>
      <Snow />
      <header className="site-header backdrop-blur-xl backdrop-saturate-150 pt-safe">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2 sm:px-6 md:gap-x-3 md:flex-nowrap md:gap-6 md:py-3.5">
          {/* 左：logo + 站名 */}
          <button type="button" onClick={() => go("home")} aria-label="回到首页"
            className="group flex shrink-0 items-center gap-2.5 rounded-full py-0.5 pr-2 transition-transform active:scale-95">
            <span className="logo-badge h-9 w-9 shrink-0 md:h-11 md:w-11"><img decoding="async" src={penguinSmall.src} alt="" className="h-7 w-7 object-contain md:h-9 md:w-9" /></span>
            <span className="text-left leading-tight">
              <span className="block whitespace-nowrap font-display text-base tracking-wide md:text-lg">Hello<span className="text-[var(--red)]">,</span> Penguin</span>
              <span className="hidden text-[11px] font-bold text-[var(--dim)] md:block">zoyare 的个人网站</span>
            </span>
          </button>
          {/* 中：导航胶囊，全部在顶部；手机第二行四等分，桌面居中单行 */}
          <nav className="nav-capsule order-3 grid w-full grid-cols-4 items-center gap-1 rounded-full p-1 md:order-none md:mx-auto md:flex md:w-auto" aria-label="主导航">
            {NAV.map((n) => (
              <button key={n.key} type="button" onClick={() => go(n.key)}
                aria-current={page === n.key ? "page" : undefined}
                className={`nav-pill min-h-8 whitespace-nowrap rounded-full px-1 py-1.5 md:min-h-10 md:py-2 text-center text-[13px] font-extrabold tracking-wide active:scale-95 sm:text-sm md:min-h-0 md:px-4 lg:px-5 ${
                  page === n.key ? "nav-pill-active" : "text-[var(--dim)] hover:bg-[var(--surface)] hover:text-[var(--text)]"}`}>
                {n.label}
              </button>
            ))}
          </nav>
          {/* 右：语言 + 联系，与导航分组分隔 */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 md:ml-0 md:gap-2 md:border-l md:border-[var(--border)] md:pl-5">
            <button type="button" onClick={() => setSearchOpen(true)}
              aria-label="全站搜索" aria-haspopup="dialog" aria-expanded={searchOpen} title="全站搜索（/）"
              className="nav-chip whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] md:px-3 md:py-2 md:text-sm font-extrabold text-[var(--dim)] hover:text-[var(--text)] active:scale-95">
              🔍<span className="hidden sm:inline"> 搜索</span>
            </button>
            <button type="button" onClick={cycleTheme}
              aria-label={theme === "auto" ? "深色模式：跟随系统，点击切换" : theme === "dark" ? "深色模式：夜空，点击切换" : "深色模式：浅色，点击切换"}
              title={theme === "auto" ? "跟随系统" : theme === "dark" ? "企鹅夜空" : "浅色"}
              className="nav-chip whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] md:px-3 md:py-2 md:text-sm font-extrabold text-[var(--dim)] hover:text-[var(--text)] active:scale-95">
              {theme === "auto" ? "🌗" : theme === "dark" ? "🌙" : "☀️"}
            </button>
            <button type="button" onClick={toggleLang} aria-label="Switch language / 切换语言"
              className="lang-pill whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] md:px-3 md:py-2 md:text-sm font-extrabold text-[var(--dim)] hover:text-[var(--text)] active:scale-95">
              {lang === "en" ? "中文" : "EN"}
            </button>
            <button type="button" onClick={() => setContactOpen(true)}
              aria-haspopup="dialog" aria-expanded={contactOpen}
              className="nav-chip whitespace-nowrap rounded-full bg-[var(--ice-soft)] px-3 py-1.5 text-[13px] md:px-4 md:py-2 md:text-sm font-extrabold text-[var(--navy)] active:scale-95">
              联系我
            </button>
          </div>
        </div>
      </header>


      <main id="main" tabIndex={-1} className="relative z-[2] mx-auto max-w-5xl px-4 pb-16 outline-none">
        {state.isPending && (
          <div className="py-24 text-center">
            <img decoding="async" loading="lazy" width={112} height={112} src={penguinMain.src} alt="" className="mx-auto h-28 w-28 object-contain" />
            <p className="mt-3 font-bold text-[var(--dim)]">小企鹅正在从云端游过来…</p>
          </div>
        )}
        {state.error && (
          <div className="py-24 text-center">
            <p className="font-bold">云端数据没加载出来，检查一下网络再刷新。</p>
            <button type="button" className="btn-red mt-4" onClick={() => state.refetch()}>重新加载</button>
          </div>
        )}
        {state.data && (
          <>
            {page === "home" && <Home state={state.data} go={go} />}
            {page === "projects" && <Projects detailId={projectDetail} setDetailId={setProjectDetail} />}
            {page === "log" && <StudyLog state={state.data} />}
            {page === "about" && <About state={state.data} />}
          </>
        )}
      </main>

      <footer className="relative z-[2] border-t border-[var(--border)] pb-10 pt-6 text-center text-sm font-bold text-[var(--dim)]">
        <p><span className="font-display text-base text-[var(--text)]">Hello, Penguin</span> · zoyare 的学习与项目记录</p>
        <p className="mt-1">12 周计划：2026.12.28 — 2027.03.21</p>
      </footer>

      {state.data && <Pet state={state.data} />}
      {contactOpen && <ContactSheet onClose={() => setContactOpen(false)} />}
      {searchOpen && state.data && (
        <GlobalSearch state={state.data} projects={SEARCH_PROJECTS}
          onClose={() => setSearchOpen(false)} onNavigate={searchNavigate} />
      )}
    </div>
  );
}

function Snow() {
  const flakes = useMemo(
    () => Array.from({ length: 26 }, (_, i) => ({
      left: (i * 37.7) % 100,
      size: 3 + ((i * 13) % 5),
      dur: 11 + ((i * 7) % 12),
      delay: -((i * 3.1) % 14),
    })), []);
  return (
    <div aria-hidden>
      {flakes.map((f, i) => (
        <span key={i} className="snowflake"
          style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }} />
      ))}
    </div>
  );
}

function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4 mt-10 flex items-start gap-3">
      <span aria-hidden className="mt-1.5 h-7 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-[var(--amber)] to-[var(--red)]" />
      <div className="min-w-0">
        <h2 className="font-display text-[26px] leading-tight">{title}</h2>
        {sub && <p className="mt-1 font-bold leading-relaxed text-[var(--dim)]">{sub}</p>}
      </div>
    </div>
  );
}

function HeartsButton({ state }: { state: State }) {
  const [hearts, setHearts] = useState(state.hearts ?? { total: 0, today: 0 });
  const [notice, setNotice] = useState("");
  const [burst, setBurst] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setHearts(state.hearts ?? { total: 0, today: 0 }); }, [state.hearts?.total, state.hearts?.today]);
  const give = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let deviceId = "";
      try {
        deviceId = localStorage.getItem("pengu-device-id") ?? "";
        if (!deviceId) {
          deviceId = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).toString();
          localStorage.setItem("pengu-device-id", deviceId);
        }
      } catch { deviceId = "anonymous-device"; }
      const res = await fetch("/api/hearts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, website: "" }),
      });
      const data = await res.json().catch(() => null);
      if (data?.hearts) setHearts(data.hearts);
      setNotice(data?.message ?? "爱心送出啦 ❤️");
      if (data?.ok) setBurst((b) => b + 1);
    } catch {
      setNotice("爱心暂时送不出去，请稍后再试。");
    } finally { setBusy(false); }
  };
  return (
    <div className="relative mt-3 text-center">
      <button type="button" onClick={give} disabled={busy} aria-label="给 Pengu 送一颗爱心"
        className="relative rounded-full bg-[var(--red)] px-4 py-2 font-extrabold text-white shadow-[var(--shadow-sm)] transition active:scale-95 disabled:opacity-60">
        ❤️ 给 Pengu 送爱心
        {burst > 0 && <span key={burst} aria-hidden className="heart-burst">❤️</span>}
      </button>
      <p className="mt-1.5 text-[13px] font-bold text-[var(--dim)]">
        已收到 {hearts.total} 颗爱心 · 今天 {hearts.today} 颗
      </p>
      {notice && <p role="status" className="text-[13px] font-extrabold text-[var(--red)]">{notice}</p>}
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" className="hidden" />
    </div>
  );
}

function CountdownCard({ state }: { state: State }) {
  const views = countdownViews(state.countdowns ?? [], state.pet.today);
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const addMut = useMutation({
    mutationFn: () => api.addCountdown({ title: title.trim(), date, note: note.trim() }),
    onSuccess: (r) => { setNotice(r.message); if (r.ok) { setTitle(""); setDate(""); setNote(""); invalidate(); } },
    onError: () => setNotice("添加失败，再试一次。"),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => api.deleteCountdown({ id }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); },
  });
  const inputCls = "w-full rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-3 py-2 outline-none focus:border-[var(--red)]";
  return (
    <section className="card mt-5 p-5" aria-label="重要日期倒计时">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-display text-[22px]">⏳ 重要日期倒计时</h2>
        <span className="text-sm font-bold text-[var(--dim)]">按北京时间计算</span>
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {views.map((v) => (
          <li key={v.id} className={`flex items-center gap-3 rounded-2xl border-[1.5px] border-[var(--border)] px-3.5 py-2.5 ${v.days < 0 ? "opacity-55" : "bg-[var(--ice-soft)]"}`}>
            <div className="min-w-0 flex-1">
              <b className="block truncate">{v.title}</b>
              <small className="font-bold text-[var(--dim)]">{v.date}{v.note ? ` · ${v.note}` : ""}</small>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-extrabold ${v.days === 0 ? "bg-[var(--red)] text-white" : v.days > 0 && v.days <= 7 ? "bg-[var(--red-soft)] text-[var(--red)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>{v.days === 0 ? v.label : <>{v.days > 0 ? "还有 " : "已过 "}<CountUp value={Math.abs(v.days)} suffix=" 天" /></>}</span>
            {state.isOwner && !v.builtin && (
              <button type="button" aria-label={`删除倒计时 ${v.title}`} disabled={delMut.isPending}
                onClick={() => delMut.mutate(v.id)} className="shrink-0 rounded-full bg-[var(--surface)] px-2 py-1 text-[12px] font-extrabold text-[var(--red)] active:scale-95">删</button>
            )}
          </li>
        ))}
      </ul>
      {state.isOwner && (
        <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (title.trim() && date) addMut.mutate(); }}>
          <input aria-label="倒计时标题" value={title} maxLength={40} placeholder="自定义日期，如：实习投递截止" onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <input aria-label="倒计时日期" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          <input aria-label="倒计时备注" value={note} maxLength={80} placeholder="备注（可空）" onChange={(e) => setNote(e.target.value)} className={inputCls} />
          <button type="submit" disabled={addMut.isPending || !title.trim() || !date} className="btn-red disabled:opacity-50">添加</button>
        </form>
      )}
      {notice && <p role="status" className="mt-2 font-bold text-[var(--red)]">{notice}</p>}
    </section>
  );
}

function FestivalBanner({ today }: { today: string }) {
  const festival = festivalForDate(today);
  if (!festival) return null;
  return (
    <div role="status" aria-label={`节日彩蛋：${festival.name}`}
      className="relative mt-4 overflow-hidden rounded-[22px] border-[1.5px] border-[var(--border)] bg-[var(--amber-soft)] px-4 py-3 text-center">
      <span aria-hidden className="festival-decor">
        {festival.decor.concat(festival.decor).map((d, i) => (
          <span key={i} style={{ left: `${6 + i * 13}%`, animationDelay: `${i * 0.45}s` }}>{d}</span>
        ))}
      </span>
      <p className="relative font-display text-lg"><span className="festival-accessory" aria-hidden>{festival.emoji}</span> {festival.name}彩蛋</p>
      <p className="relative mt-0.5 text-sm font-extrabold text-[var(--dim)]">{festival.line}</p>
    </div>
  );
}

function MoodDiary({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const genMut = useMutation({ mutationFn: () => api.generateDiary(), onSuccess: (r) => { setNotice(r.message); invalidate(); } });
  const editMut = useMutation({ mutationFn: (id: number) => api.editDiary({ id, text: draft.trim() }),
    onSuccess: (r) => { setNotice(r.message); if (r.ok) setEditing(null); invalidate(); } });
  const delMut = useMutation({ mutationFn: (id: number) => api.deleteDiary({ id }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); } });
  const diary = state.diary ?? [];
  const autoTried = useRef(false);
  useEffect(() => {
    if (!state.isOwner || autoTried.current) return;
    if (diary.some((d) => d.date === state.pet.today)) return;
    autoTried.current = true;
    genMut.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isOwner, state.pet.today]);
  return (
    <section className="card mt-5 p-5" aria-label="Pengu 心情日记">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-[22px]">📔 Pengu 心情日记</h2>
        <span className="text-sm font-bold text-[var(--dim)]">按当天真实状态写，不编造</span>
        {state.isOwner && (
          <button type="button" disabled={genMut.isPending} onClick={() => genMut.mutate()}
            className="ml-auto rounded-full bg-[var(--red)] px-3.5 py-1.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-50">
            {genMut.isPending ? "写日记中…" : "生成今日日记"}
          </button>
        )}
      </div>
      {notice && <p role="status" className="mt-2 font-bold text-[var(--red)]">{notice}</p>}
      {diary.length === 0 ? (
        <p className="mt-3 font-bold text-[var(--dim)]">还没有日记。{state.isOwner ? "点「生成今日日记」，Pengu 会把今天的心情写下来。" : "等主人让 Pengu 写第一篇吧。"}</p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {diary.slice(0, 7).map((d) => (
            <li key={d.id} className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--ice-soft)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl" aria-hidden>{d.emoji}</span>
                <b>{d.date}</b>
                <span className="chip">心情 {d.mood}</span>
                <span className="chip">{d.source === "owner" ? "主人亲改" : "Pengu 自述"}</span>
                {state.isOwner && editing !== d.id && (
                  <span className="ml-auto flex gap-1.5">
                    <button type="button" onClick={() => { setEditing(d.id); setDraft(d.text); }}
                      className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--dim)] active:scale-95">编辑</button>
                    <button type="button" disabled={delMut.isPending} onClick={() => delMut.mutate(d.id)}
                      className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--red)] active:scale-95">删除</button>
                  </span>
                )}
              </div>
              {editing === d.id ? (
                <div className="mt-2 grid gap-2">
                  <textarea aria-label="编辑日记" value={draft} maxLength={500} rows={4} onChange={(e) => setDraft(e.target.value)}
                    className="w-full rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3 py-2 outline-none focus:border-[var(--red)]" />
                  <span className="flex gap-2">
                    <button type="button" disabled={editMut.isPending || !draft.trim()} onClick={() => editMut.mutate(d.id)} className="btn-red disabled:opacity-50">保存</button>
                    <button type="button" onClick={() => setEditing(null)} className="btn-ghost">取消</button>
                  </span>
                </div>
              ) : <p className="mt-1.5 leading-relaxed text-[var(--dim)]">{d.text}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ================= Home ================= */
function Home({ state, go }: { state: State; go: (p: Page) => void }) {
  const pet = state.pet;
  const [heroLine, setHeroLine] = useState("Hello, World! 点点我试试");
  const lines = [
    "Hello, World! 点点我试试", "12 月 28 日正式开工，蛋已经在孵了",
    "关掉教程，空白重写，才算真会", "今天也要写一道 C++ 算法题",
    "河南队，加油！比赛日最开心", "RAG 主项目在第 7 周等我",
    "教程当字典，不当电视剧", "卡住 20 分钟，只求一个提示", "周日空白重建，雷打不动",
  ];
  const [li, setLi] = useState(0);
  const [jumpKey, setJumpKey] = useState(0);
  const week = pet.planDayIndex < 0 ? 0 : Math.min(12, Math.floor(pet.planDayIndex / 7) + 1);
  const [roadIdx, setRoadIdx] = useState(0);
  const road = ROAD[roadIdx] ?? ROAD[0]!;

  return (
    <div>
      <FestivalBanner today={pet.today} />
      <section className="fx-spotlight grid items-center gap-6 rounded-[28px] pb-4 pt-8 sm:grid-cols-[1.15fr_.85fr]" {...spotlightProps()}>
        <div>
          <span className="chip" style={{ background: "var(--red-soft)", color: "var(--red)" }}>
            Python + AI 应用开发 · 正在准备实习
          </span>
          <h1 className="mt-3 font-display text-[40px] leading-[1.15] sm:text-[52px]">
            你好，我是 <span className="text-[var(--red)]">zoyare</span>
          </h1>
          <p className="mt-2 font-display text-xl text-[var(--navy)]">Hello, Penguin — 一只正在学 AI 的小企鹅</p>
          <p className="mt-3 leading-relaxed text-[var(--dim)]">
            大四学生，专注 <b className="text-[var(--text)]">Python + AI 应用开发</b>。
            我不只看教程——每个知识点都关掉教程独立重写，再改一个需求变式，把学习过程做成
            <b className="text-[var(--text)]">能演示、能讲清原理的项目</b>。
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Magnetic><button type="button" className="btn-red" onClick={() => go("projects")}>看我的项目 →</button></Magnetic>
            <button type="button" className="btn-ghost" onClick={() => go("log")}>看学习日志</button>
          </div>
          <div className="mt-6 flex gap-6">
            {([[<CountUp key="n" value={12} suffix=" 周" />, "系统学习计划"], ["3–5 小时", "每天投入"], ["12 月 28 日", "正式开工"]] as const).map(([v, l]) => (
              <div key={l}>
                <div className="font-round text-[22px] font-bold">{v}</div>
                <div className="text-[13px] font-bold text-[var(--dim)]">{l}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[340px]">
          <div className="hero-penguin-shadow absolute inset-x-6 bottom-2 h-16 rounded-[50%] bg-[var(--ice-soft)]" aria-hidden />
          <button type="button" aria-label="点一点大企鹅，它会跳起来转圈并换一句话"
            className="hero-penguin relative block w-full cursor-pointer select-none"
            onClick={() => {
              const next = (li + 1) % lines.length;
              setLi(next);
              setHeroLine(lines[next] ?? lines[0]!);
              setJumpKey((k) => k + 1);
            }}>
            <span className="hero-penguin-stage relative mx-auto block w-[86%]">
              <span className="hero-penguin-float relative block">
                <span key={jumpKey} className={`relative block ${jumpKey > 0 ? "hero-penguin-jump" : ""}`}>
                  <img decoding="async" fetchPriority="high" width={340} height={340} src={penguinMain.src} alt="可爱的小企鹅形象" draggable={false}
                    className="block w-full object-contain drop-shadow-[0_14px_18px_rgba(34,49,64,.22)]" />
                  <OutfitOverlay outfit={state.pet.outfit} size={260} />
                  <span className="hero-penguin-eyelid hero-penguin-eyelid-left" aria-hidden />
                  <span className="hero-penguin-eyelid hero-penguin-eyelid-right" aria-hidden />
                </span>
              </span>
              {([
                ["2%", "16%", 20, "var(--amber)", "0s"],
                ["90%", "10%", 24, "var(--pink)", ".7s"],
                ["97%", "42%", 16, "var(--amber)", "1.3s"],
                ["0%", "58%", 15, "var(--ice)", ".4s"],
                ["88%", "76%", 18, "var(--amber)", "1s"],
                ["6%", "84%", 14, "var(--pink)", "1.6s"],
              ] as const).map(([left, top, size, color, delay], i) => (
                <span key={i} aria-hidden className="hero-sparkle"
                  style={{ left, top, fontSize: size, color, animationDelay: delay }}>✦</span>
              ))}
              {jumpKey > 0 && (
                <span key={`burst-${jumpKey}`} aria-hidden>
                  {([
                    ["-64px", "-52px", "-40deg", "var(--amber)"],
                    ["-38px", "-78px", "30deg", "var(--pink)"],
                    ["0px", "-88px", "70deg", "var(--red)"],
                    ["42px", "-76px", "-25deg", "var(--ice)"],
                    ["68px", "-46px", "45deg", "var(--amber)"],
                    ["72px", "6px", "-60deg", "var(--pink)"],
                    ["-74px", "4px", "55deg", "var(--ice)"],
                    ["0px", "34px", "20deg", "var(--amber)"],
                  ] as const).map(([dx, dy, rot, color], i) => (
                    <span key={i} className="pet-burst"
                      style={{ background: color, ["--dx" as string]: dx, ["--dy" as string]: dy, ["--rot" as string]: rot }} />
                  ))}
                </span>
              )}
            </span>
          </button>
          <div key={li} aria-live="polite"
            className="hero-line-pop relative mx-auto -mt-2 w-max max-w-full rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-center text-sm font-extrabold shadow-[var(--shadow-sm)]">
            {heroLine}
          </div>
          <div className="relative z-[2] mt-3 flex flex-wrap justify-center gap-1.5">
            <span className="chip">FastAPI · 正在攻克 · 第 1 周</span>
            <span className="chip">RAG 知识库 · 主项目 · 第 7–9 周</span>
            <span className="chip">C++ 算法 · 每天 1 道</span>
          </div>
          <HeartsButton state={state} />
        </div>
      </section>

      <SectionTitle title="最近在忙什么" sub="项目、笔记、进度，一眼看完" />
      <div className="fx-bento">
        <button type="button" onClick={() => go("projects")} className="card fx-gradient p-4 text-left">
          <span className="chip" style={{ background: "var(--amber-soft)" }}>正在孵化中</span>
          <h3 className="mt-2 font-display text-xl">AI 学习任务管理器</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            输入一个学习目标，AI 自动拆成任务并保存。12 月 28 日开工，第一周就要做出能演示的完整流程。
          </p>
          <div className="mt-2 flex gap-1.5"><span className="chip">Python</span><span className="chip">FastAPI</span></div>
          <span className="mt-2 block font-extrabold text-[var(--red)]">去看看 →</span>
        </button>
        <button type="button" onClick={() => go("log")} className="card p-4 text-left">
          <span className="chip" style={{ background: "var(--ice-soft)" }}>第一篇 · 12 月 28 日</span>
          <h3 className="mt-2 font-display text-xl">函数、列表、字典与 JSON</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            学习日志从开工第一天开始记：知识点、易错点、自测问题，还有「今天能独立写什么」。
          </p>
          <div className="mt-2 flex gap-1.5"><span className="chip">Python</span><span className="chip">学习日志</span></div>
          <span className="mt-2 block font-extrabold text-[var(--red)]">去看看 →</span>
        </button>
        <div className="card p-4">
          <span className="chip" style={{ background: "var(--green-soft)" }}>12 周计划 · {pet.planDayIndex < 0 ? "即将开工" : "进行中"}</span>
          <h3 className="mt-2 font-display text-xl">走到哪一周了？</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            2026 年 12 月 28 日到 2027 年 3 月 21 日，从 Python 工程化一路走到 RAG 主项目和实习投递。
          </p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-round text-2xl font-bold">第 <CountUp value={week} /> / 12 周</span>
            <span className="text-sm font-bold text-[var(--dim)]">
              {pet.planDayIndex < 0 ? "蓄势待发" : `已打卡 ${pet.totalCheckins} 天`}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]">
            <div className="h-full rounded-full bg-[var(--green)] transition-all"
              style={{ width: `${Math.max(0, Math.min(100, ((pet.planDayIndex + 1) / PLAN_DAYS) * 100))}%` }} />
          </div>
        </div>
      </div>

      <SectionTitle title="学习路线 · 五大模块" sub="核心语法 → AI应用 → 爬虫 → 数据分析 → Web，点任意模块看学什么、产出什么" />
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="学习路线五大模块">
        {ROAD.map((r, i) => (
          <button key={r.wk} type="button" role="tab" aria-selected={roadIdx === i}
            onClick={() => setRoadIdx(i)}
            className={`flex items-center gap-2 rounded-2xl border-[1.5px] px-3 py-2 text-left ${
              roadIdx === i ? "border-[var(--red)] bg-[var(--red-soft)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-round text-[13px] font-bold ${
              roadIdx === i ? "bg-[var(--red)] text-white" : "bg-[var(--ice-soft)]"}`}>{r.wk}</span>
            <span className="leading-tight">
              <b className="block text-sm">{r.title}</b>
              <span className="text-[12px] font-bold text-[var(--dim)]">{r.sub}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="card fx-gradient mt-3 p-5">
        <div className="text-[13px] font-extrabold text-[var(--red)]">{road.when}</div>
        <h3 className="mt-1 font-display text-[22px]">{road.title} · {road.sub}</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <h4 className="font-extrabold">学什么</h4>
            <ul className="mt-1.5 space-y-1 text-[15px] leading-relaxed text-[var(--dim)]">
              {road.learn.map((x) => <li key={x}>· {x}</li>)}
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold">产出什么</h4>
            <ul className="mt-1.5 space-y-1 text-[15px] leading-relaxed text-[var(--dim)]">
              {road.out.map((x) => <li key={x}>· {x}</li>)}
            </ul>
          </div>
        </div>
      </div>

      <SectionTitle title="进度与倒计时" sub="真实打卡算出来的进度，不预填" />
      <ProgressViz state={state} />
      <CountdownCard state={state} />
      <MoodDiary state={state} />

      <SectionTitle title="我的学习方法" sub="跟着教程敲完 ≠ 会写。所以每个知识点都过三遍" />
      <div className="grid gap-3 sm:grid-cols-3">
        {([
          ["1", "跟敲理解", "跟着教程写，但每写一段先猜它要做什么、输出是什么，再运行验证。猜错的地方，就是没真懂的地方。", "先预测，再运行"],
          ["2", "关掉重写", "关掉视频和原代码，只看需求，从空白文件重新实现。卡住超过 20 分钟，才看一个提示，不抄完整答案。", "空白文件见真章"],
          ["3", "改变需求", "给原功能加一个变化：参数校验、异常处理、保存到数据库……能改出来，才说明开始掌握。", "能变通，才算会"],
        ] as const).map(([n, t, d, tag], i) => (
          <Reveal key={n} index={i}><div className="card h-full p-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--red)] font-round text-lg font-bold text-white">{n}</span>
            <h3 className="mt-2 font-display text-xl">{t}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{d}</p>
            <span className="chip mt-2.5">{tag}</span>
          </div></Reveal>
        ))}
      </div>

      <SectionTitle title="企鹅的一天" sub="开工后每天 3–5 小时，固定五步，不跳步" />
      <div className="card divide-y divide-[var(--border)]">
        {([
          ["30 分钟", "热身", "空白重写昨天", "不看昨天的代码，重写昨天的核心功能。写不出来的地方，就是今天要补的洞。"],
          ["约 60 分钟", "输入", "只学今天需要的", "教程只挑对应章节看，控制在一小时内。看代码前先猜作用和输出，再运行验证。"],
          ["60–90 分钟", "主菜", "关掉教程独立实现", "只看需求，从空白文件写出来。这一段占的时间最长，因为它最重要。"],
          ["45–60 分钟", "加练", "需求变式", "给刚写完的功能加一个变化：校验、异常、排序、持久化……证明不是只会复刻。"],
          ["30–45 分钟", "收尾", "C++ 算法 + 复盘", "每天 1 道题，先写思路再写代码；最后记录「今天能独立写什么、卡在哪里」，整理成学习日志。"],
        ] as const).map(([time, step, t, d]) => (
          <div key={step} className="flex gap-3 p-4">
            <span className="chip h-fit shrink-0" style={{ background: "var(--amber-soft)" }}>{time}</span>
            <div>
              <b>{step} · {t}</b>
              <p className="text-sm leading-relaxed text-[var(--dim)]">{d}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 rounded-2xl bg-[var(--ice-soft)] px-4 py-3 text-sm font-bold">
        卡住规则：先读报错、查文档；超过 20 分钟只求一个提示，不直接抄完整答案。
      </p>

      <SectionTitle title="里程碑墙" sub="十二周里五个要打勾的节点" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {([
          ["12 月 28 日", "正式开工", "第一行代码：命令行版学习任务管理器，数据存进 JSON。"],
          ["1 月 3 日", "第一次空白重建", "90 分钟在空白文件夹重建第一周的核心接口，列出薄弱点。"],
          ["1 月 10 日", "两周验收", "AI 小应用能演示、代码上 GitHub、README 完整，C++ 约 12 道题。"],
          ["第 7–9 周", "RAG 主项目", "知识库问答：上传文档、提问、带引用回答，练效果评估。"],
          ["3 月 21 日", "简历与投递", "两个项目写进简历，开始投递 AI 应用开发相关实习。"],
        ] as const).map(([when, t, d], i) => (
          <Reveal key={t} index={i}><div className={`card h-full p-4 ${i === 0 ? "fx-gradient" : ""}`}>
            <span className="text-[13px] font-extrabold text-[var(--red)]">{when}</span>
            <h3 className="mt-1 font-display text-xl">{t}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{d}</p>
          </div></Reveal>
        ))}
      </div>
    </div>
  );
}

/* ================= GitHub 动态（功能 3/6） ================= */
interface GhRepo { name: string; description: string; language: string; stars: number; forks: number; updatedAt: string; url: string }
interface GhEvent { type: string; repo: string; summary: string; createdAt: string; url: string }
interface GhData { repos: GhRepo[]; events: GhEvent[]; fetchedAt: string; source: string; stale: boolean;
  contributions?: { days: { date: string; count: number; level: number }[]; total: number; activeDays: number } }

function GithubActivity() {
  const q = useQuery({
    queryKey: ["github-activity"],
    queryFn: async (): Promise<GhData> => {
      const res = await fetch("/api/github");
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error("github fetch failed");
      return data.data as GhData;
    },
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const d = q.data;
  return (
    <div className="card mt-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-[22px]">🐙 GitHub 动态</h2>
        <span className="chip" style={{ background: "var(--ice-soft)" }}>@zoyare · 自动同步</span>
        {d?.stale && <span className="chip" style={{ background: "var(--amber-soft)" }}>GitHub 暂时连不上，展示上次同步</span>}
        {d?.fetchedAt && !d.stale && (
          <span className="text-xs font-bold text-[var(--dim)]">
            同步于 {new Date(d.fetchedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
      </div>
      {q.isLoading && <p className="mt-3 font-bold text-[var(--dim)]">Pengu 正在翻 GitHub…🐧</p>}
      {q.isError && (
        <p className="mt-3 font-bold text-[var(--dim)]">
          GitHub 动态暂时拉不到，先看下面的项目卡，或直接去
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="text-[var(--red)]"> github.com/zoyare ↗</a>
        </p>
      )}
      {d?.contributions && d.contributions.days.length > 0 && (
        <div className="mt-4">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h3 className="font-display text-lg">🧱 GitHub 贡献墙</h3>
            <span className="text-sm font-bold text-[var(--dim)]">过去一年 {d.contributions.total} 次贡献 · 活跃 {d.contributions.activeDays} 天</span>
          </div>
          <div className="mt-2 overflow-x-auto pb-1">
            <div role="img" aria-label={`GitHub 贡献墙，过去一年 ${d.contributions.total} 次贡献，活跃 ${d.contributions.activeDays} 天`}
              className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
              {Array.from({ length: new Date(`${d.contributions.days[0].date}T00:00:00Z`).getUTCDay() }, (_, i) => (
                <span key={`pad-${i}`} className="h-[11px] w-[11px]" />
              ))}
              {d.contributions.days.map((day) => (
                <span key={day.date} title={`${day.date} · ${day.count} 次贡献`}
                  className="h-[11px] w-[11px] rounded-[3px]"
                  style={{ background: ["var(--surface2)", "#9be9a8", "#40c463", "#30a14e", "#216e39"][day.level] ?? "var(--surface2)" }} />
              ))}
            </div>
          </div>
          <p className="mt-1 text-[12px] font-bold text-[var(--dim)]">少 → 多 · 数据来自 GitHub 公开贡献日历，服务端缓存 1 小时</p>
        </div>
      )}
      {d && d.repos.length > 0 && (
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {d.repos.map((r) => (
            <a key={r.name} href={r.url} target="_blank" rel="noopener noreferrer"
              className="rounded-2xl border border-[var(--border)] bg-[var(--ice-soft)] p-3.5 transition active:scale-[0.98]">
              <div className="flex items-center justify-between gap-2">
                <b className="truncate">{r.name}</b>
                <span className="shrink-0 text-xs font-extrabold text-[var(--dim)]">★ {r.stars} · ⑂ {r.forks}</span>
              </div>
              {r.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[var(--dim)]">{r.description}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {r.language && <span className="chip">{r.language}</span>}
                {r.updatedAt && (
                  <span className="chip">更新 {new Date(r.updatedAt).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" })}</span>
                )}
              </div>
            </a>
          ))}
        </div>
      )}
      {d && d.events.length > 0 && (
        <>
          <h3 className="mt-4 font-display text-lg">最近活动</h3>
          <ul className="mt-1.5 space-y-1.5">
            {d.events.map((e, i) => (
              <li key={`${e.createdAt}-${i}`} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="chip shrink-0">
                  {new Date(e.createdAt).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric" })}
                </span>
                <a href={e.url} target="_blank" rel="noopener noreferrer" className="font-extrabold text-[var(--red)]">
                  {e.repo.replace("zoyare/", "")}
                </a>
                <span className="font-bold text-[var(--dim)]">{e.summary}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* ================= Projects ================= */

const PROJECT_DETAILS = [
  { id: "hello-penguin", name: "Hello, Penguin", status: "已上线", emoji: "🐧",
    intro: "我的个人网站 + 宠物小企鹅 Pengu：学习日志、打卡热力图、成就徽章、错题卡点本、河南队赛程、访客留言板，Pengu 是能读我笔记的知识库小助手。云端版与正式版共用 Supabase 一份数据，访客只读、主人 PIN 解锁。",
    stack: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Supabase", "Vercel", "DeepSeek API"],
    links: [["正式版网站", "https://www.hellopengu.bond"], ["GitHub 仓库", "https://github.com/zoyare/hello-penguin"]],
    highlights: ["乐观更新：喂食陪玩点击即时反馈，失败自动回滚", "安全版数据层：服务端密钥、RLS、每日快照备份", "PWA + SEO + 中英文 + 访问统计"] },
  { id: "ai-task", name: "AI 学习任务管理器", status: "12 月 28 日开工", emoji: "🥚",
    intro: "第一个 AI 小应用：大目标交给大模型拆解成可执行任务，保存、查看、标记完成。从命令行长成 FastAPI 服务，12 周计划前两周的主线项目。",
    stack: ["Python", "FastAPI", "Pydantic", "大模型 API", "SQLite"],
    links: [["GitHub 主页", "https://github.com/zoyare"]],
    highlights: ["结构化输出校验", "空白重写验收"] },
  { id: "rag", name: "RAG 知识库问答", status: "计划中 · 第 7–9 周", emoji: "📚",
    intro: "12 周主项目：上传文档、提问、返回答案并附引用来源，重点练文档切分、向量检索与减少幻觉。",
    stack: ["Embedding", "向量数据库", "检索与重排"],
    links: [["GitHub 主页", "https://github.com/zoyare"]],
    highlights: ["引用来源可溯源", "答错记录驱动优化"] },
] as const;

const SEARCH_PROJECTS = [
  ...PROJECT_DETAILS,
  { id: "course-project", name: "课程项目", status: "待整理",
    intro: "大学里做过的课程项目会整理到这里：补上背景、我负责的部分和技术选型，挑最能打的一个先放。",
    stack: [] as string[], highlights: [] as string[] },
  { id: "agent-tool", name: "Agent 小工具 + 部署上线", status: "第 10–11 周",
    intro: "给主项目加上 Tool Calling 能力（查数据库 / 调外部 API），再用 Docker 部署，让别人按 README 就能把项目跑起来。",
    stack: ["Tool Calling", "Docker", "部署"], highlights: [] as string[] },
];

function Projects({ detailId, setDetailId }: { detailId: string | null; setDetailId: (id: string | null) => void }) {
  const [openQa, setOpenQa] = useState(0);
  const detail = PROJECT_DETAILS.find((d) => d.id === detailId);
  if (detail) {
    return (
      <div className="pt-8">
        <button type="button" onClick={() => setDetailId(null)} className="btn-ghost active:scale-95">← 返回项目列表</button>
        <div className="card mt-4 p-6">
          <span className="chip">{detail.status}</span>
          <h1 className="mt-2 font-display text-[34px]">{detail.emoji} {detail.name}</h1>
          <p className="mt-2 max-w-2xl leading-relaxed text-[var(--dim)]">{detail.intro}</p>
          <h2 className="mt-5 font-display text-xl">技术栈</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">{detail.stack.map((t) => <span key={t} className="chip">{t}</span>)}</div>
          <h2 className="mt-5 font-display text-xl">亮点</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed text-[var(--dim)]">
            {detail.highlights.map((h) => <li key={h}>{h}</li>)}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            {detail.links.map(([label, href]) => (
              <a key={href + label} href={href} target="_blank" rel="noopener noreferrer" className="btn-red active:scale-95">{label} ↗</a>
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="pt-8">
      <h1 className="font-display text-[34px]">项目孵化园</h1>
      <p className="mt-1 max-w-2xl font-bold leading-relaxed text-[var(--dim)]">
        不堆数量，只做能演示、能讲清原理的。每个项目都写清：为什么做、怎么实现、卡在哪里、学到了什么。
      </p>

      <GithubActivity />


      <div className="card mt-5 p-5">
        <span className="chip" style={{ background: "var(--amber-soft)" }}>正在孵化中 · 12 月 28 日开工</span>
        <h2 className="mt-2 font-display text-[26px]">AI 学习任务管理器</h2>
        <p className="mt-1 leading-relaxed text-[var(--dim)]">
          我的第一个 AI 小应用：把一个大目标交给大模型拆解成可执行的学习任务，再保存、查看、标记完成。从命令行工具一路长成 FastAPI 服务。
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {["Python", "FastAPI", "Pydantic", "大模型 API", "JSON 存储"].map((t) => <span key={t} className="chip">{t}</span>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 font-extrabold">
          {["输入学习目标", "AI 拆分任务", "保存到列表", "查看与完成"].map((s, i, arr) => (
            <span key={s} className="flex items-center gap-2">
              <span className="rounded-xl bg-[var(--ice-soft)] px-3 py-1.5 text-sm">{s}</span>
              {i < arr.length - 1 && <span className="text-[var(--red)]">→</span>}
            </span>
          ))}
        </div>
        <h3 className="mt-5 font-display text-xl">这个项目打算怎么做？</h3>
        <div className="mt-2 space-y-2 leading-relaxed text-[var(--dim)]">
          <p><b className="text-[var(--text)]">为什么做：</b>把第一周学的函数、类、HTTP、FastAPI 和大模型 API 串成一条完整数据流，而不是散装练习。</p>
          <p><b className="text-[var(--text)]">怎么实现：</b>先写命令行版（任务增删查、JSON 持久化），再重构为类，最后改造成 FastAPI 接口并接入大模型拆任务。</p>
          <p><b className="text-[var(--text)]">验收标准：</b>能现场演示完整流程；能讲清前端请求如何到达后端、后端如何调用模型 API；周日用 90 分钟空白重建核心版。</p>
        </div>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer"
          aria-label="在新窗口打开 zoyare 的 GitHub 主页"
          className="btn-ghost mt-4 active:scale-95">GitHub · @zoyare ↗</a>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <span className="chip">计划中 · 第 7–9 周</span>
          <h3 className="mt-2 font-display text-xl">RAG 知识库问答</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            12 周的主项目：上传文档、提问、返回答案并附引用来源。重点练文档切分、向量检索和减少幻觉——AI 应用开发岗最常问的那一套。
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["Embedding", "向量数据库", "检索与重排"].map((t) => <span key={t} className="chip">{t}</span>)}
          </div>
          <p className="mt-2 text-sm font-bold">目标：能回答「为什么切分文档、为什么用向量检索」</p>
        </div>
        <div className="card p-4" data-search-anchor="project-course-project">
          <span className="chip">待整理</span>
          <h3 className="mt-2 font-display text-xl">课程项目</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            大学里做过的课程项目会整理到这里：补上背景、我负责的部分和技术选型，挑最能打的一个先放。
          </p>
          <p className="mt-2 text-sm font-bold">整理中 · 上线前补齐</p>
        </div>
        <div className="card p-4" data-search-anchor="project-agent-tool">
          <span className="chip">第 10–11 周</span>
          <h3 className="mt-2 font-display text-xl">Agent 小工具 + 部署上线</h3>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            给主项目加上 Tool Calling 能力（查数据库 / 调外部 API），再用 Docker 部署，让别人按 README 就能把项目跑起来。
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["Tool Calling", "Docker", "部署"].map((t) => <span key={t} className="chip">{t}</span>)}
          </div>
        </div>
      </div>


      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROJECT_DETAILS.map((d) => (
          <button key={d.id} type="button" onClick={() => setDetailId(d.id)}
            className="card p-4 text-left transition-transform hover:-translate-y-0.5 active:scale-[0.98]">
            <span className="chip">{d.status}</span>
            <h3 className="mt-2 font-display text-xl">{d.emoji} {d.name}</h3>
            <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[var(--dim)]">{d.intro}</p>
            <span className="mt-2 inline-block text-sm font-extrabold text-[var(--red)]">查看详情 →</span>
          </button>
        ))}
      </div>

      <SectionTitle title="一只蛋的进化路线" sub="AI 学习任务管理器不一次做完——它随前两周的课程一天天长大，每一步都留一个能演示的版本。" />
      <div className="card divide-y divide-[var(--border)]">
        {([
          ["12 月 28 日 · 第 1 天", "命令行小工具", "函数 + 列表/字典，任务增删查，JSON 保存，重启不丢。"],
          ["12 月 29 日", "面向对象重构", "拆成 Task 与 TaskManager 两个类，加上异常处理和模块划分。"],
          ["12 月 31 日", "变成 FastAPI 服务", "GET / POST / PATCH 接口，Pydantic 校验，不存在的任务返回 404。"],
          ["1 月 2 日", "接入大模型", "POST /ai/plan：输入学习目标，AI 拆成任务并保存，失败有兜底。"],
          ["1 月 5–6 日", "结构化输出与流式", "要求模型返回固定 JSON 并校验解析；加超时、耗时记录和流式返回。"],
          ["1 月 7 日", "数据进 SQLite", "任务和 AI 拆分历史都落库，重启服务数据还在，能查某天的记录。"],
          ["1 月 8 日", "演示页面", "最小 HTML 页面用 fetch 调自己的接口：输入目标、生成、标记完成。"],
          ["1 月 9–10 日", "测试与验收", "pytest 覆盖核心接口，README 写全；空白重建 + 3 分钟讲清项目。"],
        ] as const).map(([when, t, d]) => (
          <div key={t} className="flex gap-3 p-4">
            <span className="chip h-fit shrink-0">{when}</span>
            <div><b>{t}</b><p className="text-sm leading-relaxed text-[var(--dim)]">{d}</p></div>
          </div>
        ))}
      </div>

      <SectionTitle title="面试追问预演" sub="项目做完之后，这些问题要能当场答上来——先把题目钉在这里" />
      <div className="space-y-2.5">
        {([
          ["前端的请求是怎么到达后端、再调用到大模型的？",
           "验收时要能画出整条链路：页面 fetch → FastAPI 路由 → 参数校验 → 业务逻辑 → 模型 API → 结构化解析 → 存入数据库 → 返回 JSON，并说清每一步失败时怎么处理。"],
          ["模型返回的格式不稳定怎么办？",
           "计划里的做法：Prompt 要求返回固定格式的任务列表（标题 + 预计分钟数），后端解析并校验，格式不对时重试或返回友好错误，绝不让脏数据进任务列表。"],
          ["为什么 RAG 要切分文档？为什么用向量检索？",
           "这是第 7–9 周主项目的核心题。做项目时要结合自己的切分策略和检索效果来答，并拿出测试问题与答错记录证明优化过程，而不是背概念。"],
          ["这个项目你独立写了多少？",
           "每个功能都过了「关掉教程空白重写 + 需求变式」，每周日还有 90 分钟空白重建。学习日志和 Git 提交记录就是证据，面试时可以直接打开看。"],
        ] as const).map(([q, a], i) => (
          <div key={q} className="card overflow-hidden">
            <button type="button" aria-expanded={openQa === i}
              onClick={() => setOpenQa(openQa === i ? -1 : i)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left font-extrabold">
              {q}
              <span className="text-[var(--red)]">{openQa === i ? "−" : "+"}</span>
            </button>
            {openQa === i && <p className="px-4 pb-4 leading-relaxed text-[var(--dim)]">{a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}


/* ================= 每周学习海报 ================= */
function WeeklyPoster({ state }: { state: State }) {
  const [busy, setBusy] = useState(false);
  const stats = weekStats({
    today: state.pet.today, checkins: state.checkins, logs: state.logs,
    badges: state.badges, coins: state.pet.coins, streak: state.pet.streak, level: state.pet.level,
  });
  const download = async () => {
    setBusy(true);
    try {
      const c = document.createElement("canvas");
      c.width = 1080; c.height = 1350;
      const x = c.getContext("2d")!;
      const g = x.createLinearGradient(0, 0, 0, 1350);
      g.addColorStop(0, "#e3f1f8"); g.addColorStop(1, "#ffffff");
      x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
      x.fillStyle = "#2b3a4a"; x.textAlign = "center";
      x.font = "900 72px 'Noto Sans SC', sans-serif";
      x.fillText("本周学习海报", 540, 150);
      x.font = "700 40px 'Noto Sans SC', sans-serif"; x.fillStyle = "#5f7183";
      x.fillText(`${stats.start} — ${stats.end}`, 540, 220);
      const img = new Image();
      img.src = penguinMain.src;
      await img.decode().catch(() => undefined);
      x.drawImage(img, 390, 260, 300, 300);
      const rows: [string, string][] = [
        ["打卡", `${stats.checkinDays} 天`], ["学习日志", `${stats.logCount} 篇`],
        ["连续打卡", `${stats.streak} 天`], ["成就徽章", `${stats.badgesUnlocked} 枚`],
        ["金币", `${stats.coins}`], ["Pengu 等级", `Lv.${stats.level}`],
      ];
      rows.forEach(([k, v], i) => {
        const cx = 290 + (i % 2) * 500, cy = 680 + Math.floor(i / 2) * 150;
        x.fillStyle = "#ffffff";
        x.beginPath(); x.roundRect(cx - 210, cy - 62, 420, 124, 28); x.fill();
        x.fillStyle = "#5f7183"; x.font = "700 34px 'Noto Sans SC', sans-serif";
        x.fillText(k, cx, cy - 8);
        x.fillStyle = "#df3a35"; x.font = "900 52px 'Noto Sans SC', sans-serif";
        x.fillText(v, cx, cy + 48);
      });
      // 长标题按画布宽度截断，避免下载图文字溢出海报
      const fit = (text: string, maxWidth: number) => {
        let t = text;
        while (t.length > 1 && x.measureText(t).width > maxWidth) t = t.slice(0, -1);
        return t === text ? t : `${t}…`;
      };
      x.fillStyle = "#2b3a4a"; x.font = "700 36px 'Noto Sans SC', sans-serif";
      const titles = stats.logTitles.length ? stats.logTitles.map((t) => `《${t}》`).join(" ") : "这周还没写日志，下周补上";
      x.fillText(fit(titles, 940), 540, 1180);
      if (stats.badgesThisWeek.length) {
        x.fillStyle = "#f59e2c";
        x.fillText(fit(`新徽章：${stats.badgesThisWeek.join("、")}`, 940), 540, 1245);
      }
      x.fillStyle = "#5f7183"; x.font = "700 32px 'Noto Sans SC', sans-serif";
      x.fillText("Hello, Penguin · zoyare", 540, 1310);
      const a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = `hello-penguin-week-${stats.end}.png`;
      a.click();
    } finally { setBusy(false); }
  };
  const md = (d: string) => `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日`;
  const previewRows: [string, string][] = [
    ["本周打卡", `${stats.checkinDays} / 7 天`],
    ["连续坚持", `${stats.streak} 天`],
    ["本周日志", `${stats.logCount} 篇`],
    ["成就徽章", `${stats.badgesUnlocked} 枚`],
    ["金币", `${stats.coins}`],
    ["Pengu 等级", `Lv.${stats.level}`],
  ];
  const share = async () => {
    const text = `本周学习海报 ${md(stats.start)} — ${md(stats.end)}：打卡 ${stats.checkinDays}/7 天，日志 ${stats.logCount} 篇，徽章 ${stats.badgesUnlocked} 枚。Hello, Penguin · zoyare`;
    if (navigator.share) {
      await navigator.share({ title: "本周学习海报", text, url: window.location.href }).catch(() => undefined);
    } else {
      await copyText(text);
    }
  };
  return (
    <section className="card mt-5 min-w-0 overflow-hidden p-5" aria-label="每周学习海报">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="min-w-0 w-full flex-1 sm:w-auto">
          <h2 className="font-display text-[22px]">每周学习海报</h2>
          <p className="text-sm font-bold leading-relaxed text-[var(--dim)]">
            自动汇总本周（{md(stats.start)} — {md(stats.end)}）的打卡、日志、徽章和金币，生成一张企鹅风分享图。数据都是真实记录，海报随打卡实时更新。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={download} disabled={busy} className="btn-red active:scale-95 disabled:opacity-50">
            {busy ? "生成中…" : "⬇ 下载海报"}
          </button>
          <button type="button" onClick={share} className="btn-ghost active:scale-95">分享</button>
        </div>
      </div>
      {/* 海报预览：统计区横排网格在海报内，桌面/手机都不挤成竖排、不溢出 */}
      <div className="mt-4 min-w-0 overflow-hidden rounded-[22px] border border-[var(--border)] bg-gradient-to-b from-[#e3f1f8] to-white text-[#223140]">
        <div className="h-2 bg-gradient-to-r from-[#f59e2c] via-[#df3a35] to-[#df3a35]" />
        <div className="min-w-0 px-4 py-6 text-center sm:px-8 sm:py-8">
          <h3 className="font-display text-4xl leading-tight sm:text-5xl">本周学习海报</h3>
          <p className="mt-2 text-base font-extrabold text-[#5f7183] sm:text-xl">
            {md(stats.start)} — {md(stats.end)} · zoyare 与 Pengu
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={penguinMain.src} alt="Pengu" className="mx-auto mt-4 w-40 max-w-full sm:w-56" loading="lazy" decoding="async" />
          <div className="mx-auto mt-5 grid w-full min-w-0 max-w-2xl grid-cols-2 gap-3 md:grid-cols-3">
            {previewRows.map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-2xl bg-white/85 px-3 py-3 shadow-sm">
                <div className="whitespace-nowrap text-xs font-bold text-[#5f7183] sm:text-sm">{k}</div>
                <div className="mt-1 whitespace-nowrap font-round text-xl font-black text-[#df3a35] sm:text-2xl">{v}</div>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-5 max-w-2xl break-words text-sm font-bold leading-relaxed text-[#5f7183]">
            {stats.logTitles.length ? stats.logTitles.map((t) => `《${t}》`).join(" ") : "这周还没写日志，下周补上"}
          </p>
          {stats.badgesThisWeek.length > 0 && (
            <p className="mx-auto mt-1 max-w-2xl break-words text-sm font-extrabold text-[#b45309]">
              新徽章：{stats.badgesThisWeek.join("、")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/* ================= Study log ================= */
function ProgressViz({ state }: { state: State }) {
  const weeks = weeklyProgress(PLAN_START, state.checkins, state.logs, state.pet.today);
  const overall = overallProgress(weeks);
  const skills = skillRadar({ logs: state.logs, stats: state.stats, badges: state.badges, mistakes: state.mistakes, totalCheckins: state.pet.totalCheckins });
  const cx = 110, cy = 96, R = 68;
  const point = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / skills.length;
    return `${(cx + Math.cos(a) * R * v / 100).toFixed(1)},${(cy + Math.sin(a) * R * v / 100).toFixed(1)}`;
  };
  return (
    <section className="card mt-5 p-5" aria-label="学习进度可视化">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-[22px]">📈 学习进度</h2>
        <span className="text-sm font-bold text-[var(--dim)]">12 周总进度</span>
        <b className="font-round text-2xl text-[var(--red)]">{overall}%</b>
        <span className="text-sm font-bold text-[var(--dim)]">计划内 {weeks.reduce((n, w) => n + w.checkins, 0)} / 84 天 · 累计打卡 {state.pet.totalCheckins} 天 · 连续 {state.pet.streak} 天（开工前打卡不计入 84 天）</span>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100} aria-label="12 周总进度">
        <div className="h-full rounded-full bg-[var(--green)] transition-all" style={{ width: `${overall}%` }} />
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-[1.35fr_1fr]">
        <div>
          <h3 className="font-extrabold">每周完成度（打卡天数 / 7）</h3>
          <div className="mt-3 grid gap-1.5">
            {weeks.map((w) => (
              <div key={w.week} className="flex items-center gap-2 text-[12px] font-bold" title={`第 ${w.week} 周 ${w.start} 至 ${w.end}：打卡 ${w.checkins} 天，日志 ${w.logs} 篇`}>
                <span className="w-8 shrink-0 text-[var(--dim)]">W{w.week}</span>
                <span className="h-3.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
                  <span className="block h-full rounded-full" style={{ width: `${w.percent}%`, background: w.state === "current" ? "var(--red)" : w.state === "missed" ? "var(--amber)" : "var(--green)" }} />
                </span>
                <span className="w-16 shrink-0 text-right text-[var(--dim)]">{w.checkins}/7 · {w.logs} 篇</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-extrabold">技能雷达（活动量估算）</h3>
          <svg viewBox="0 0 220 192" className="mx-auto mt-1 w-full max-w-[280px]" role="img"
            aria-label={`技能雷达：${skills.map((x) => `${x.label} ${x.value}`).join("，")}`}>
            {[25, 50, 75, 100].map((v) => (
              <polygon key={v} points={skills.map((_, i) => point(i, v)).join(" ")} fill="none" stroke="var(--border)" strokeWidth="1" />
            ))}
            <polygon points={skills.map((x, i) => point(i, Math.max(x.value, 3))).join(" ")}
              fill="rgba(217,56,75,.22)" stroke="var(--red)" strokeWidth="2" strokeLinejoin="round" />
            {skills.map((x, i) => {
              const a = -Math.PI / 2 + (i * Math.PI * 2) / skills.length;
              const lx = cx + Math.cos(a) * (R + 18), ly = cy + Math.sin(a) * (R + 14);
              return <text key={x.label} x={lx} y={ly} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--dim)">{x.label} {x.value}</text>;
            })}
          </svg>
          <p className="text-[12px] font-bold leading-relaxed text-[var(--dim)]">
            雷达不是考试分数：六维只按对应主题的真实日志关键词估算活动量，不预填；没有相关日志就是 0。
          </p>
        </div>
      </div>
    </section>
  );
}

const COURSE_STATUS: Record<string, string> = { todo: "未开始", doing: "进行中", done: "已完成", paused: "暂停" };
function CourseWall({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState({ title: "", provider: "", progress: 0, status: "todo", note: "" });
  const saveMut = useMutation({
    mutationFn: () => api.saveCourse({ id: editing ?? undefined, ...form }),
    onSuccess: (r) => { setNotice(r.message); if (r.ok) { setEditing(null); setForm({ title: "", provider: "", progress: 0, status: "todo", note: "" }); invalidate(); } },
    onError: () => setNotice("保存失败，再试一次。"),
  });
  const delMut = useMutation({ mutationFn: (id: number) => api.deleteCourse({ id }),
    onSuccess: (r) => { setNotice(r.message); invalidate(); } });
  const courses = state.courses ?? [];
  const avg = courses.length ? Math.round(courses.reduce((n, c) => n + c.progress, 0) / courses.length) : 0;
  const inputCls = "w-full rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-3 py-2 outline-none focus:border-[var(--red)]";
  return (
    <section className="card mt-5 p-5" aria-label="课程进度墙">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-display text-[22px]">🎓 课程进度墙</h2>
        <span className="text-sm font-bold text-[var(--dim)]">{courses.length} 门课 · 平均进度 {avg}%{state.isOwner ? "" : " · 访客只读"}</span>
      </div>
      {notice && <p role="status" className="mt-2 font-bold text-[var(--red)]">{notice}</p>}
      <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {courses.map((c) => (
          <li key={c.id} data-search-anchor={`course-${c.id}`} className="rounded-2xl border-[1.5px] border-[var(--border)] px-4 py-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <b className="block">{c.title}</b>
                <small className="font-bold text-[var(--dim)]">{c.provider}{c.note ? ` · ${c.note}` : ""}</small>
              </div>
              <span className="chip shrink-0" style={c.status === "done" ? { background: "var(--green-soft)" } : c.status === "doing" ? { background: "var(--amber-soft)" } : undefined}>
                {COURSE_STATUS[c.status] ?? c.status}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={c.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.title} 进度`}>
                <span className="block h-full rounded-full bg-[var(--green)] transition-all" style={{ width: `${c.progress}%` }} />
              </span>
              <b className="font-round">{c.progress}%</b>
            </div>
            {state.isOwner && (
              <span className="mt-2 flex gap-1.5">
                <button type="button" onClick={() => { setEditing(c.id); setForm({ title: c.title, provider: c.provider, progress: c.progress, status: c.status, note: c.note }); }}
                  className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--dim)] active:scale-95">编辑进度</button>
                <button type="button" disabled={delMut.isPending} onClick={() => delMut.mutate(c.id)}
                  className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--red)] active:scale-95">删除</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {state.isOwner && (
        <form className="mt-3 grid gap-2 rounded-2xl bg-[var(--surface2)] p-3 sm:grid-cols-2"
          onSubmit={(e) => { e.preventDefault(); if (form.title.trim()) saveMut.mutate(); }}>
          <input aria-label="课程名称" value={form.title} maxLength={60} placeholder="课程名称" onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
          <input aria-label="课程来源" value={form.provider} maxLength={40} placeholder="来源/老师，如：黑马程序员" onChange={(e) => setForm({ ...form, provider: e.target.value })} className={inputCls} />
          <label className="flex items-center gap-2 font-bold text-[var(--dim)]">
            进度 {form.progress}%
            <input aria-label="课程进度" type="range" min={0} max={100} step={5} value={form.progress}
              onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })} className="flex-1" />
          </label>
          <select aria-label="课程状态" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
            <option value="todo">未开始</option><option value="doing">进行中</option>
            <option value="done">已完成</option><option value="paused">暂停</option>
          </select>
          <input aria-label="课程备注" value={form.note} maxLength={80} placeholder="备注（可空）" onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputCls} />
          <span className="flex gap-2">
            <button type="submit" disabled={saveMut.isPending || !form.title.trim()} className="btn-red disabled:opacity-50">{editing ? "保存修改" : "添加课程"}</button>
            {editing && <button type="button" onClick={() => { setEditing(null); setForm({ title: "", provider: "", progress: 0, status: "todo", note: "" }); }} className="btn-ghost">取消</button>}
          </span>
        </form>
      )}
    </section>
  );
}

function WeeklyReport({ state }: { state: State }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (state.isOwner) setOpen(true); }, [state.isOwner]);
  const [copied, setCopied] = useState(false);
  const report = weeklyReport({
    today: state.pet.today, checkins: state.checkins, logs: state.logs,
    badges: state.badges, stats: state.stats, mistakes: state.mistakes,
    hearts: state.hearts, pet: state.pet, courses: state.courses,
  });
  const copy = async () => {
    const ok = await copyText(report);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 3000);
  };
  return (
    <section className="card mt-5 p-5" aria-label="AI 周报">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-[22px]">🗞️ AI 周报</h2>
        <span className="text-sm font-bold text-[var(--dim)]">最近 7 天真实数据汇总，可复制 Markdown</span>
        <span className="ml-auto flex flex-wrap gap-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-ghost">{open ? "收起" : "预览周报"}</button>
          <button type="button" onClick={copy} className="btn-red">{copied ? "已复制 ✓" : "复制周报"}</button>
        </span>
      </div>
      {open && (
        <pre className="mt-3 max-h-[420px] overflow-auto whitespace-pre-wrap rounded-2xl bg-[var(--surface2)] p-4 text-sm leading-relaxed">{report}</pre>
      )}
    </section>
  );
}

function StudyLog({ state }: { state: State }) {
  const pet = state.pet;
  const checked = useMemo(() => new Set(state.checkins), [state.checkins]);
  const [tag, setTag] = useState("全部");
  const [mode, setMode] = useState<"cards" | "timeline">("cards");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });

  const planDaysDone = state.checkins.filter((d) => d >= PLAN_START && d < addDaysStr(PLAN_START, PLAN_DAYS)).length;

  // merge: real logs replace plan notes of same date
  const logByDate = new Map(state.logs.map((l) => [l.date, l]));
  const items = useMemo(() => {
    const plan = PLAN_NOTES.filter((n) => !logByDate.has(n.date)).map((n) => ({
      key: `plan-${n.date}`, date: n.date, label: n.label, title: n.title,
      body: n.body, tags: n.tags, check: n.check, real: false, id: 0,
    }));
    const real = state.logs.map((l) => ({
      key: `log-${l.id}`, date: l.date, label: dateLabel(l.date), title: l.title,
      body: l.body, tags: l.tags.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      check: l.checkText, real: true, id: l.id,
    }));
    return [...real, ...plan].sort((a, b) => (a.date < b.date ? -1 : 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.logs]);

  const filtered = items.filter((n) =>
    (tag === "全部" || n.tags.includes(tag)) &&
    (!query || `${n.title}${n.body}${n.label}${n.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())));

  const [logNotice, setLogNotice] = useState("");
  const deleteMut = useMutation({
    mutationFn: (id: number) => api.deleteLog({ id }),
    // 乐观删除：点击瞬间卡片消失，失败回滚并提示
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["state"] });
      const snapshot = queryClient.getQueryData<State>(["state"]);
      if (snapshot) {
        queryClient.setQueryData<State>(["state"], {
          ...snapshot, logs: snapshot.logs.filter((l) => l.id !== id),
        });
        setLogNotice("日志已删除。");
      }
      return { snapshot };
    },
    onSuccess: invalidate,
    onError: (_e, _id, ctx) => {
      if (ctx?.snapshot) queryClient.setQueryData<State>(["state"], ctx.snapshot);
      setLogNotice("删除失败了，日志已恢复，再试一次。");
    },
  });

  return (
    <div className="pt-8">
      <h1 className="font-display text-[34px]">学习日志</h1>
      <p className="mt-1 max-w-2xl font-bold leading-relaxed text-[var(--dim)]">
        每天一篇：知识点、独立任务、验收标准。打卡热力图在最上面——坚持了多少天，一眼能看到。
      </p>
      <div className="card mt-5 p-5">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <h2 className="font-display text-[22px]">12 周打卡热力图</h2>
          <span><b className="font-round text-xl">{planDaysDone} 天</b> <span className="text-sm font-bold text-[var(--dim)]">计划内已打卡</span></span>
          <span><b className="font-round text-xl">{pet.totalCheckins} 天</b> <span className="text-sm font-bold text-[var(--dim)]">累计打卡（连续 {pet.streak} 天，开工前不计入 84 天）</span></span>
          <span><b className="font-round text-xl">84 天</b> <span className="text-sm font-bold text-[var(--dim)]">计划周期</span></span>
          <span><b className="font-round text-xl">6 + 1</b> <span className="text-sm font-bold text-[var(--dim)]">每周学习 + 复盘</span></span>
          <span className="ml-auto text-sm font-bold text-[var(--dim)]">2026.12.28 — 2027.03.21</span>
        </div>
        <div className="mt-4 pb-1">
          <div role="img" aria-label={`12 周打卡热力图，计划内已打卡 ${planDaysDone} 天，累计打卡 ${pet.totalCheckins} 天，连续 ${pet.streak} 天，开工前打卡不计入 84 天`}
            className="flex gap-1 sm:gap-1.5">
            {Array.from({ length: 12 }, (_, w) => (
              <div key={w} className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-1.5">
                {Array.from({ length: 7 }, (_, d) => {
                  const date = addDaysStr(PLAN_START, w * 7 + d);
                  const done = checked.has(date);
                  const missed = !done && date < pet.today;
                  const rest = d === 6;
                  return (
                    <div key={date}
                      title={`${dateLabel(date)}${done ? " · 已打卡 ✓" : missed ? " · 没打卡，企鹅生气了" : rest ? " · 复盘日" : " · 待打卡"}`}
                      className="flex aspect-square items-center justify-center rounded-[5px] text-[10px] font-bold sm:rounded-[7px] sm:text-[11px]"
                      style={{
                        background: done ? "var(--green)" : missed ? "var(--red-soft)" : rest ? "var(--ice-soft)" : "var(--surface2)",
                        color: done ? "#fff" : missed ? "var(--red)" : "var(--dim)",
                        outline: date === pet.today ? "2px solid var(--red)" : undefined,
                      }}>
                      {done ? "✓" : missed ? "✕" : ""}
                    </div>
                  );
                })}
                <span className="text-center text-[9px] font-extrabold text-[var(--dim)] sm:text-[11px]">W{w + 1}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-bold text-[var(--dim)]">
          <span><i className="mr-1 inline-block h-3 w-3 rounded bg-[var(--surface2)] align-[-2px]" />待打卡</span>
          <span><i className="mr-1 inline-block h-3 w-3 rounded bg-[var(--green)] align-[-2px]" />已完成</span>
          <span><i className="mr-1 inline-block h-3 w-3 rounded bg-[var(--red-soft)] align-[-2px]" />没打卡（企鹅生气）</span>
          <span><i className="mr-1 inline-block h-3 w-3 rounded bg-[var(--ice-soft)] align-[-2px]" />周日复盘 / 休息</span>
        </div>
      </div>

      <WeeklyPoster state={state} />
      <WeeklyReport state={state} />
      <CourseWall state={state} />
      <Mistakes state={state} />

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {["全部", "Python", "FastAPI", "AI", "C++ 算法", "复盘"].map((t) => (
          <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-extrabold ${tag === t ? "bg-[var(--red)] text-white" : "bg-[var(--surface)] text-[var(--dim)] border-[1.5px] border-[var(--border)]"}`}>
            {t}
          </button>
        ))}
        <span className="relative min-w-[150px] flex-1 sm:max-w-[240px]">
          <input type="search" aria-label="搜索学习日志" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索学习日志：标题 / 标签 / 内容…"
            className="w-full rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 pr-9 outline-none focus:border-[var(--red)]" />
          {query && (
            <button type="button" aria-label="清除搜索" onClick={() => setQuery("")}
              className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--surface2)] text-[13px] font-extrabold text-[var(--dim)] active:scale-95">
              ✕
            </button>
          )}
        </span>
        <a href="/rss.xml" target="_blank" rel="noreferrer"
          className="rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-extrabold text-[var(--dim)] active:scale-95">
          RSS 订阅
        </a>
        <button type="button" aria-label="复制 RSS 订阅链接"
          onClick={() => { void copyText(`${window.location.origin}/rss.xml`); }}
          className="rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-extrabold text-[var(--dim)] active:scale-95">
          复制 RSS 链接
        </button>
        {(query || tag !== "全部") && (
          <span role="status" className="text-sm font-bold text-[var(--dim)]">找到 {filtered.length} 篇</span>
        )}
        <div className="ml-auto flex rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-0.5">
          {([["cards", "卡片"], ["timeline", "时间线"]] as const).map(([m, l]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
              className={`rounded-full px-3.5 py-1 text-sm font-extrabold ${mode === m ? "bg-[var(--navy)] text-white" : "text-[var(--dim)]"}`}>
              {l}
            </button>
          ))}
        </div>
        {state.isOwner ? (
          <button type="button" className="btn-red !px-4 !py-2 text-sm"
            onClick={() => { setEditing(null); setShowForm((s) => !s); }}>
            {showForm ? "收起" : "＋ 写日志"}
          </button>
        ) : (
          <button type="button" className="btn-ghost !px-4 !py-2 text-sm"
            onClick={() => window.dispatchEvent(new Event("pet-unlock-request"))}>
            🔒 主人解锁后写日志
          </button>
        )}
      </div>

      {showForm && (
        <LogForm
          key={editing ?? "new"}
          initial={editing ? state.logs.find((l) => l.id === editing) : undefined}
          today={pet.today}
          onDone={() => { setShowForm(false); setEditing(null); invalidate(); }}
        />
      )}

      {logNotice && (
        <p role="status" className="mt-3 rounded-2xl bg-[var(--ice-soft)] px-3 py-2.5 text-sm font-bold">{logNotice}</p>
      )}
      <p className="mt-4 font-bold leading-relaxed text-[var(--dim)]">
        下面是<b className="text-[var(--text)]">前两周的计划</b>（12 月 28 日开工，共 14 天）——每天学完，对应卡片就会换成当天的真实笔记，附验收结果。
      </p>

      {filtered.length === 0 ? (
        <div className="card mt-3 p-6 text-center font-bold text-[var(--dim)]">
          没找到匹配的笔记——换个关键词，或者开工后慢慢填。
        </div>
      ) : mode === "cards" ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {filtered.map((n) => (
            <NoteCard key={n.key} n={n}
              onEdit={n.real && state.isOwner ? () => { setEditing(n.id); setShowForm(true); } : undefined}
              onDelete={n.real && state.isOwner ? () => deleteMut.mutate(n.id) : undefined} />
          ))}
        </div>
      ) : (
        <div className="relative mt-3 space-y-3 border-l-[3px] border-[var(--ice)] pl-5">
          {filtered.map((n) => (
            <div key={n.key} className="relative">
              <span className="absolute -left-[29px] top-5 h-3.5 w-3.5 rounded-full border-[3px] border-[var(--bg)] bg-[var(--red)]" aria-hidden />
              <NoteCard n={n}
                onEdit={n.real && state.isOwner ? () => { setEditing(n.id); setShowForm(true); } : undefined}
                onDelete={n.real && state.isOwner ? () => deleteMut.mutate(n.id) : undefined} />
            </div>
          ))}
        </div>
      )}

      <SectionTitle title="每篇笔记长什么样" sub="固定四块，写完才算打卡" />
      <div className="card p-5">
        <h3 className="font-display text-xl">企鹅笔记模板</h3>
        <p className="mt-1 leading-relaxed text-[var(--dim)]">
          不抄教程目录，只记自己真正过了一遍的东西。四个问题答不上来，说明今天还没学会。
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {([
            ["今日知识点", "用自己的话写，不超过五条。写不出来 = 没懂。"],
            ["独立任务与变式", "今天空白写出了什么，变式改了哪里，代码链接附上。"],
            ["易错点与卡点", "报错长什么样、怎么定位的、下次怎么避免。"],
            ["自测问题", "给明天的自己留一道题：空白重写时先答它。"],
          ] as const).map(([t, d]) => (
            <div key={t} className="rounded-2xl bg-[var(--surface2)] p-3.5">
              <b>{t}</b>
              <p className="text-sm leading-relaxed text-[var(--dim)]">{d}</p>
            </div>
          ))}
        </div>
      </div>


      <SectionTitle title="企鹅书架" sub="正在用的学习资源——教程当字典，不从头刷到尾" />
      <div className="grid gap-3 sm:grid-cols-2">
        {RESOURCES.map((r) => (
          <a key={r.title} href={r.url} target="_blank" rel="noreferrer" className="card block p-4">
            <span className="chip">{r.kind}</span>
            <h3 className="mt-2 font-extrabold leading-snug">{r.title} <span className="text-[var(--red)]">↗</span></h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{r.desc}</p>
          </a>
        ))}
      </div>
    </div>
  );
}

/* ================= 错题卡点本（功能 4/6） ================= */
function Mistakes({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<State["mistakes"][number] | null>(null);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [solution, setSolution] = useState("");
  const [tags, setTags] = useState("");
  const [notice, setNotice] = useState("");
  const open = state.mistakes.filter((m) => m.status === "open");
  const inputCls = "w-full rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-3 py-2 outline-none focus:border-[var(--red)]";
  const saveMut = useMutation({
    mutationFn: async () => editing
      ? api.updateMistake({ ...editing, title: title.trim(), detail, solution, tags })
      : api.addMistake({ title: title.trim(), detail, solution, tags }),
    onSuccess: () => { setShowForm(false); setEditing(null); setTitle(""); setDetail(""); setSolution(""); setTags(""); setNotice("卡点已记下，Pengu 会提醒你复习 🐧"); invalidate(); },
    onError: () => setNotice("保存失败了，内容还在表单里，再试一次。"),
  });
  const reviewMut = useMutation({
    mutationFn: (v: { id: number; resolved: boolean }) => api.reviewMistake(v),
    onSuccess: (_d, v) => { setNotice(v.resolved ? "太棒了，这个卡点解决啦 🏅" : "复习已记录，Pengu 给你点赞 🐧"); invalidate(); },
    onError: () => setNotice("操作失败，再试一次。"),
  });
  const deleteMut = useMutation({
    mutationFn: (id: number) => api.deleteMistake({ id }),
    onSuccess: () => { setNotice("卡点已删除。"); invalidate(); },
    onError: () => setNotice("删除失败，再试一次。"),
  });
  const startEdit = (m: State["mistakes"][number]) => {
    setEditing(m); setTitle(m.title); setDetail(m.detail); setSolution(m.solution); setTags(m.tags); setShowForm(true);
  };
  return (
    <>
      <SectionTitle title="错题卡点本" sub={open.length ? `还有 ${open.length} 个卡点没解决，Pengu 优先提醒你复习这些` : "卡住的地方记在这里，一个个消灭"} />
      {notice && <p role="status" className="mb-2 font-bold text-[var(--red)]">{notice}</p>}
      {state.isOwner && !showForm && (
        <button type="button" onClick={() => { setEditing(null); setShowForm(true); }} className="btn-red mb-3 active:scale-95">+ 记一个卡点</button>
      )}
      {state.isOwner && showForm && (
        <form className="card mb-3 space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); if (title.trim()) saveMut.mutate(); }}>
          <h3 className="font-display text-xl">{editing ? "编辑卡点" : "记一个卡点 / 错题"}</h3>
          <input aria-label="卡点标题" value={title} placeholder="卡在哪里？如：二分查找边界写错" onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <textarea aria-label="卡点详情" value={detail} rows={3} placeholder="错题/报错长什么样，怎么定位的" onChange={(e) => setDetail(e.target.value)} className={inputCls} />
          <textarea aria-label="解决办法" value={solution} rows={3} placeholder="解决办法 / 下次怎么避免" onChange={(e) => setSolution(e.target.value)} className={inputCls} />
          <input aria-label="卡点标签" value={tags} placeholder="标签（逗号分隔）如：C++, 算法" onChange={(e) => setTags(e.target.value)} className={inputCls} />
          <div className="flex gap-2">
            <button type="submit" disabled={saveMut.isPending} className="btn-red disabled:opacity-50">{saveMut.isPending ? "保存中…" : "保存卡点"}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="btn-ghost">取消</button>
          </div>
        </form>
      )}
      {state.mistakes.length === 0 ? (
        <div className="card p-4 font-bold text-[var(--dim)]">还没有卡点记录。学的时候卡住了就记一条，Pengu 会盯着你复习 🐧</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {state.mistakes.map((m) => (
            <article key={m.id} data-search-anchor={`mistake-${m.id}`} className="card p-4" style={m.status === "resolved" ? { opacity: 0.75 } : undefined}>
              <div className="flex items-center gap-2">
                <span className="chip" style={m.status === "open" ? { background: "var(--amber-soft)" } : { background: "var(--green-soft)" }}>
                  {m.status === "open" ? "待解决" : "已解决 ✓"}
                </span>
                <span className="text-[12px] font-extrabold text-[var(--dim)]">{m.createdDate} · 复习 {m.reviewCount} 次</span>
              </div>
              <h3 className="mt-1.5 font-display text-[19px] leading-snug">{m.title}</h3>
              {m.detail && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--dim)]">{m.detail}</p>}
              {m.solution && <p className="mt-2 rounded-xl bg-[var(--green-soft)] px-3 py-2 text-sm font-bold"><b>解决办法：</b>{m.solution}</p>}
              {m.tags && <div className="mt-2 flex flex-wrap gap-1.5">{m.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean).map((t) => <span key={t} className="chip">{t}</span>)}</div>}
              {state.isOwner && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => reviewMut.mutate({ id: m.id, resolved: false })} className="rounded-full bg-[var(--ice-soft)] px-3 py-1 text-[12px] font-extrabold">复习了一次</button>
                  {m.status === "open" && (
                    <button type="button" onClick={() => reviewMut.mutate({ id: m.id, resolved: true })} className="rounded-full bg-[var(--green-soft)] px-3 py-1 text-[12px] font-extrabold">标记解决 ✓</button>
                  )}
                  <button type="button" onClick={() => startEdit(m)} className="rounded-full bg-[var(--surface2)] px-3 py-1 text-[12px] font-extrabold text-[var(--dim)]">编辑</button>
                  <button type="button" onClick={() => deleteMut.mutate(m.id)} className="rounded-full bg-[var(--surface2)] px-3 py-1 text-[12px] font-extrabold text-[var(--dim)]">删除</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}

interface NoteItem {
  key: string; date: string; label: string; title: string;
  body: string; tags: string[]; check: string; real: boolean; id: number;
}
function NoteCard({ n, onEdit, onDelete }: { n: NoteItem; onEdit?: () => void; onDelete?: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <article className="card p-4" data-search-anchor={n.key}>
      <div className="flex items-center gap-2">
        <span className="text-[13px] font-extrabold text-[var(--red)]">{n.label}</span>
        {n.real
          ? <span className="chip" style={{ background: "var(--green-soft)" }}>真实笔记</span>
          : <span className="chip">计划</span>}
        {onEdit && (
          <span className="ml-auto flex gap-1">
            <button type="button" onClick={onEdit} aria-label={`编辑日志 ${n.title}`}
              className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--dim)]">编辑</button>
            {confirmDelete ? (
              <button type="button" onClick={onDelete} aria-label={`确认删除日志 ${n.title}`}
                className="rounded-full bg-[var(--red)] px-2.5 py-1 text-[12px] font-extrabold text-white">确认删除</button>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} aria-label={`删除日志 ${n.title}`}
                className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--dim)]">删除</button>
            )}
          </span>
        )}
      </div>
      <h3 className="mt-1.5 font-display text-[20px] leading-snug">{n.title}</h3>
      {n.body && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--dim)]">{n.body}</p>}
      {n.check && (
        <p className="mt-2 rounded-xl bg-[var(--green-soft)] px-3 py-2 text-sm font-bold">
          <b>验收：</b>{n.check}
        </p>
      )}
      {n.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {n.tags.map((t) => <span key={t} className="chip">{t}</span>)}
        </div>
      )}
    </article>
  );
}

function LogForm({ initial, today, onDone }: {
  initial?: State["logs"][number];
  today: string;
  onDone: () => void;
}) {
  const [date, setDate] = useState(initial?.date ?? today);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [tags, setTags] = useState(initial?.tags ?? "");
  const [checkText, setCheckText] = useState(initial?.checkText ?? "");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = { date, title: title.trim(), body, tags, checkText };
      if (initial) return api.updateLog({ id: initial.id, ...payload });
      return api.addLog(payload);
    },
    // 乐观保存：点击瞬间列表先更新（新增用临时 id），服务端确认后刷新对账；
    // 失败回滚列表，表单内容保留不丢。
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["state"] });
      const snapshot = queryClient.getQueryData<State>(["state"]);
      if (snapshot) {
        const row = { date, title: title.trim(), body, tags, checkText };
        queryClient.setQueryData<State>(["state"], {
          ...snapshot,
          logs: initial
            ? snapshot.logs.map((l) => (l.id === initial.id ? { ...l, ...row } : l))
            : [...snapshot.logs, { id: -Date.now(), ...row }],
        });
      }
      return { snapshot };
    },
    onSuccess: onDone,
    onError: (_e, _v, ctx) => {
      if (ctx?.snapshot) queryClient.setQueryData<State>(["state"], ctx.snapshot);
      setError("保存失败了，内容还在表单里，再试一次。");
    },
  });

  const inputCls = "w-full rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-3 py-2 outline-none focus:border-[var(--red)]";
  return (
    <form
      className="card mt-3 space-y-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) { setError("先写个标题吧。"); return; }
        setError("");
        saveMut.mutate();
      }}
    >
      <h3 className="font-display text-xl">{initial ? "编辑学习日志" : "写一篇学习日志"}</h3>
      <div className="grid gap-3 sm:grid-cols-[170px_1fr]">
        <label className="block">
          <span className="mb-1 block text-sm font-extrabold">日期</span>
          <input type="date" aria-label="日志日期" value={date} required
            onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-extrabold">标题</span>
          <input {...FIELDS.addLog.title} aria-label="日志标题" value={title}
            placeholder="今天学了什么" onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-extrabold">正文（知识点 / 独立任务与变式 / 易错点 / 自测问题）</span>
        <textarea {...FIELDS.addLog.body} aria-label="日志正文" value={body} rows={5}
          onChange={(e) => setBody(e.target.value)} className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-extrabold">标签（逗号分隔）</span>
          <input {...FIELDS.addLog.tags} aria-label="日志标签" value={tags} placeholder="Python, FastAPI"
            onChange={(e) => setTags(e.target.value)} className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-extrabold">验收标准</span>
          <input {...FIELDS.addLog.checkText} aria-label="验收标准" value={checkText}
            onChange={(e) => setCheckText(e.target.value)} className={inputCls} />
        </label>
      </div>
      {error && <p role="alert" className="font-bold text-[var(--red)]">{error}</p>}
      <button type="submit" disabled={saveMut.isPending} className="btn-red disabled:opacity-50">
        {saveMut.isPending ? "保存中…" : "保存到云端"}
      </button>
    </form>
  );
}

/* ================= 河南队赛程（功能 5/6） ================= */
interface HenanMatch { event: string; home: string; away: string; homeScore: number | null; awayScore: number | null; date: string; timeLocal: string; league: string; venue: string; status: string }
function HenanMatches({ today }: { today: string }) {
  const q = useQuery({
    queryKey: ["henan"],
    queryFn: async () => {
      const res = await fetch("/api/henan");
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error("henan fetch failed");
      return data.data as { next: HenanMatch[]; last: HenanMatch[]; fetchedAt: string; stale: boolean };
    },
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
  const d = q.data;
  const reminder = d ? matchdayReminder(d.next, today) : null;
  const [notifyOn, setNotifyOn] = useState(false);
  useEffect(() => { try { setNotifyOn(localStorage.getItem("henan-notify") === "1" && "Notification" in window && Notification.permission === "granted"); } catch { /* ignore */ } }, []);
  useEffect(() => {
    if (!notifyOn || !reminder?.match || reminder.level === "none") return;
    try {
      const key = `henan-notified-${reminder.match.date}`;
      if (localStorage.getItem(key)) return;
      new Notification("河南队比赛提醒 ⚽", { body: reminder.text });
      localStorage.setItem(key, "1");
    } catch { /* ignore */ }
  }, [notifyOn, reminder?.match?.date, reminder?.level]);
  const enableNotify = async () => {
    try {
      if (!("Notification" in window)) return;
      const perm = await Notification.requestPermission();
      const on = perm === "granted";
      setNotifyOn(on);
      localStorage.setItem("henan-notify", on ? "1" : "0");
    } catch { /* ignore */ }
  };
  return (
    <div className="px-5 py-3">
      {reminder && reminder.level !== "none" && (
        <p role="status" className="mb-3 rounded-2xl bg-[var(--red-soft)] px-3 py-2.5 text-sm font-extrabold text-[var(--red)]">
          <span className="matchday-ball" aria-hidden>⚽</span> 比赛日提醒：{reminder.text}
        </p>
      )}
      {d && (
        <button type="button" onClick={enableNotify} aria-pressed={notifyOn}
          className="mb-3 rounded-full border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[12px] font-extrabold text-[var(--dim)] active:scale-95">
          {notifyOn ? "🔔 比赛日浏览器提醒已开启" : "开启比赛日浏览器提醒"}
        </button>
      )}
      {q.isLoading && <p className="text-sm font-bold text-[var(--dim)]">Pengu 正在查赛程…⚽</p>}
      {q.isError && <p className="text-sm font-bold text-[var(--dim)]">赛程暂时拉不到，不编造比分。比赛日见！</p>}
      {d && d.last.length > 0 && (
        <ul className="space-y-1.5">
          {d.last.slice(0, 3).map((m, i) => (
            <li key={`last-${i}`} className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="chip shrink-0">{m.date}</span>
              <span className="font-bold">{m.home} <b className="text-[var(--red)]">{m.homeScore ?? "-"} : {m.awayScore ?? "-"}</b> {m.away}</span>
            </li>
          ))}
        </ul>
      )}
      {d && (d.next.length > 0 ? (
        <ul className="mt-2 space-y-1.5">
          {d.next.slice(0, 3).map((m, i) => (
            <li key={`next-${i}`} className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="chip shrink-0" style={{ background: "var(--red-soft)" }}>下一场</span>
              <span className="font-bold">{m.date} {m.timeLocal} {m.home} vs {m.away}</span>
            </li>
          ))}
        </ul>
      ) : d.last.length > 0 && <p className="mt-2 text-sm font-bold text-[var(--dim)]">暂时没有公布的下一场（休赛期）</p>)}
      {d?.fetchedAt && (
        <p className="mt-2 text-[12px] font-bold text-[var(--dim)]">
          数据更新于 {new Date(d.fetchedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          {d.stale ? "（上次同步）" : ""} · 来源 ESPN / TheSportsDB
        </p>
      )}
    </div>
  );
}

/* ================= 访客留言板（功能 6/6） ================= */
function MessageBoard({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [notice, setNotice] = useState("");
  const inputCls = "w-full rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface2)] px-3 py-2 outline-none focus:border-[var(--red)]";
  const submitMut = useMutation({
    mutationFn: () => api.submitMessage({ name: name.trim(), text: text.trim(), website }),
    onSuccess: (d) => { setNotice(d.message); setText(""); invalidate(); },
    onError: (e: any) => setNotice(e?.message ?? "留言失败，再试一次。"),
  });
  const approveMut = useMutation({ mutationFn: (id: number) => api.approveMessage({ id }), onSuccess: invalidate });
  const deleteMut = useMutation({ mutationFn: (id: number) => api.deleteMessage({ id }), onSuccess: invalidate });
  const pending = state.messages.filter((m) => m.status === "pending");
  return (
    <>
      <SectionTitle title="留言板" sub="路过的小伙伴给 Pengu 和 zoyare 留句话，审核后显示" />
      <div className="card p-5">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) submitMut.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
            <input aria-label="你的昵称" value={name} maxLength={20} placeholder="昵称（可空）" onChange={(e) => setName(e.target.value)} className={inputCls} />
            <input aria-label="留言内容" value={text} maxLength={300} placeholder="给 Pengu 留句话吧（300 字内）" onChange={(e) => setText(e.target.value)} className={inputCls} />
          </div>
          <input aria-hidden="true" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
          <button type="submit" disabled={submitMut.isPending || !text.trim()} className="btn-red disabled:opacity-50">
            {submitMut.isPending ? "发送中…" : "留言给 Pengu 🐧"}
          </button>
          {notice && <p role="status" className="font-bold text-[var(--red)]">{notice}</p>}
        </form>
        {state.isOwner && pending.length > 0 && (
          <div className="mt-4 rounded-2xl bg-[var(--amber-soft)] p-3">
            <b>待审核 {pending.length} 条</b>
            <ul className="mt-2 space-y-2">
              {pending.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-extrabold">{m.name}</span>
                  <span className="font-bold text-[var(--dim)]">{m.text}</span>
                  <span className="ml-auto flex gap-1">
                    <button type="button" onClick={() => approveMut.mutate(m.id)} className="rounded-full bg-[var(--green-soft)] px-3 py-1 text-[12px] font-extrabold">通过 ✓</button>
                    <button type="button" onClick={() => deleteMut.mutate(m.id)} className="rounded-full bg-[var(--surface2)] px-3 py-1 text-[12px] font-extrabold text-[var(--dim)]">删除</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="mt-4 space-y-2.5">
          {state.messages.filter((m) => m.status === "approved").map((m) => (
            <li key={m.id} className="rounded-2xl bg-[var(--surface2)] p-3.5">
              <div className="flex items-baseline gap-2">
                <b>{m.name}</b>
                <span className="text-[12px] font-bold text-[var(--dim)]">{m.createdAt.slice(0, 10)}</span>
                {state.isOwner && (
                  <button type="button" onClick={() => deleteMut.mutate(m.id)} className="ml-auto rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[12px] font-extrabold text-[var(--dim)]">删除</button>
                )}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--dim)]">{m.text}</p>
            </li>
          ))}
          {state.messages.filter((m) => m.status === "approved").length === 0 && (
            <li className="font-bold text-[var(--dim)]">还没有留言，来做第一个给 Pengu 留言的小伙伴吧 🐧</li>
          )}
        </ul>
      </div>
    </>
  );
}

/* ================= 访问统计（仅主人可见） ================= */
function AnalyticsCard() {
  const q = useQuery({
    queryKey: ["analytics"],
    queryFn: async () => {
      const r = await fetch("/api/analytics", { cache: "no-store" });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d?.ok) throw new Error("unavailable");
      return d.data as { total: number; pages: Record<string, number>; days: Record<string, number>; updatedAt: string };
    },
  });
  const labels: Record<string, string> = { home: "首页", projects: "项目", log: "学习日志", about: "关于我" };
  // 近 7 天柱状图：按北京时间补齐最近 7 个自然日（无记录=0，真实数据不编造）
  const days: [string, number][] = (() => {
    if (!q.data) return [];
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
    const base = new Date(`${today}T12:00:00+08:00`).getTime();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" })
        .format(new Date(base - (6 - i) * 86400000));
      return [d, q.data!.days[d] ?? 0] as [string, number];
    });
  })();
  const maxDay = Math.max(1, ...days.map(([, n]) => n));
  return (
    <>
      <SectionTitle title="访问统计" sub="只有主人能看到 · 只计数，不存 IP 和访客信息" />
      <div className="card p-5">
        {q.isPending && <p className="font-bold text-[var(--dim)]">统计加载中…</p>}
        {q.error && <p className="font-bold text-[var(--dim)]">统计暂时读不到，稍后再看。</p>}
        {q.data && (
          <>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-display text-[34px]"><CountUp value={q.data.total} /></span>
              <span className="font-extrabold text-[var(--dim)]">总访问量</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Object.entries(q.data.pages).map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-[var(--surface2)] px-3.5 py-2.5 text-center">
                  <div className="font-display text-xl"><CountUp value={v} /></div>
                  <div className="text-[12px] font-extrabold text-[var(--dim)]">{labels[k] ?? k}</div>
                </div>
              ))}
            </div>
            <div className="mt-4" role="img" aria-label={`近 7 天访问柱状图：${days.map(([d, n]) => `${d.slice(5)} ${n} 次`).join("，")}`}>
              <p className="text-sm font-extrabold text-[var(--dim)]">近 7 天访问</p>
              <div className="mt-2 flex h-32 items-end gap-2 sm:gap-3">
                {days.map(([d, n]) => (
                  <div key={d} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1 self-stretch">
                    <span className="font-round text-sm font-extrabold">{n}</span>
                    <div className="w-full max-w-10 rounded-t-xl bg-gradient-to-t from-[var(--ice)] to-[var(--red)] transition-all"
                      style={{ height: `${Math.max(4, Math.round((n / maxDay) * 72))}px` }} />
                    <span className="whitespace-nowrap text-[11px] font-bold text-[var(--dim)]">{d.slice(5)}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}


/* About 左列补充：正在学什么（本周聚焦，与首页倒计时/雷达去重）+ 技能进度（合并原技能树） */
function AboutNow({ state }: { state: State }) {
  const pet = state.pet;
  const week = pet.planDayIndex < 0 ? 0 : Math.min(12, Math.floor(pet.planDayIndex / 7) + 1);
  const stage = ROAD[Math.min(ROAD.length - 1, Math.max(0, Math.floor((Math.max(1, week) - 1) / 2)))] ?? ROAD[0]!;
  const nextNote = PLAN_NOTES.find((n) => n.date >= pet.today);
  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-[22px]">📚 正在学什么</h3>
        <span className="chip" style={{ background: "var(--amber-soft, var(--ice-soft))" }}>
          {week === 0 ? "准备期 · 12 月 28 日开工" : `第 ${week} 周进行中`}
        </span>
      </div>
      <p className="mt-2 leading-relaxed text-[var(--dim)]">
        当前阶段是 <b className="text-[var(--text)]">{stage.title} · {stage.sub}</b>（{stage.when}）。
        {nextNote
          ? <>下一课是 <b className="text-[var(--text)]">{nextNote.label}《{nextNote.title}》</b>，验收标准：{nextNote.check}。</>
          : <>本阶段产出：{stage.out[0]}。</>}
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {stage.learn.slice(0, 4).map((x) => (
          <li key={x} className="rounded-2xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm font-bold">🎯 {x}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm font-bold text-[var(--dim)]">练习方式不变：关掉教程空白重写，再改一个需求变式；C++ 算法每天 1 道并行。</p>
    </div>
  );
}

function AboutSkills() {
  const rows = [
    ["Python 基础", "已有基础 · 课程项目用过", 65, "var(--green)"],
    ["C++ 算法", "并行练习中 · 每天 1 道", 40, "var(--green)"],
    ["FastAPI 接口开发", "学习中 · 第 1 周主攻", 20, "var(--amber)"],
    ["大模型 API 与 Prompt", "学习中 · 第 2 周接入", 15, "var(--amber)"],
    ["SQL 与数据库", "接下来 · 第 3–4 周", 10, "var(--ice)"],
    ["RAG / 向量检索", "接下来 · 第 7–9 周主项目", 5, "var(--ice)"],
  ] as const;
  return (
    <div className="card p-5">
      <h3 className="font-display text-[22px]">🧭 技能进度</h3>
      <p className="mt-1 text-sm font-bold text-[var(--dim)]">条长是计划阶段位置，不是熟练度自评——会什么、正在学什么、打算学什么分开写，不夸大。</p>
      <ul className="mt-3 space-y-3">
        {rows.map(([name, label, pct, color]) => (
          <li key={name}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <b>{name}</b>
              <span className="text-[12px] font-extrabold text-[var(--dim)]">{label}</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]" role="img" aria-label={`${name}：${label}`}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================= About ================= */
function About({ state }: { state: State }) {
  const [openQa, setOpenQa] = useState(0);
  return (
    <div className="pt-8">
      <h1 className="font-display text-[34px]">关于我</h1>
      <p className="mt-1 max-w-2xl font-bold leading-relaxed text-[var(--dim)]">
        一只企鹅、一个方向、十二周。技能不夸大：会什么、正在学什么、打算学什么，分开写。
      </p>

      <div className="mt-5 grid items-start gap-3 lg:grid-cols-[1.2fr_.8fr]">
        <div className="space-y-3">
        <div className="card p-5">
          <div className="flex items-center gap-4">
            <img decoding="async" loading="lazy" src={penguinMain.src} alt="小企鹅形象" className="h-24 w-24 shrink-0 object-contain" />
            <h2 className="font-display text-[26px]">你好，我是 zoyare</h2>
          </div>
          <div className="mt-3 space-y-2.5 leading-relaxed text-[var(--dim)]">
            <p>大四学生，做过课程项目，现在把方向定在 <b className="text-[var(--text)]">Python + AI 应用开发</b>，正在为实习做准备。</p>
            <p>我给自己排了 12 周计划：每天 3–5 小时，项目实践占一半。最大的敌人是「跟着教程敲完、独立却写不出来」，所以我的练习方式是 <b className="text-[var(--text)]">空白重写 + 需求变式</b>，这个网站的学习日志就是证据链。</p>
            <p>目标很具体：做出两个能演示的项目（AI 小应用 + RAG 主项目），能用 3 分钟讲清、10 分钟接住追问，然后投递 AI 应用开发 / Python 开发相关实习。</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {([
              ["当前状态", "大四 · 准备实习"],
              ["主攻方向", "Python + AI 应用开发"],
              ["每日投入", "3–5 小时 · 每周 6 天"],
              ["并行练习", "C++ 算法 · 每天 1 道"],
            ] as const).map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-[var(--surface2)] px-3.5 py-2.5">
                <div className="text-[12px] font-extrabold text-[var(--dim)]">{k}</div>
                <div className="font-extrabold">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-[var(--ice-soft)] px-4 py-3 leading-relaxed">
            <b>给面试官的 30 秒版本</b>
            <p className="mt-1 text-[var(--dim)]">
              「我是 zoyare，大四在读，方向是 Python + AI 应用开发。正在用 12 周系统补齐 FastAPI、数据库和 RAG，每周产出一个可检查的结果，学习过程全部公开在这个网站上。」
            </p>
          </div>
        </div>

        <AboutNow state={state} />
        <AboutSkills />
        </div>

        <div className="space-y-3">
          <div className="card overflow-hidden">
            <div className="bg-[var(--red)] px-5 py-4 text-white">
              <div className="text-[12px] font-extrabold opacity-85">生活小角落</div>
              <h3 className="font-display text-[24px]">河南队球迷</h3>
              <p className="text-sm font-bold opacity-90">代码之外看足球。看台上的红色，是比赛日最亮的颜色。</p>
            </div>
            <HenanMatches today={state.pet.today} />
            <div className="flex items-center justify-between px-5 py-3 font-extrabold">
              <span>⚽ 河南队，加油！</span>
              <span className="text-sm text-[var(--dim)]">先写完算法题再看球</span>
            </div>
          </div>
          <div className="card p-5">
            <h3 className="font-display text-[22px]">联系我</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">实习机会、项目交流，或者单纯想聊聊企鹅，都欢迎。</p>
            <div className="mt-3">
              <ContactButtons />
              <a href="/resume-zoyare.pdf" download="resume-zoyare.pdf"
                className="btn-ghost mt-2 w-full justify-center active:scale-95">
                📄 下载简历 PDF
              </a>
            </div>
          </div>
        </div>
      </div>


      <SectionTitle title="成就徽章墙" sub="打卡、写日志、专注、自测一点点攒出来的证据" />
      <div className="card p-5">
        <BadgeWall badges={state.badges ?? []} />
      </div>

      <SectionTitle title="企鹅守则" sub="四条自己定的规矩，贴在冰屋墙上" />
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ["1", "教程当字典，不当电视剧", "只看当天需要的章节，控制在 60 分钟内。看完立刻关掉，剩下的时间全部自己写。"],
          ["2", "卡住 20 分钟，只求一个提示", "先读报错、查官方文档。实在过不去也要的是提示而不是答案——抄完的题等于没做。"],
          ["3", "每周日空白重建", "90 分钟在空白文件夹重建本周核心功能。重建不出来的部分，就是下周的补习清单。"],
          ["4", "过程全部公开", "学习日志、打卡热力图、项目进化路线都放在这个网站上。坚持本身就是作品的一部分。"],
        ] as const).map(([n, t, d]) => (
          <div key={n} className="card flex gap-3 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--red)] font-round text-lg font-bold text-white">{n}</span>
            <div>
              <h3 className="font-display text-lg">{t}</h3>
              <p className="text-sm leading-relaxed text-[var(--dim)]">{d}</p>
            </div>
          </div>
        ))}
      </div>

      <SectionTitle title="工具箱" sub="现在在用的，和计划解锁的" />
      <div className="card p-5">
        <h3 className="font-display text-xl">企鹅的装备栏</h3>
        <p className="mt-1 text-sm font-bold text-[var(--dim)]">不追新工具，每个工具都要在项目里真正用上才算入列。</p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {([
            ["Python", "主力语言"], ["FastAPI", "接口开发 · 第 1 周"],
            ["Git / GitHub", "版本管理与展示"], ["SQLite", "数据持久化 · 第 2 周"],
            ["pytest", "接口测试 · 第 2 周"], ["C++", "每日算法题"],
            ["向量数据库", "计划 · 第 7–9 周"], ["Docker", "计划 · 第 10–11 周"],
          ] as const).map(([t, d]) => (
            <div key={t} className="rounded-2xl bg-[var(--surface2)] px-3.5 py-3 text-center">
              <div className="font-round font-bold">{t}</div>
              <div className="text-[12px] font-bold text-[var(--dim)]">{d}</div>
            </div>
          ))}
        </div>
      </div>

      <SectionTitle title="可能会被问到的" sub="先自己回答一遍，免得面试时现想" />
      <div className="space-y-2.5">
        {([
          ["为什么选 Python + AI 应用开发？",
           "大四做过课程项目之后，我把方向收窄到这一条：用 Python 把大模型能力做成能用的产品。它同时要求后端工程能力（接口、数据库、部署）和 AI 理解（Prompt、RAG、Agent），12 周计划就是按这个组合排的。"],
          ["为什么把学习过程公开在网站上？",
           "两个原因。一是逼自己：热力图空一天，所有人都看得见。二是给面试官证据：项目怎么一步步长出来的、卡在哪里、怎么解决的，比简历上的一行字可信。"],
          ["现在能独立写什么？",
           "诚实版：Python 基础和课程项目经验是已有的；FastAPI、大模型 API 是正在攻克的，开工第一周的目标就是空白写出任务接口并接入 AI 拆分。进度以学习日志为准，不提前吹。"],
          ["除了代码还喜欢什么？",
           "足球，河南队球迷。比赛日如果和学习计划撞了——先把当天的算法题写完再看球。"],
        ] as const).map(([q, a], i) => (
          <div key={q} className="card overflow-hidden">
            <button type="button" aria-expanded={openQa === i}
              onClick={() => setOpenQa(openQa === i ? -1 : i)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left font-extrabold">
              {q}
              <span className="text-[var(--red)]">{openQa === i ? "−" : "+"}</span>
            </button>
            {openQa === i && <p className="px-4 pb-4 leading-relaxed text-[var(--dim)]">{a}</p>}
          </div>
        ))}
      </div>
      <MessageBoard state={state} />

      {state.isOwner && <AnalyticsCard />}

      {state.isOwner && (
        <div className="card mt-3 flex flex-col gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="min-w-0 w-full flex-1 sm:w-auto">
            <h3 className="font-display text-[22px]">数据备份</h3>
            <p className="text-sm font-bold text-[var(--dim)]">导出日志、错题卡点、打卡记录为 JSON + Markdown，只有主人能下载。</p>
          </div>
          <span className="flex flex-wrap gap-2">
            <a href="/api/export" download className="btn-red !px-5 !py-2.5 text-sm active:scale-95">导出 JSON</a>
            <a href="/api/export?format=md" download className="btn-ghost !px-5 !py-2.5 text-sm active:scale-95">导出 Markdown</a>
          </span>
        </div>
      )}

      <div className="card mt-5 flex flex-col gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="min-w-0 w-full flex-1 sm:w-auto">
          <h3 className="font-display text-[22px]">📲 添加到主屏幕</h3>
          <p className="text-sm font-bold text-[var(--dim)]">把 Hello, Penguin 装到手机主屏幕，像 App 一样打开 Pengu，离线也能看。</p>
        </div>
        <button type="button" className="btn-red !px-5 !py-2.5 text-sm active:scale-95"
          onClick={async () => {
            const w = window as unknown as { __hpInstallPrompt?: { prompt: () => Promise<void> } };
            if (w.__hpInstallPrompt) { await w.__hpInstallPrompt.prompt(); }
            else alert("在浏览器菜单里选「添加到主屏幕」即可安装 Hello, Penguin 🐧");
          }}>
          添加到主屏幕
        </button>
      </div>

    </div>
  );
}
