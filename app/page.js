"use client";
import { useEffect, useRef, useState } from "react";
import { cloudEnabled, loadPetState, savePetState } from "@/lib/supabase";
import { PENGUIN_IMG } from "@/lib/penguin";

const FOODS = [
  { name: "小鱼干", price: 8, full: 18, mood: 4, emoji: "🐟" },
  { name: "热牛奶", price: 10, full: 14, mood: 8, emoji: "🥛" },
  { name: "冰淇淋", price: 12, full: 10, mood: 14, emoji: "🍦" },
  { name: "热汤面", price: 18, full: 32, mood: 10, emoji: "🍜" },
];
const START = new Date("2026-12-28T00:00:00+08:00");
const todayStr = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });

const defaultState = {
  coins: 0, bag: {}, full: 80, mood: 85, energy: 90, level: 1, exp: 0,
  checkins: {}, streak: 0, lastCheckin: null, sleeping: false, name: "小企鹅",
};

const PROJECTS = [
  { t: "dsh-chinese", d: "把 DeepSeek Harness 变成全中文体验：界面中文化、中文回复指令与工具描述翻译的非官方社区插件，带自动化 CI/CD。", tags: ["JavaScript", "开源", "i18n"], url: "https://github.com/zoyare/dsh-chinese" },
  { t: "food-locator 美食定位", d: "在地图上发现、记录和分享身边的美食。Next.js + Supabase + 高德地图，已部署上线。", tags: ["Next.js", "Supabase", "TypeScript"], url: "https://github.com/zoyare/food-locator" },
  { t: "Hello, Penguin（本站）", d: "可爱企鹅风个人网站：学习日志、项目展示，还有一只先学习打卡才能喂的宠物小企鹅。", tags: ["Next.js", "Vercel", "Supabase"], url: "https://github.com/zoyare" },
  { t: "AI 学习任务管理器（孵化中）", d: "12 周计划的主线项目：用大模型 API + RAG 帮自己拆任务、记笔记、出自测题。", tags: ["Python", "FastAPI", "RAG"], url: "https://github.com/zoyare" },
];

const WEEKS = [
  "第 1–2 周：Python 基础与独立编码习惯", "第 3–4 周：FastAPI 后端与数据库",
  "第 5–6 周：大模型 API 接入与提示工程", "第 7–8 周：RAG 检索增强生成",
  "第 9–10 周：Agent 与工具调用", "第 11–12 周：项目打磨、部署与实习投递",
];

export default function Home() {
  const [s, setS] = useState(defaultState);
  const [open, setOpen] = useState(false);
  const [bubble, setBubble] = useState("");
  const [toast, setToast] = useState("");
  const [msgs, setMsgs] = useState([{ me: false, t: "你好呀，我是小企鹅 🐧 问我今天学什么，或者点学习打卡领金币喂我！" }]);
  const [input, setInput] = useState("");
  const [pos, setPos] = useState({ x: null, y: null });
  const drag = useRef(null);
  const loaded = useRef(false);

  const say = (t) => { setBubble(t); setTimeout(() => setBubble(""), 3500); };
  const showToast = (t) => { setToast(t); setTimeout(() => setToast(""), 2600); };

  // 加载状态：云端优先，未配置 Supabase 时用 localStorage
  useEffect(() => {
    (async () => {
      let data = cloudEnabled ? await loadPetState() : null;
      if (!data) { try { data = JSON.parse(localStorage.getItem("hello-penguin-pet")); } catch {} }
      if (data) setS({ ...defaultState, ...data });
      loaded.current = true;
    })();
    setPos({ x: window.innerWidth - 120, y: window.innerHeight - 140 });
    // 学习提醒：9:30 后未打卡就冒泡
    const now = new Date();
    if (now.getHours() * 60 + now.getMinutes() >= 570) setTimeout(() => say("到学习时间啦，今天的任务开始了吗？📚"), 1500);
  }, []);

  // 保存状态
  useEffect(() => {
    if (!loaded.current) return;
    localStorage.setItem("hello-penguin-pet", JSON.stringify(s));
    if (cloudEnabled) savePetState(s);
  }, [s]);

  const today = todayStr();
  const checkedToday = Boolean(s.checkins[today]);
  const missed = (() => {
    if (new Date() < START || checkedToday) return false;
    const y = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    const afterNine = new Date().getHours() >= 21;
    return (y >= "2026-12-28" && !s.checkins[y]) || afterNine;
  })();

  function checkin() {
    if (checkedToday) { say("今天已经打过卡啦，奖励领过了 🐧"); return; }
    const food = FOODS[Math.floor(Math.random() * FOODS.length)];
    const y = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    const streak = s.lastCheckin === y ? s.streak + 1 : 1;
    const bonus = streak >= 3 ? 10 : 0;
    setS((p) => ({
      ...p, coins: p.coins + 30 + bonus,
      bag: { ...p.bag, [food.name]: (p.bag[food.name] || 0) + 1 },
      checkins: { ...p.checkins, [today]: true }, streak, lastCheckin: today,
      mood: Math.min(100, p.mood + 15), exp: p.exp + 20,
      level: 1 + Math.floor((p.exp + 20) / 100),
    }));
    say(`打卡成功！+${30 + bonus} 金币，还有一份${food.name} ${food.emoji}🎉`);
  }

  function feed(f) {
    if (s.sleeping) { say("Zzz… 我睡着啦 💤"); return; }
    if ((s.bag[f.name] || 0) > 0) {
      setS((p) => ({ ...p, bag: { ...p.bag, [f.name]: p.bag[f.name] - 1 }, full: Math.min(100, p.full + f.full), mood: Math.min(100, p.mood + f.mood) }));
      say(`啊呜，${f.name}真好吃！${f.emoji}`);
    } else if (s.coins >= f.price) {
      setS((p) => ({ ...p, coins: p.coins - f.price, full: Math.min(100, p.full + f.full), mood: Math.min(100, p.mood + f.mood) }));
      say(`花 ${f.price} 金币买了${f.name}，好吃！${f.emoji}`);
    } else {
      say("金币不够啦，先完成今天的学习任务打卡领金币吧 📚");
    }
  }

  function chatReply(q) {
    if (/今天|学什么|任务/.test(q)) {
      const d = Math.floor((Date.now() - START) / 864e5);
      if (d < 0) return `12 周计划 12 月 28 日开工，还有 ${-d} 天。第一天：Python 环境与基础语法，空白重写练习。`;
      const w = Math.min(11, Math.floor(d / 7));
      return `今天是计划第 ${d + 1} 天（第 ${w + 1} 周）。${WEEKS[Math.floor(w / 2)]}。学完记得打卡领金币喂我！`;
    }
    if (/打卡/.test(q)) { checkin(); return "好嘞，帮你打卡了！"; }
    if (/金币|背包/.test(q)) return `你有 ${s.coins} 金币，背包里：${Object.entries(s.bag).filter(([, n]) => n > 0).map(([k, n]) => `${k}×${n}`).join("、") || "空空的"}。打卡一次领 30 金币 + 随机食物。`;
    if (/项目/.test(q)) return "zoyare 的项目有 dsh-chinese、food-locator，还有正在孵化的 AI 学习任务管理器，往下翻就能看到。";
    if (/河南|足球/.test(q)) return "河南队加油！⚽ zoyare 是河南队球迷，也支持德国队和英格兰队。";
    if (/笑话/.test(q)) return "为什么企鹅不用上网？因为它已经在冰（bing）上了。🐧";
    if (/你好|hi/i.test(q)) return "你好呀！我是住在这个网站里的小企鹅，负责监督 zoyare 学习。";
    return "这个问题我还不太懂，我最懂的是学习计划、打卡和金币。真 AI 聊天版在 Muse 里，正式版以后接大模型 API。";
  }

  function sendChat(e) {
    e.preventDefault();
    const q = input.trim(); if (!q) return;
    setInput("");
    setMsgs((m) => [...m, { me: true, t: q }, { me: false, t: chatReply(q) }]);
  }

  async function copyEmail() {
    try { await navigator.clipboard.writeText("zoyaire@gmail.com"); showToast("邮箱已复制：zoyaire@gmail.com"); }
    catch { showToast("邮箱：zoyaire@gmail.com"); }
  }

  // 拖动
  function onDown(e) {
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.sx, dy = e.clientY - drag.current.sy;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.current.moved = true;
    setPos({ x: Math.max(0, Math.min(window.innerWidth - 84, drag.current.ox + dx)), y: Math.max(0, Math.min(window.innerHeight - 84, drag.current.oy + dy)) });
  }
  function onUp() {
    if (drag.current && !drag.current.moved) setOpen((o) => !o);
    drag.current = null;
  }

  const heatDays = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(START.getTime() + i * 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    return { d, cls: s.checkins[d] ? "done" : d < today && d >= "2026-12-28" ? "missed" : d === today ? "today" : "" };
  });

  return (
    <>
      <nav><div className="in">
        <a className="logo" href="#top">🐧 Hello, Penguin</a>
        <div className="links">
          <a href="#projects">项目</a><a href="#log">学习日志</a><a href="#about">关于我</a><a href="#contact">联系我</a>
        </div>
      </div></nav>

      <div className="wrap" id="top">
        <header className="hero">
          <img src={PENGUIN_IMG} alt="小企鹅" />
          <h1>你好，我是 zoyare 🐧</h1>
          <p>大四学生，专注 Python + AI 应用开发，正在把学习过程做成一个个能演示的项目。页面里住着一只宠物小企鹅——先完成学习任务，才能领金币喂它。</p>
          <a className="btn" href="#projects">看项目</a>
          <a className="btn ghost" href="#log">学习日志</a>
        </header>

        <section id="projects"><h2>🚀 项目</h2>
          <div className="grid">{PROJECTS.map((p) => (
            <a className="card" key={p.t} href={p.url} target="_blank" rel="noreferrer">
              <h3>{p.t}</h3><p>{p.d}</p>
              <div>{p.tags.map((t) => <span className="tag" key={t}>{t}</span>)}</div>
            </a>))}
          </div>
        </section>

        <section id="log"><h2>📚 学习日志 · 12 周计划</h2>
          <div className="card" style={{ marginBottom: 16 }}>
            <h3>打卡热力图（2026-12-28 开工，共 12 周）</h3>
            <div className="heat">{heatDays.map((h) => <div key={h.d} className={h.cls} title={h.d} />)}</div>
            <p style={{ marginTop: 10 }}>已打卡 {Object.keys(s.checkins).length} 天 · 连续 {s.streak} 天{checkedToday ? " · 今天已打卡 ✅" : " · 今天还没打卡"}</p>
          </div>
          <div className="timeline">{WEEKS.map((w) => (
            <div className="card" key={w}><h3>{w}</h3><p>三遍学习法：跟练预测 → 空白重写 → 需求变式。每天学完打卡，领金币喂企鹅。</p></div>
          ))}</div>
        </section>

        <section id="about"><h2>🐧 关于我</h2>
          <div className="skills">
            <div className="card"><h3>已掌握</h3><p>Python（Streamlit、pandas）· Node.js · MySQL · HTML/JS · Next.js / React</p></div>
            <div className="card"><h3>正在学</h3><p>FastAPI · 大模型 API · RAG · Agent · C++ 算法</p></div>
            <div className="card"><h3>工具箱</h3><p>GitHub Actions · Vercel · Supabase · WSL2 · JetBrains</p></div>
            <div className="card"><h3>⚽ 足球角落</h3><p>河南队球迷，也支持德国队和英格兰队。偏好面食，热汤面是企鹅的最爱。</p></div>
          </div>
        </section>

        <section id="contact"><h2>📫 联系我</h2>
          <div className="contact">
            <a className="btn" href="https://github.com/zoyare" target="_blank" rel="noreferrer">GitHub · zoyare</a>
            <button className="btn ghost" onClick={copyEmail}>复制邮箱 zoyaire@gmail.com</button>
            <a className="btn ghost" href="mailto:zoyaire@gmail.com">发邮件</a>
          </div>
        </section>

        <footer>Hello, Penguin · Next.js + Supabase + Vercel（开源免费路线）· {cloudEnabled ? "宠物数据保存在 Supabase 云端" : "宠物数据保存在浏览器本地（配置 Supabase 后自动上云）"}</footer>
      </div>

      {/* 宠物企鹅 */}
      {pos.x !== null && (
        <div className={`pet${s.sleeping ? " sleeping" : ""}`} style={{ left: pos.x, top: pos.y }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} title="拖动我，点我打开面板">
          {bubble && <div className="bubble">{bubble}</div>}
          {missed && !s.sleeping && <div className="angry">💢</div>}
          <img src={PENGUIN_IMG} alt="宠物小企鹅" draggable={false} />
        </div>
      )}

      {open && (
        <div className="panel">
          <h3>🐧 {s.name} · Lv.{s.level}
            <button className="chip" onClick={() => setOpen(false)}>关闭</button></h3>
          {missed && <div className="note" style={{ color: "var(--red)" }}>💢 有学习任务没打卡，小企鹅生气了！补上打卡才消气。</div>}
          <div>饱腹 {s.full}</div><div className="bar"><i style={{ width: s.full + "%" }} /></div>
          <div>心情 {s.mood}</div><div className="bar red"><i style={{ width: s.mood + "%" }} /></div>
          <div>精力 {s.energy}</div><div className="bar"><i style={{ width: s.energy + "%" }} /></div>
          <div className="note">💰 {s.coins} 金币 · 背包：{Object.entries(s.bag).filter(([, n]) => n > 0).map(([k, n]) => `${k}×${n}`).join("、") || "空"} · 连续打卡 {s.streak} 天</div>
          <div className="row">
            <button className="btn" onClick={checkin}>{checkedToday ? "今日已打卡 ✅" : "学习打卡领金币"}</button>
            <button className="chip" onClick={() => { setS((p) => ({ ...p, sleeping: !p.sleeping, energy: p.sleeping ? 100 : p.energy })); say(s.sleeping ? "睡醒啦，精力满满！" : "晚安… Zzz 💤"); }}>
              {s.sleeping ? "叫醒" : "睡觉"}</button>
            <button className="chip" disabled={s.sleeping || missed} onClick={() => { setS((p) => ({ ...p, mood: Math.min(100, p.mood + 8), energy: Math.max(0, p.energy - 5) })); say("陪玩好开心！🎈"); }}>陪玩</button>
          </div>
          <div className="row">{FOODS.map((f) => (
            <button className="chip" key={f.name} disabled={s.sleeping} onClick={() => feed(f)}>
              {f.emoji} {f.name} {(s.bag[f.name] || 0) > 0 ? `×${s.bag[f.name]}` : `${f.price}金币`}</button>
          ))}</div>
          <div className="chat">
            <div className="msgs">{msgs.slice(-6).map((m, i) => <div key={i} className={m.me ? "me" : ""}>{m.t}</div>)}</div>
            <form onSubmit={sendChat}>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="问企鹅：今天学什么？" />
              <button className="btn" type="submit">发送</button>
            </form>
          </div>
          <div className="note">{cloudEnabled ? "数据保存在 Supabase 云端，换设备不丢失。" : "数据保存在浏览器本地；配置 Supabase 环境变量后自动上云（见 README）。"}每天 9:30 学习提醒，21:00 没打卡企鹅会生气。</div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
