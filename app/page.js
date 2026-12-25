"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { cloudEnabled, loadPetState, savePetState, syncCheckin, syncStudyLog } from "@/lib/supabase";
import { PENGUIN_IMG } from "@/lib/penguin";
import { FOODS, HERO_LINES, ROADMAP, THREE_PASS, PENGUIN_DAY, MILESTONES, PROJECTS,
  EVOLUTION, RAG_PLAN, INTERVIEW_QA, DAYS, RESOURCES, SKILLS, RULES, TOOLBOX, FAQ, PITCH30 } from "@/lib/data";

const START = new Date("2026-12-28T00:00:00+08:00");
const todayStr = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
const defaultState = { coins: 0, bag: {}, full: 80, mood: 85, energy: 90, level: 1, exp: 0,
  checkins: {}, streak: 0, lastCheckin: null, sleeping: false, name: "小企鹅", notes: {} };

export default function Home() {
  const [view, setView] = useState("home");
  const [s, setS] = useState(defaultState);
  const [open, setOpen] = useState(false);
  const [bubble, setBubble] = useState("");
  const [toast, setToast] = useState("");
  const [msgs, setMsgs] = useState([{ me: false, t: "你好呀，我是小企鹅 🐧 问我今天学什么，或者点学习打卡领金币喂我！" }]);
  const [input, setInput] = useState("");
  const [pos, setPos] = useState({ x: null, y: null });
  const [prints, setPrints] = useState([]);
  const [heroLine, setHeroLine] = useState(0);
  const [heroJump, setHeroJump] = useState(false);
  const [confetti, setConfetti] = useState([]);
  const [logMode, setLogMode] = useState("timeline");
  const [tagFilter, setTagFilter] = useState("全部");
  const [query, setQuery] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [focusMin, setFocusMin] = useState(0);
  const [focusLeft, setFocusLeft] = useState(0);
  const drag = useRef(null); const loaded = useRef(false); const wander = useRef(null);
  const say = (t) => { setBubble(t); setTimeout(() => setBubble(""), 3800); };
  const showToast = (t) => { setToast(t); setTimeout(() => setToast(""), 2600); };

  useEffect(() => {
    (async () => {
      let data = cloudEnabled ? await loadPetState() : null;
      if (!data) { try { data = JSON.parse(localStorage.getItem("hello-penguin-pet")); } catch {} }
      if (data) setS({ ...defaultState, ...data });
      loaded.current = true;
    })();
    setPos({ x: window.innerWidth - 130, y: window.innerHeight - 160 });
    const now = new Date();
    if (now.getHours() * 60 + now.getMinutes() >= 570)
      setTimeout(() => say("到学习时间啦，今天的任务开始了吗？📚"), 1500);
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    localStorage.setItem("hello-penguin-pet", JSON.stringify(s));
    if (cloudEnabled) savePetState(s);
  }, [s]);
  // 散步：没拖动、没睡觉、面板没开时缓慢移动并留脚印
  useEffect(() => {
    wander.current = setInterval(() => {
      if (drag.current || open || s.sleeping) return;
      setPos((p) => {
        if (p.x === null) return p;
        const nx = Math.max(10, Math.min(window.innerWidth - 100, p.x + (Math.random() - 0.5) * 160));
        const ny = Math.max(80, Math.min(window.innerHeight - 110, p.y + (Math.random() - 0.5) * 90));
        setPrints((fp) => [...fp.slice(-14), { x: p.x + 34, y: p.y + 74, id: Date.now() + Math.random() }]);
        return { x: nx, y: ny };
      });
    }, 4200);
    return () => clearInterval(wander.current);
  }, [open, s.sleeping]);
  useEffect(() => { // 专注计时
    if (!focusLeft) return;
    const t = setTimeout(() => {
      if (focusLeft === 1) { say("专注完成！太棒了，点学习打卡领金币吧 🎉"); setS((p) => ({ ...p, mood: Math.min(100, p.mood + 10) })); }
      setFocusLeft(focusLeft - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [focusLeft]);

  const today = todayStr();
  const checkedToday = Boolean(s.checkins[today]);
  const dayIdx = Math.floor((Date.now() - START) / 864e5);
  const missed = (() => {
    if (new Date() < START || checkedToday) return false;
    const y = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    return (y >= "2026-12-28" && !s.checkins[y]) || new Date().getHours() >= 21;
  })();

  function checkin() {
    if (checkedToday) { say("今天已经打过卡啦，奖励领过了 🐧"); return; }
    const food = FOODS[Math.floor(Math.random() * FOODS.length)];
    const y = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    const streak = s.lastCheckin === y ? s.streak + 1 : 1;
    const bonus = streak >= 3 ? 10 : 0;
    setS((p) => ({ ...p, coins: p.coins + 30 + bonus,
      bag: { ...p.bag, [food.name]: (p.bag[food.name] || 0) + 1 },
      checkins: { ...p.checkins, [today]: true }, streak, lastCheckin: today,
      mood: Math.min(100, p.mood + 15), exp: p.exp + 20, level: 1 + Math.floor((p.exp + 20) / 100) }));
    if (cloudEnabled) syncCheckin(today, 30 + bonus, food.name);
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
    } else say("金币不够啦，先完成今天的学习任务打卡领金币吧 📚");
  }
  function chatReply(q) {
    if (/今天|学什么|任务/.test(q)) {
      if (dayIdx < 0) return `12 周计划 12 月 28 日开工，还有 ${-dayIdx} 天。第一天：${DAYS[0].title}，独立任务是${DAYS[0].task}。`;
      const d = DAYS[Math.min(dayIdx, 13)];
      return `今天是计划第 ${dayIdx + 1} 天：${d.title}。独立任务：${d.task}。验收：${d.accept}。学完记得打卡领金币喂我！`;
    }
    if (/打卡/.test(q)) { checkin(); return "好嘞，帮你打卡了！"; }
    if (/金币|背包/.test(q)) return `你有 ${s.coins} 金币，背包里：${Object.entries(s.bag).filter(([, n]) => n > 0).map(([k, n]) => `${k}×${n}`).join("、") || "空空的"}。打卡一次领 30 金币 + 随机食物。`;
    if (/专注|计时/.test(q)) { setFocusMin(25); setFocusLeft(25 * 60); return "25 分钟陪学专注开始，我陪着你 🐧"; }
    if (/项目/.test(q)) return "zoyare 的项目有 dsh-chinese、food-locator、本站 Hello Penguin，还有正在孵化的 AI 学习任务管理器，去项目页看看。";
    if (/河南|足球/.test(q)) return "河南队加油！⚽ zoyare 是河南队球迷，也支持德国队和英格兰队。";
    if (/笑话/.test(q)) return "为什么企鹅不用上网？因为它已经在冰（bing）上了。🐧";
    if (/你好|hi/i.test(q)) return "你好呀！我是住在这个网站里的小企鹅，负责监督 zoyare 学习。";
    const m = q.match(/(\d+)\s*([+\-*/x×])\s*(\d+)/);
    if (m) { const a = +m[1], b = +m[3]; const r = m[2] === "+" ? a + b : m[2] === "-" ? a - b : m[2] === "/" ? a / b : a * b; return `${a} ${m[2]} ${b} = ${r}，企鹅算得对吧？`; }
    return "这个问题我还不太懂，我最懂学习计划、打卡和金币。（正式版聊天是本地问答，真 AI 版在 Muse 里）";
  }
  function sendChat(e) {
    e.preventDefault(); const q = input.trim(); if (!q) return; setInput("");
    setMsgs((m) => [...m, { me: true, t: q }, { me: false, t: chatReply(q) }]);
  }
  async function copyEmail() {
    try { await navigator.clipboard.writeText("zoyaire@gmail.com"); showToast("✓ 已复制邮箱 zoyaire@gmail.com"); }
    catch { showToast("邮箱：zoyaire@gmail.com"); }
  }
  function heroClick() {
    setHeroLine((i) => (i + 1) % HERO_LINES.length);
    setHeroJump(true); setTimeout(() => setHeroJump(false), 900);
    const pieces = Array.from({ length: 18 }, (_, i) => ({ id: Date.now() + i,
      x: (Math.random() - 0.5) * 260, y: -(Math.random() * 160 + 40),
      c: ["#e4572e", "#7fb3d5", "#f2c14e", "#7fb069"][i % 4], r: Math.random() * 360 }));
    setConfetti(pieces); setTimeout(() => setConfetti([]), 1000);
  }
  function onDown(e) { drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }
  function onMove(e) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.sx, dy = e.clientY - drag.current.sy;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.current.moved = true;
    setPos({ x: Math.max(0, Math.min(window.innerWidth - 84, drag.current.ox + dx)), y: Math.max(0, Math.min(window.innerHeight - 84, drag.current.oy + dy)) });
  }
  function onUp() { if (drag.current && !drag.current.moved) setOpen((o) => !o); drag.current = null; }

  const heatDays = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(START.getTime() + i * 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    return { d, cls: s.checkins[d] ? "done" : d < today && d >= "2026-12-28" ? "missed" : d === today ? "today" : "" };
  });
  const allTags = ["全部", ...new Set(DAYS.flatMap((d) => d.tags))];
  const shownDays = DAYS.filter((d) =>
    (tagFilter === "全部" || d.tags.includes(tagFilter)) &&
    (!query || (d.title + d.learn + d.task + d.algo).includes(query)));
  const progress = Math.max(0, Math.min(100, Math.round(((dayIdx + 1) / 84) * 100)));
  const nav = [["home", "首页"], ["projects", "项目"], ["log", "学习日志"], ["about", "关于我"]];

  const dayCard = (d) => (
    <div className="card day" key={d.date}>
      <div className="dayhead"><h3>{d.date.slice(5)} · {d.title}</h3>
        <span className={s.checkins[d.date] ? "badge ok" : d.date < today ? "badge miss" : "badge"}>
          {s.checkins[d.date] ? "已打卡 ✅" : d.date < today ? "未打卡" : d.date === today ? "就是今天" : "待开始"}</span></div>
      <p><b>学什么：</b>{d.learn}</p><p><b>独立任务：</b>{d.task}</p>
      <p><b>变式：</b>{d.variant}</p><p><b>C++ 算法：</b>{d.algo}</p>
      <p><b>验收标准：</b>{d.accept}</p>
      <div>{d.tags.map((t) => <span className="tag" key={t}>{t}</span>)}</div>
      {s.notes[d.date] && <p className="notebox">📝 {s.notes[d.date]}</p>}
    </div>
  );

  return (
    <>
      <nav><div className="in">
        <a className="logo" href="#" onClick={(e) => { e.preventDefault(); setView("home"); }}>🐧 Hello, Penguin</a>
        <div className="links">
          {nav.map(([k, t]) => <a key={k} href="#" className={view === k ? "on" : ""}
            onClick={(e) => { e.preventDefault(); setView(k); }}>{t}</a>)}
          <a href="#" onClick={(e) => { e.preventDefault(); setView("about"); setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 60); }}>联系我</a>
        </div>
      </div></nav>

      <div className="wrap">
        {view === "home" && (<>
          <header className="hero">
            <div className="heroStage">
              <span className="spark s1">✦</span><span className="spark s2">✧</span>
              <span className="spark s3">✦</span><span className="spark s4">✧</span>
              {confetti.map((c) => <i key={c.id} className="confetti"
                style={{ "--x": c.x + "px", "--y": c.y + "px", "--r": c.r + "deg", background: c.c }} />)}
              <button className={`heroPenguin${heroJump ? " jump" : ""}`} onClick={heroClick} aria-label="点点小企鹅">
                <img src={PENGUIN_IMG} alt="小企鹅" draggable={false} />
                <span className="eyelid left" /><span className="eyelid right" />
              </button>
            </div>
            <div className="heroBubble">{HERO_LINES[heroLine]}</div>
            <div className="heroTags"><span>FastAPI · 正在攻克 · 第 1 周</span><span>RAG 知识库 · 主项目 · 第 7–9 周</span></div>
            <h1>你好，我是 zoyare 🐧</h1>
            <p>大四学生，专注 Python + AI 应用开发，正在把学习过程做成一个个能演示的项目。页面里住着一只宠物小企鹅——先完成学习任务，才能领金币喂它。</p>
            <button className="btn" onClick={() => setView("projects")}>看项目</button>
            <button className="btn ghost" onClick={() => setView("log")}>学习日志</button>
          </header>

          <section><div className="grid3">
            <div className="card"><h3>🚀 最新项目</h3><p>{PROJECTS[2].t}：{PROJECTS[2].d}</p></div>
            <div className="card"><h3>📝 最新学习笔记</h3><p>{dayIdx < 0 ? `12 月 28 日开工，第一天：${DAYS[0].title}` : `第 ${dayIdx + 1} 天：${DAYS[Math.min(dayIdx, 13)].title}`}</p></div>
            <div className="card"><h3>📈 当前进度</h3>
              <div className="bar"><i style={{ width: progress + "%" }} /></div>
              <p>12 周计划进度 {progress}% · 已打卡 {Object.keys(s.checkins).length} 天 · 连续 {s.streak} 天</p></div>
          </div></section>

          <section><h2>🗺️ 12 周路线图（2026-12-28 → 2027-03-21）</h2>
            <div className="grid">{ROADMAP.map((r) => (
              <div className="card" key={r.w}><div className="dayhead"><h3>{r.w}</h3>{r.tag && <span className="badge ok">{r.tag}</span>}</div>
              <p><b>{r.t}</b></p><p>{r.d}</p></div>))}</div>
          </section>

          <section><h2>🔁 三遍学习法</h2>
            <p className="sub">跟着教程敲会 ≠ 独立会写。每个知识点过三遍，第二天再空白重写昨天的核心代码。</p>
            <div className="grid3">{THREE_PASS.map((x) => <div className="card" key={x.t}><h3>{x.t}</h3><p>{x.d}</p></div>)}</div>
          </section>

          <section><h2>🐧 企鹅的一天</h2>
            <div className="grid">{PENGUIN_DAY.map((x) => (
              <div className="card" key={x.time}><h3>{x.time} · {x.t}</h3><p>{x.d}</p></div>))}</div>
          </section>

          <section><h2>🏆 里程碑墙</h2>
            <div className="grid3">{MILESTONES.map((m) => (
              <div className="card mile" key={m.t}><h3>{m.done ? "✅" : "🥚"} {m.t}</h3><p>{m.d}</p></div>))}</div>
          </section>
        </>)}

        {view === "projects" && (<>
          <section><h2>🚀 项目</h2>
            <div className="grid">{PROJECTS.map((p) => (
              <a className="card proj" key={p.t} href={p.url} target="_blank" rel="noreferrer">
                <div className="dayhead"><h3>{p.t}</h3><span className={p.status === "正在孵化" ? "badge miss" : "badge ok"}>{p.status === "正在孵化" ? "🥚 正在孵化中" : p.status}</span></div>
                <p>{p.d}</p><div>{p.tags.map((t) => <span className="tag" key={t}>{t}</span>)}</div>
              </a>))}</div>
          </section>
          <section><h2>🧬 主项目八步演进</h2>
            <div className="timeline">{EVOLUTION.map((e) => <div className="card" key={e}><p>{e}</p></div>)}</div>
          </section>
          <section><h2>📚 RAG 主项目规划（第 7–9 周）</h2>
            <div className="grid">{RAG_PLAN.map((r) => <div className="card" key={r.t}><h3>{r.t}</h3><p>{r.d}</p></div>)}</div>
          </section>
          <section><h2>🎤 面试追问预演</h2>
            <div className="grid">{INTERVIEW_QA.map((x) => <div className="card" key={x.q}><h3>Q：{x.q}</h3><p>A：{x.a}</p></div>)}</div>
          </section>
        </>)}

        {view === "log" && (<>
          <section><h2>📚 学习日志 · 12 周计划</h2>
            <div className="card" style={{ marginBottom: 16 }}>
              <h3>打卡热力图（2026-12-28 开工，共 12 周 / 84 天）</h3>
              <div className="heat">{heatDays.map((h) => <div key={h.d} className={h.cls} title={h.d} />)}</div>
              <p style={{ marginTop: 10 }}>已打卡 {Object.keys(s.checkins).length} 天 · 连续 {s.streak} 天{checkedToday ? " · 今天已打卡 ✅" : " · 今天还没打卡"} · 红叉格是漏打卡的日子</p>
              <button className="btn" onClick={checkin}>{checkedToday ? "今日已打卡 ✅" : "学习打卡领金币"}</button>
            </div>
            <div className="logtools">
              <input placeholder="🔍 搜索关键词，如 FastAPI / 链表" value={query} onChange={(e) => setQuery(e.target.value)} />
              <button className={`chip${logMode === "timeline" ? " on" : ""}`} onClick={() => setLogMode("timeline")}>时间线</button>
              <button className={`chip${logMode === "cards" ? " on" : ""}`} onClick={() => setLogMode("cards")}>卡片</button>
            </div>
            <div className="row" style={{ marginBottom: 14 }}>
              {allTags.map((t) => <button key={t} className={`chip${tagFilter === t ? " on" : ""}`} onClick={() => setTagFilter(t)}>{t}</button>)}
            </div>
            <h3 className="subhead">前两周 · 14 天详细计划（2026-12-28 → 2027-01-10）</h3>
            {shownDays.length === 0 && <p className="sub">没有匹配的日子，换个关键词试试 🐧</p>}
            {logMode === "timeline"
              ? <div className="timeline">{shownDays.map(dayCard)}</div>
              : <div className="grid">{shownDays.map(dayCard)}</div>}
          </section>
          <section><h2>✍️ 每日笔记模板</h2>
            <div className="card">
              <p>主题 / 核心知识点 / 代码要点 / 易错点 / 还没掌握 / 自测题——学完发给 Muse 整理，或直接写在这里保存到今天：</p>
              <textarea rows={4} value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={"今天学了：\n核心知识点：\n卡在哪里："} />
              <button className="btn" onClick={() => {
                if (!noteDraft.trim()) return;
                setS((p) => ({ ...p, notes: { ...p.notes, [today]: noteDraft.trim() } }));
                if (cloudEnabled) syncStudyLog(today, "每日学习笔记", noteDraft.trim(), []);
                setNoteDraft(""); showToast("笔记已保存到今天 📝");
              }}>保存到今天</button>
            </div>
          </section>
          <section><h2>📖 企鹅书架</h2>
            <div className="grid">{RESOURCES.map((r) => (
              <a className="card proj" key={r.t} href={r.url} target="_blank" rel="noreferrer">
                <div className="dayhead"><h3>{r.t}</h3><span className="badge">{r.tag}</span></div><p>{r.d}</p></a>))}</div>
          </section>
        </>)}

        {view === "about" && (<>
          <section><h2>🐧 关于我</h2>
            <div className="card"><p>你好，我是 <b>zoyare</b>，软件工程大四学生，住在郑州。方向选定 <b>Python + AI 应用开发</b>，为实习就业做准备，同时兼顾考研复试的 C++ 算法机试。做过公众号、GitHub 开源项目、数独与足球模拟器等个人项目，喜欢把想法直接落地为能运行的代码。</p></div>
          </section>
          <section><h2>🌲 技能树</h2><div className="grid3">
            <div className="card"><h3>✅ 已掌握</h3>{SKILLS.mastered.map((x) => <span className="tag" key={x}>{x}</span>)}</div>
            <div className="card"><h3>🌱 正在学</h3>{SKILLS.learning.map((x) => <span className="tag" key={x}>{x}</span>)}</div>
            <div className="card"><h3>🗓️ 计划中</h3>{SKILLS.planned.map((x) => <span className="tag" key={x}>{x}</span>)}</div>
          </div></section>
          <section><h2>🧊 企鹅守则</h2>
            <div className="card">{RULES.map((r) => <p key={r}>🐾 {r}</p>)}</div>
          </section>
          <section><h2>🧰 工具箱</h2>
            <div className="card">{TOOLBOX.map((x) => <span className="tag" key={x}>{x}</span>)}</div>
          </section>
          <section><h2>⚽ 足球角落</h2>
            <div className="card"><p>河南队球迷，也支持德国队和英格兰队。偏好面食，热汤面是企鹅的最爱 🍜</p></div>
          </section>
          <section><h2>❓ FAQ</h2>
            <div className="grid">{FAQ.map((x) => <div className="card" key={x.q}><h3>Q：{x.q}</h3><p>A：{x.a}</p></div>)}</div>
          </section>
          <section><h2>🎤 30 秒面试版</h2><div className="card"><p>{PITCH30}</p></div></section>
          <section id="contact"><h2>📫 联系我</h2>
            <div className="contact">
              <a className="btn" href="https://github.com/zoyare" target="_blank" rel="noreferrer">GitHub · zoyare</a>
              <button className="btn ghost" onClick={copyEmail}>复制邮箱 zoyaire@gmail.com</button>
              <a className="btn ghost" href="mailto:zoyaire@gmail.com">发邮件</a>
            </div>
          </section>
        </>)}

        <footer>Hello, Penguin · Next.js + Supabase + Vercel（开源免费路线）· {cloudEnabled ? "宠物数据保存在 Supabase 云端" : "宠物数据保存在浏览器本地（配置 Supabase 后自动上云）"}</footer>
      </div>

      {/* 脚印 */}
      {prints.map((f) => <span key={f.id} className="footprint" style={{ left: f.x, top: f.y }}>🐾</span>)}
      {/* 宠物企鹅 */}
      {pos.x !== null && (
        <div className={`pet${s.sleeping ? " sleeping" : ""}${missed ? " angry-pet" : ""}`}
          style={{ left: pos.x, top: pos.y, transition: drag.current ? "none" : "left 3.8s ease-in-out, top 3.8s ease-in-out" }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
          onDoubleClick={() => { setPos({ x: window.innerWidth - 130, y: window.innerHeight - 160 }); say("回角落休息啦 🐧"); }}
          title="拖动我，点我打开面板，双击回角落">
          {bubble && <div className="bubble">{bubble}</div>}
          {missed && !s.sleeping && <div className="angry">💢</div>}
          {s.sleeping && <div className="zzz">Zzz 💤</div>}
          <img src={PENGUIN_IMG} alt="宠物小企鹅" draggable={false} />
        </div>
      )}

      {open && (
        <div className="panel">
          <h3>🐧 {s.name} · Lv.{s.level} <span className="exp">经验 {s.exp % 100}/100</span>
            <button className="chip" onClick={() => setOpen(false)}>关闭</button></h3>
          {missed && <div className="note" style={{ color: "var(--red)" }}>💢 有学习任务没打卡，小企鹅生气了！补上打卡才消气。</div>}
          <div>饱腹 {s.full}</div><div className="bar"><i style={{ width: s.full + "%" }} /></div>
          <div>心情 {s.mood}</div><div className="bar red"><i style={{ width: s.mood + "%" }} /></div>
          <div>精力 {s.energy}</div><div className="bar gold"><i style={{ width: s.energy + "%" }} /></div>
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
          <div className="row">
            <span className="note" style={{ margin: 0 }}>陪学专注：</span>
            {[25, 45].map((m) => <button key={m} className="chip" onClick={() => { setFocusMin(m); setFocusLeft(m * 60); say(`${m} 分钟陪学开始，我陪着你 🐧`); }}>{m} 分钟</button>)}
            {focusLeft > 0 && <span className="badge ok">⏳ {String(Math.floor(focusLeft / 60)).padStart(2, "0")}:{String(focusLeft % 60).padStart(2, "0")}</span>}
            {focusLeft > 0 && <button className="chip" onClick={() => setFocusLeft(0)}>结束</button>}
          </div>
          <div className="chat">
            <div className="msgs">{msgs.slice(-6).map((m, i) => <div key={i} className={m.me ? "me" : ""}>{m.t}</div>)}</div>
            <form onSubmit={sendChat}>
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="问企鹅：今天学什么？" />
              <button className="btn" type="submit">发送</button>
            </form>
          </div>
          <div className="note">{cloudEnabled ? "数据保存在 Supabase 云端，换设备不丢失。" : "数据保存在浏览器本地；配置 Supabase 环境变量后自动上云（见 README）。"}每天 9:30 学习提醒，21:00 没打卡企鹅会生气。聊天为本地问答，真 AI 版在 Muse 里。</div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
