// Static site content ported from the Hello, Penguin prototype.
export const PLAN_START = "2026-12-28";
export const PLAN_DAYS = 84;

export interface RoadStage {
  wk: string; title: string; sub: string; when: string;
  learn: string[]; out: string[];
}
export const ROAD: RoadStage[] = [
  { wk: "1", title: "核心语法", sub: "01–06 · 已实操 4/6", when: "模块一 · 进行中（01/02/03/04 已实操）",
    learn: ["01 数据存储与运算 ✅ 已实操", "02 流程控制 ✅ 已实操", "03 容器 ✅ 已实操：推导式、合并去重排序、邮箱验证、回文、解包交换、选课集合、购物车字典", "04 函数 ✅ 已实操：定义与调用、参数与多返回值、作用域与 global、关键字参数、lambda，购物车与教务系统函数拆分", "05 模块", "06 面向对象基础"],
    out: ["01/02/03/04 能独立写出并讲清", "核心语法六章全部过完再进 AI 应用", "AI 学习任务管理器后排，不赶工"] },
  { wk: "2", title: "AI应用", sub: "大模型 API 与 RAG", when: "模块二 · 未开始",
    learn: ["大模型 API 调用与 Function Calling", "RAG：文档切分、Embedding、向量检索、带引用回答", "Agent / LangGraph demo"],
    out: ["一个能演示的 AI 小应用", "RAG 项目：上传、提问、带引用回答"] },
  { wk: "3", title: "爬虫", sub: "数据采集", when: "模块三 · 未开始",
    learn: ["HTTP 请求与网页解析", "数据清洗与存储", "遵守 robots 与站点规则"],
    out: ["一个合规的数据采集练习"] },
  { wk: "4", title: "数据分析", sub: "NumPy 与 Pandas", when: "模块四 · 未开始",
    learn: ["NumPy、Pandas 数据处理", "数据可视化与简单统计"],
    out: ["一份数据分析练习与结论"] },
  { wk: "5", title: "Web", sub: "FastAPI 与部署", when: "模块五 · 未开始",
    learn: ["FastAPI：路由、Pydantic、接口文档", "数据库与部署", "简历与实习投递"],
    out: ["项目可部署、可演示", "开始投递 AI 应用开发相关实习"] },
];

export interface PlanNote {
  date: string; // YYYY-MM-DD
  label: string; title: string; tags: string[]; body: string; check: string;
}
export const PLAN_NOTES: PlanNote[] = [
  { date: "2026-12-28", label: "12 月 28 日 · 周一", title: "01 数据存储与运算（已实操）", tags: ["Python", "核心语法"],
    body: "变量、数据类型、input 输入与 int 类型转换、运算符。已实操完成。",
    check: "能独立写出输入、转换与运算并讲清类型" },
  { date: "2026-12-29", label: "12 月 29 日 · 周二", title: "02 流程控制（已实操）", tags: ["Python", "核心语法"],
    body: "if/elif 条件、while/for 循环、嵌套循环、登录重试、match/case、datetime 处理。已实操完成。",
    check: "能独立写出条件与循环并处理边界" },
  { date: "2026-12-30", label: "12 月 30 日 · 周三", title: "03 容器实操（已实操）", tags: ["Python", "核心语法"],
    body: "列表、元组、集合、字典与字符串：推导式、合并去重排序、邮箱验证、回文判断、解包交换、选课集合、购物车字典。已实操完成，核心语法进度 3/6。",
    check: "能独立选用合适容器并写出增删改查与推导式" },
  { date: "2026-12-31", label: "12 月 31 日 · 周四", title: "04 函数（已实操）", tags: ["Python", "核心语法"],
    body: "函数定义与调用、参数与多返回值（逗号打包成元组、解包接收）、作用域与 global、关键字参数、lambda 匿名函数、函数说明文档 docstring。用购物车管理和教务系统两个小系统练函数拆分：增删改查、统计、菜单分发各自成函数；另做成绩统计、等级判定、回文判断、秒数换算等练习，代码已实跑验证。保底与进阶练习未提交，不记为完成。核心语法进度 4/6，1 月 1 日元旦轻量。",
    check: "能独立定义带参数与返回值的函数并复用，能讲清多返回值与 global 的作用" },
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
