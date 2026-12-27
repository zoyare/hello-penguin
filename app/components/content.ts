// Static site content ported from the Hello, Penguin prototype.
export const PLAN_START = "2026-12-28";
export const PLAN_DAYS = 84;

export interface RoadStage {
  wk: string; title: string; sub: string; when: string;
  learn: string[]; out: string[];
}
export const ROAD: RoadStage[] = [
  { wk: "1–2", title: "Python 工程化", sub: "第一个 AI 小应用", when: "第 1–2 周 · 12 月 28 日起",
    learn: ["函数、类、异常、文件与 JSON", "Git 与 GitHub 工作流", "HTTP、REST API、JSON", "FastAPI：路由、Pydantic、接口文档", "大模型 API、Function Calling、RAG 带引用、LangGraph demo"],
    out: ["一个能演示的 AI 小应用（任务管理器）", "代码上 GitHub，README 写清运行方式", "能讲清请求如何到达后端、后端如何调模型"] },
  { wk: "3–4", title: "后端与数据", sub: "SQL 与算法基础", when: "第 3–4 周",
    learn: ["SQL：增删改查、连接查询、索引", "数据库设计与 ORM", "Linux 命令、环境变量、日志", "鉴权、参数校验、统一错误返回", "数组、哈希表、栈、队列、链表"],
    out: ["给项目加上数据存储与历史记录", "约 30 道基础算法题 + 错题记录", "能设计简单表结构并写常用 SQL"] },
  { wk: "5–6", title: "AI 基础", sub: "ML 与深度学习直觉", when: "第 5–6 周",
    learn: ["训练集/测试集、过拟合、评价指标", "NumPy、Pandas 数据处理", "神经网络、Embedding、Transformer 直觉", "PyTorch：Tensor、训练与推理流程"],
    out: ["一个小型文本分类 / 情感分析练习", "一份用自己的话写的 AI 概念笔记", "能解释 Embedding 与向量相似度"] },
  { wk: "7–9", title: "RAG 主项目", sub: "知识库问答", when: "第 7–9 周 · 主项目",
    learn: ["文档解析与切分、Embedding", "向量数据库、检索与重排序", "引用来源、幻觉控制", "效果评估：测试问题与答错记录"],
    out: ["完整 RAG 项目：上传、提问、带引用回答", "README 写清架构、选型、难点与优化", "能回答为什么切分、为什么向量检索"] },
  { wk: "10–11", title: "Agent 与部署", sub: "项目打磨", when: "第 10–11 周",
    learn: ["Tool Calling / Agent 基本流程", "Docker、部署、密钥管理", "基础测试、日志与异常处理"],
    out: ["主项目可部署、可复现", "项目演示截图 / 视频", "简历项目描述：背景、职责、难点、结果"] },
  { wk: "12", title: "简历与投递", sub: "面试冲刺", when: "第 12 周 · 3 月中旬",
    learn: ["Python、FastAPI、数据库、RAG 高频面试题", "算法重点复习：哈希、双指针、二分、树"],
    out: ["一版突出两个项目的简历", "开始投递 AI 应用开发相关实习", "按面试反馈回补短板"] },
];

export interface PlanNote {
  date: string; // YYYY-MM-DD
  label: string; title: string; tags: string[]; body: string; check: string;
}
export const PLAN_NOTES: PlanNote[] = [
  { date: "2026-12-28", label: "12 月 28 日 · 周一", title: "函数、列表、字典与 JSON", tags: ["Python"],
    body: "独立任务：写命令行「学习任务管理器」——添加、查看、标记完成，保存到 JSON，重启后仍能读取。变式：空标题和负数分钟不能让程序崩溃。",
    check: "关掉资料能重写添加、查看、保存、读取" },
  { date: "2026-12-29", label: "12 月 29 日 · 周二", title: "类、异常与模块拆分", tags: ["Python"],
    body: "把任务管理器重构为面向对象版：Task 与 TaskManager 各管一摊。变式：删除任务、按分钟数排序、JSON 损坏时友好提示。",
    check: "能解释每个类负责什么，空白写出简单类与异常处理" },
  { date: "2026-12-30", label: "12 月 30 日 · 周三", title: "HTTP 与 API 调用", tags: ["Python", "AI"],
    body: "GET / POST、状态码、请求头与请求体。调用公开 API 并解析 JSON，练超时与失败处理；密钥只放环境变量。",
    check: "能讲清请求发到哪里、带什么参数、失败怎么办" },
  { date: "2026-12-31", label: "12 月 31 日 · 周四", title: "FastAPI 入门", tags: ["FastAPI", "Python"],
    body: "把任务管理器改造成接口服务：GET /tasks、POST /tasks、PATCH 完成任务。变式：参数校验 + 不存在的任务返回 404。",
    check: "空白写出一个 GET 和一个 POST 接口并测试通过" },
  { date: "2027-01-01", label: "1 月 1 日 · 周五", title: "元旦轻量：Git 与 README（半天）", tags: ["Git", "复盘"],
    body: "元旦只学半天：整理项目成仓库推上 GitHub，README 写清安装、启动和接口列表；下午休息，不赶进度。",
    check: "别人按 README 能运行，能解释最近几次提交" },
  { date: "2027-01-02", label: "1 月 2 日 · 周六", title: "接入大模型 API", tags: ["AI", "FastAPI"],
    body: "新增 POST /ai/plan：输入学习目标，AI 拆成任务并保存。演示完整流程，并处理调用失败与限流。",
    check: "完整演示「输入目标 → AI 拆分 → 保存 → 查看」" },
  { date: "2027-01-03", label: "1 月 3 日 · 周日", title: "上午空白重建、下午休息", tags: ["复盘", "C++ 算法"],
    body: "上午不学新内容：90 分钟在空白文件夹重建核心版，对照原项目列出写不出来的地方，写本周复盘；下午休息。本周算法：每天 1 道 C++ 简单题。",
    check: "核心接口能独立写出并运行，列出 2–3 个薄弱点" },
  { date: "2027-01-04", label: "1 月 4 日 · 周一", title: "Function Calling", tags: ["AI", "FastAPI"],
    body: "让大模型通过 Function Calling 调用自己的工具函数（如查任务、加任务）：定义工具 schema，解析模型返回的调用参数并执行，再把结果回给模型。变式：参数不合法时友好报错，不让程序崩溃。",
    check: "能讲清工具定义、调用、回传结果的完整流程" },
  { date: "2027-01-05", label: "1 月 5 日 · 周二", title: "RAG 带引用", tags: ["AI", "RAG"],
    body: "最小 RAG：文档切分、Embedding、向量检索，回答必须带引用来源；检索不到就明确说不知道，不编造。变式：问一个文档里没有的问题，确认它不幻觉。",
    check: "能解释为什么切分、为什么向量检索，引用如何对应原文" },
  { date: "2027-01-06", label: "1 月 6 日 · 周三", title: "LangGraph demo", tags: ["AI", "Agent"],
    body: "用 LangGraph 搭一个最小 Agent demo：节点、边与状态，把前面的工具调用或 RAG 串成多步流程。变式：某一步失败时走兜底分支而不是整条链崩掉。",
    check: "能画出 demo 的节点与状态流转，讲清每步输入输出" },
  { date: "2027-01-07", label: "1 月 7 日 · 周四", title: "数据持久化：SQLite 入门", tags: ["Python", "FastAPI"],
    body: "任务数据存入 SQLite，AI 拆分历史（目标、时间、生成的任务）一并保存。变式：查询某天的历史记录，删除一条记录。",
    check: "能画出表结构并写常用 SQL，重启服务数据不丢" },
  { date: "2027-01-08", label: "1 月 8 日 · 周五", title: "简单演示页面", tags: ["FastAPI", "AI"],
    body: "最小 HTML 页面用 fetch 调自己的接口：输入目标 → 生成 → 显示 AI 拆分的任务，还能查看并标记完成。生成中按钮禁用，报错有提示。",
    check: "不打开接口文档，只用页面就能完整演示" },
  { date: "2027-01-09", label: "1 月 9 日 · 周六", title: "测试、README 与项目包装", tags: ["Python", "复盘"],
    body: "pytest 给任务增删改查和 AI 接口各写至少 1 个测试；README 补齐背景、功能、架构、运行步骤和演示截图。变式：故意改坏接口，确认测试能发现。",
    check: "测试全绿，陌生人看 README 能理解并跑起来" },
  { date: "2027-01-10", label: "1 月 10 日 · 周日", title: "两周验收与复盘", tags: ["复盘", "C++ 算法"],
    body: "空白重建核心链路 90 分钟；用 3 分钟讲清项目做了什么、怎么实现、难点在哪；复盘两周的独立写代码能力和算法题完成情况。",
    check: "里程碑：可演示的 AI 小应用 + GitHub + 完整 README，C++ 约 12 道题" },
];

export const RESOURCES = [
  { kind: "B 站视频", title: "黑马程序员《Python + AI 大模型零基础到项目实战》",
    desc: "第 1–2 周只看函数、数据容器、文件操作、异常和面向对象章节，其余跳过。",
    url: "https://www.bilibili.com/video/BV1h1VbzHER2/" },
  { kind: "B 站视频", title: "黑马程序员《Python Web 开发：FastAPI 从入门到实战》",
    desc: "先看路由、参数、Pydantic 和异常处理；ORM 与完整项目等第 3–4 周。",
    url: "https://www.bilibili.com/video/BV1yjz5BLEoY/" },
  { kind: "B 站视频", title: "黑马程序员《大模型 RAG 与 Agent 智能体项目实战》",
    desc: "模型接入和提示词部分第 2 周挑着看，RAG 与 Agent 等主项目阶段再系统学。",
    url: "https://www.bilibili.com/video/BV1zV2QBtE39/" },
  { kind: "练手写", title: "Exercism（Python / C++ track）",
    desc: "带自动测试的练习题，做完立刻知道对错，专治「跟着敲会、自己写不会」。",
    url: "https://exercism.org/tracks" },
  { kind: "刷算法", title: "代码随想录",
    desc: "C++ 每日一题的路线图：数组 → 链表 → 哈希表 → 字符串 → 栈与队列 → 二叉树，不随机刷。",
    url: "https://programmercarl.com/about/" },
  { kind: "查细节", title: "廖雪峰 Python 教程",
    desc: "文字版可快速跳读，查函数、面向对象、错误处理等章节比拖视频快。",
    url: "https://www.liaoxuefeng.com/wiki/1016959663602400" },
  { kind: "官方文档", title: "FastAPI 官方教程",
    desc: "按主题分节，直接跳到路径参数、查询参数、请求体；代码块可运行验证。",
    url: "https://fastapi.tiangolo.com/tutorial/" },
  { kind: "官方文档", title: "Python 官方教程（中文版）",
    desc: "查语法和标准库的权威参考。遇到报错：先读报错，再查文档，最后才求提示。",
    url: "https://docs.python.org/zh-cn/3/tutorial/index.html" },
];

export const FOODS_UI = [
  { key: "fish", emoji: "🐟", name: "小鱼干", price: 8, desc: "最爱 · 饱腹 +22 · 心情 +4" },
  { key: "noodle", emoji: "🍜", name: "热汤面", price: 18, desc: "最顶饱 · 饱腹 +38 · 心情 +8" },
  { key: "icecream", emoji: "🍦", name: "冰淇淋", price: 12, desc: "心情大涨 · 饱腹 +8 · 心情 +16" },
  { key: "milk", emoji: "🥛", name: "热牛奶", price: 10, desc: "暖呼呼补精力 · 饱腹 +12 · 精力 +10" },
] as const;

export const PLAYS_UI = [
  { key: "pat", emoji: "🖐️", name: "摸摸头", desc: "轻轻的 · 心情 +8" },
  { key: "skate", emoji: "⛸️", name: "陪滑冰", desc: "最开心 · 心情 +16 · 精力 -10" },
  { key: "toss", emoji: "🐟", name: "抛接小鱼", desc: "练反应 · 心情 +13 · 精力 -6" },
  { key: "spin", emoji: "🌀", name: "转圈圈", desc: "晕乎乎 · 心情 +11 · 精力 -5" },
] as const;

export function addDaysStr(dateStr: string, n: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function dateLabel(dateStr: string): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const wk = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m} 月 ${d} 日 · ${wk}`;
}
