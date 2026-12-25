// Hello, Penguin 内容数据（与 Muse 云端版一致）
export const START = "2026-12-28";
export const FOODS = [
  { name: "小鱼干", price: 8, full: 18, mood: 4, emoji: "🐟" },
  { name: "热牛奶", price: 10, full: 14, mood: 8, emoji: "🥛" },
  { name: "冰淇淋", price: 12, full: 10, mood: 14, emoji: "🍦" },
  { name: "热汤面", price: 18, full: 32, mood: 10, emoji: "🍜" },
];
export const HERO_LINES = [
  "Hello, World! 点点我试试",
  "12 月 28 日正式开工，蛋已经在孵了",
  "先学习，后吃饭，这是企鹅守则",
  "今天的 C++ 算法题做了吗？",
  "空白重写，才算真的会了",
  "河南队加油！⚽",
  "热汤面是我的最爱 🍜",
  "卡住 20 分钟，只求一个提示哦",
  "12 周后，简历上见真章",
];
export const ROADMAP = [
  { w: "第 1–2 周", t: "Python 工程化 + 第一个 AI 小应用", d: "函数/类/异常/JSON、FastAPI、大模型 API，产出能演示的 AI 学习任务管理器。", tag: "正在攻克" },
  { w: "第 3–4 周", t: "后端与数据基础", d: "SQL、数据库设计与 ORM、Linux、鉴权与统一错误返回，项目有完整数据流。" },
  { w: "第 5–6 周", t: "机器学习与深度学习基础", d: "NumPy/Pandas、Embedding、Transformer 直观原理、PyTorch 基础。" },
  { w: "第 7–9 周", t: "主项目：RAG 知识库问答", d: "文档切分、向量检索、引用来源、幻觉控制与效果评估。", tag: "主项目" },
  { w: "第 10–11 周", t: "Agent、部署与项目打磨", d: "Tool Calling、Docker、部署、测试与项目包装。" },
  { w: "第 12 周", t: "简历与实习投递", d: "项目复盘、面试准备、投递实习，考研成绩出来后按分支调整。" },
];
export const THREE_PASS = [
  { t: "第一遍 · 跟敲理解", d: "跟着教程写，但每写一段先猜它要做什么、输出是什么，再运行验证。" },
  { t: "第二遍 · 关掉重写", d: "关掉视频和原代码，只看需求，从空白文件重新实现。卡住超过 20 分钟，只看一个提示。" },
  { t: "第三遍 · 改变需求", d: "给原功能加变化：参数校验、换输入、处理异常、存数据库。能改出来，才算掌握。" },
];
export const PENGUIN_DAY = [
  { time: "09:30", t: "催学习", d: "冒出来喊 zoyare 开始今天的任务" },
  { time: "上午", t: "陪学", d: "专注计时 25/45 分钟，陪着一起学" },
  { time: "学完", t: "领金币吃饭", d: "打卡领 30 金币 + 随机食物，喂小企鹅" },
  { time: "21:00", t: "检查打卡", d: "没打卡就生气 💢，补上才消气" },
  { time: "晚上", t: "睡觉恢复", d: "冒 Zzz，精力满自动醒" },
];
export const MILESTONES = [
  { t: "12-28 开工", d: "第一天：命令行学习任务管理器", done: false },
  { t: "第 1 周末", d: "空白重建 FastAPI + AI 拆分接口", done: false },
  { t: "第 2 周末", d: "能演示的 AI 小应用上线 GitHub", done: false },
  { t: "第 6 周", d: "讲清 Embedding 与向量相似度", done: false },
  { t: "第 9 周", d: "RAG 主项目完整演示", done: false },
  { t: "第 12 周", d: "简历完成，开始投实习", done: false },
];
export const PROJECTS = [
  { t: "dsh-chinese", d: "把 DeepSeek Harness 变成全中文体验：界面中文化、中文回复指令与工具描述翻译的非官方社区插件，带自动化 CI/CD。", tags: ["JavaScript", "开源", "i18n"], url: "https://github.com/zoyare/dsh-chinese", status: "已开源" },
  { t: "food-locator 美食定位", d: "在地图上发现、记录和分享身边的美食。Next.js + Supabase + 高德地图，已部署上线。", tags: ["Next.js", "Supabase", "TypeScript"], url: "https://github.com/zoyare/food-locator", status: "已上线" },
  { t: "Hello, Penguin（本站）", d: "可爱企鹅风个人网站：学习日志、项目展示，还有一只先学习打卡才能喂的宠物小企鹅。", tags: ["Next.js", "Vercel", "Supabase"], url: "https://github.com/zoyare/hello-penguin", status: "已上线" },
  { t: "专家级数独网页版", d: "高难度数独的网页实现，生成与求解逻辑完整。", tags: ["JavaScript", "算法"], url: "https://github.com/zoyare", status: "已完成" },
  { t: "Copero 足球生涯模拟器", d: "纯单文件 HTML/JS 文本模拟器：中国低级别联赛到中超、欧洲五大联赛，隐藏潜力随机机制。", tags: ["HTML/JS", "单文件"], url: "https://github.com/zoyare", status: "已完成" },
  { t: "AI 学习任务管理器", d: "12 周计划主线项目：输入学习目标，AI 拆分任务，保存、查看、打卡。正在孵化中 🥚", tags: ["Python", "FastAPI", "RAG"], url: "https://github.com/zoyare", status: "正在孵化" },
];
export const EVOLUTION = [
  "第 1 步：命令行任务管理器（函数/列表/字典/JSON）",
  "第 2 步：面向对象重构（Task / TaskManager 类）",
  "第 3 步：FastAPI 服务化（增删改查接口）",
  "第 4 步：接入大模型 API，AI 拆分学习目标",
  "第 5 步：结构化输出与解析兜底、流式返回",
  "第 6 步：SQLite 持久化，历史记录可查",
  "第 7 步：演示页面 + 测试 + README 包装",
  "第 8 步：演进为 RAG 知识库问答主项目",
];
export const RAG_PLAN = [
  { t: "文档处理", d: "解析与切分：按标题/段落切，保留来源信息，切分大小可调并记录效果。" },
  { t: "向量检索", d: "Embedding + 向量数据库，相似度召回，必要时重排序。" },
  { t: "可信回答", d: "答案带引用来源；检索不到就明说，减少幻觉。" },
  { t: "效果评估", d: "准备测试问题集，记录答对/答错/无依据，迭代切分与 Prompt。" },
  { t: "工程意识", d: "缓存、超时、重试、成本与响应速度都要心里有数。" },
];
export const INTERVIEW_QA = [
  { q: "为什么用 RAG，不直接把文档塞给大模型？", a: "文档长、会更新、要引用来源。RAG 只检索相关片段，成本低、答案可溯源、知识更新不用重新训练。" },
  { q: "文档怎么切分？切多大？", a: "按语义结构切（标题/段落），大小在上下文完整和检索精度间权衡，用测试问题集验证效果再调。" },
  { q: "模型返回格式不对怎么办？", a: "Prompt 约定结构化 JSON + 解析校验，失败重试或友好报错，绝不让脏数据进数据库。" },
  { q: "接口超时/模型挂了怎么办？", a: "设超时、有限重试、明确错误返回；AI 功能故障不影响核心接口。" },
  { q: "这个项目你独立写了多少？", a: "三遍学习法：跟敲、空白重写、需求变式。核心接口能现场空白重写并讲清数据流。" },
];
// 前两周 14 天：date, title, learn, task, variant, algo, accept, tags
export const DAYS = [
  ["2026-12-28","函数、列表、字典、JSON","函数参数与返回值；列表/字典增删改查；文件读写与 JSON","命令行学习任务管理器：添加/查看/标记完成，存 JSON 重启可读","空标题或负数分钟提示不崩溃；只看未完成","数组遍历或二分查找","关掉资料能重写添加、查看、保存、读取",["Python","JSON"]],
  ["2026-12-29","类、异常、模块","类与对象、try/except、多模块导入、虚拟环境","任务管理器重构为面向对象：Task + TaskManager","删除任务；按分钟排序；JSON 损坏友好提示","移除元素或有序数组平方","能解释每个类负责什么，空白写简单类和异常",["Python","面向对象"]],
  ["2026-12-30","HTTP 与 API 调用","GET/POST、状态码、请求头体、JSON 解析、超时处理、环境变量存密钥","调用公开 API 并解析整理字段打印","输入关键词查询；结果存 JSON；错误地址不崩溃","哈希表计数（字母异位词）","讲清请求去哪、带什么、返回什么、失败怎么办",["HTTP","API"]],
  ["2026-12-31","FastAPI 入门","路由、路径/查询参数、Pydantic 模型、状态码、接口文档","任务管理器变 FastAPI：GET/POST/PATCH 接口","标题非空、分钟>0；不存在返回 404","两数之和（哈希表）","空白写出 GET 和 POST 接口并测试通过",["FastAPI","Pydantic"]],
  ["2027-01-01","接口完善与 Git","DELETE 接口、统一错误返回、Git 提交推送、README","补删除接口；代码推 GitHub；README 写清运行方式","只看未完成；统计总数/已完成/总分钟","反转字符串","别人按 README 能跑；讲清最近提交",["FastAPI","Git"]],
  ["2027-01-02","接入大模型 API","模型 API 结构、Prompt 组织、密钥环境变量、超时处理","POST /ai/plan：输入目标返回拆分任务并保存","限制输入长度；AI 失败明确提示不影响原接口","栈或队列基础","演示输入目标→AI拆分→保存→查看全流程",["大模型API","Prompt"]],
  ["2027-01-03","空白重建与复盘","不学新内容，空白重建核心版","90 分钟重建 FastAPI 任务接口 + AI 拆分接口","列薄弱点只复习薄弱点；写复盘","重做本周错题","核心接口独立写出；列 2–3 个薄弱点",["复盘","空白重写"]],
  ["2027-01-04","补薄弱点 + 工程基础","定向复习、路径处理、环境变量、日志、目录结构","项目目录整理：入口/业务/配置分开，关键操作加日志","删环境变量给清楚报错而非堆栈崩溃","链表基础","说清每个文件负责什么，换机器按 README 能跑",["工程化"]],
  ["2027-01-05","真实模型与结构化输出","真实调用模型、Prompt 设计、结构化 JSON、解析兜底","/ai/plan 接真实模型，返回固定格式任务列表并校验","换不同目标测试；过长输入截断提示","反转链表","解释 Prompt 设计与返回不可靠的处理",["大模型API","结构化输出"]],
  ["2027-01-06","流式输出与稳定性","流式原理、超时重试限流、响应时间观察","AI 接口流式返回或生成中状态；加超时与耗时记录","模拟慢响应，其他接口仍可用","双指针","讲清流式与非流式区别、超时为何要设",["流式","稳定性"]],
  ["2027-01-07","数据持久化入门","SQLite 基础、建表增删改查","任务与 AI 历史存 SQLite，重启不丢","查某天历史；删一条历史","二叉树遍历（递归）","画表结构写常用 SQL；重启数据还在",["SQLite","数据库"]],
  ["2027-01-08","简单演示页面","最小 HTML、fetch 调接口、DOM 展示","页面：输入目标→生成→显示任务，可标记完成","生成中按钮禁用+加载状态；报错有提示","二叉树层序遍历","不用接口文档，只用页面完整演示",["前端","fetch"]],
  ["2027-01-09","测试、README 与包装","pytest 基础、接口测试、README 包装","核心接口各至少 1 个测试；README 补齐；推 GitHub","故意改坏接口，测试能发现","重做本周最难题","测试全绿；陌生人看 README 能跑起来",["测试","README"]],
  ["2027-01-10","两周验收与复盘","空白重建核心链路、3 分钟讲项目、两周复盘","重建 FastAPI+模型调用+数据保存；确认第三周方向","录/写 3 分钟项目讲解","算法约 12 题错题记录","能演示的 AI 小应用在 GitHub；核心接口空白重写",["里程碑","复盘"]],
].map(([date,title,learn,task,variant,algo,accept,tags])=>({date,title,learn,task,variant,algo,accept,tags}));
export const RESOURCES = [
  { t: "黑马 Python+AI 大模型", d: "只看函数、数据容器、文件、异常、面向对象章节", url: "https://www.bilibili.com/video/BV1h1VbzHER2/", tag: "B站" },
  { t: "黑马 FastAPI 从入门到实战", d: "路由、参数、Pydantic、异常处理", url: "https://www.bilibili.com/video/BV1zV2QBtE39/", tag: "B站" },
  { t: "黑马 RAG 与 Agent 实战", d: "第 7 周起系统看，前置部分第 2 周挑看", url: "https://www.bilibili.com/video/BV1yjz5BLEoY/", tag: "B站" },
  { t: "代码随想录 Carl", d: "C++ 算法按数组→链表→哈希表顺序挑题", url: "https://www.bilibili.com/video/BV1WK4y1R71x", tag: "算法" },
  { t: "廖雪峰 Python 教程", d: "中文系统，适合查章节快速跳读", url: "https://www.liaoxuefeng.com/wiki/1016959663602400", tag: "文字教程" },
  { t: "Python 官方教程中文版", d: "权威参考，查语法和标准库", url: "https://docs.python.org/zh-cn/3/tutorial/index.html", tag: "官方文档" },
  { t: "FastAPI 官方教程", d: "按主题分节，代码可直接运行验证", url: "https://fastapi.tiangolo.com/tutorial/", tag: "官方文档" },
  { t: "Exercism Python track", d: "免费练习带自动测试，专治跟敲会独立不会", url: "https://exercism.org/tracks", tag: "练手" },
  { t: "代码随想录网站", d: "算法路线：数组→链表→哈希→字符串→双指针→栈队列→二叉树…", url: "https://programmercarl.com/about/", tag: "算法" },
];
export const SKILLS = {
  mastered: ["Python（Streamlit、pandas）","Node.js","MySQL","HTML/JS 单文件前端","Next.js / React","GitHub Actions CI/CD"],
  learning: ["FastAPI","大模型 API 与 Prompt","RAG 检索增强","Agent 与工具调用","C++ 算法（复试机试）"],
  planned: ["向量数据库","Docker 与部署","PyTorch 基础","TypeScript 进阶"],
};
export const RULES = [
  "先学习，后吃饭：打卡才有金币喂企鹅",
  "三遍学习法：跟敲 → 空白重写 → 需求变式",
  "卡住 20 分钟，只求一个提示，不抄答案",
  "每天一道 C++ 算法，兼顾复试机试",
  "学完写日志，企鹅和网站一起更新",
];
export const TOOLBOX = ["GitHub","Vercel","Supabase","WSL2 Ubuntu","JetBrains","Qoder","PowerShell","PlantUML"];
export const FAQ = [
  { q: "为什么选 Python + AI 应用开发？", a: "本科实习阶段，AI 应用开发更落地：模型 API、RAG、Agent 生态都在 Python，再补后端能力。" },
  { q: "考研和实习怎么兼顾？", a: "双线准备：成绩出来前主线 Python+AI、每日算法用 C++；进复试切机试，没进全力投实习。" },
  { q: "这个网站怎么做的？", a: "Next.js + Supabase + Vercel，开源免费路线，代码在 GitHub，企鹅数据存云端。" },
  { q: "企鹅为什么生气？", a: "哪天学习任务没打卡它就生气，补上打卡领到奖励才消气——这是监督机制。" },
];
export const PITCH30 = "你好，我是 zoyare，软件工程大四。方向是 Python + AI 应用开发，正在用 12 周计划把学习做成能演示的项目：已上线美食定位、开源 dsh-chinese，主线项目是 FastAPI + 大模型 API 的 AI 学习任务管理器，接下来做 RAG 知识库问答。我的学习方法是三遍法——跟敲、空白重写、需求变式，核心代码能独立写出并讲清数据流。";
