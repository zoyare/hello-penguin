# Hello, Penguin 🐧

**Live Demo：https://www.hellopengu.bond**

![Hello, Penguin 站点截图](https://www.hellopengu.bond/og.png)

> 演示 GIF 待补（将用真实界面录制，不使用生成图冒充）。

**English summary:** Hello, Penguin is zoyare's personal website — a cute penguin-themed site combining an internship portfolio with a learning log. A pet penguin named Pengu lives on the page: finish the daily study check-in to earn coins and food to feed it, and it gets angry if you skip a day. Built with Next.js 15 + React 19, Supabase and Vercel. Live at https://www.hellopengu.bond.

zoyare 的个人网站：可爱企鹅风，兼顾实习展示与学习记录。页面里住着一只宠物小企鹅——先完成每天的学习任务打卡，才能领金币和食物喂它；漏打卡它会生气。

- GitHub：https://github.com/zoyare
- 邮箱：zoyaire@gmail.com

## 技术栈（开源免费路线）

- **Next.js 15 + React 19**（开源）
- **Supabase**（开源，PostgreSQL）：宠物状态 / 打卡 / 学习日志云端保存，免费版够用
- **Vercel**：部署，免费额度

界面与 Muse 里的 Hello, Penguin 云端版逐行对齐（见 `ALIGNMENT.md`）。数据共用安全版：Supabase 是唯一数据源，访客只读，主人用 PIN 解锁（记住设备 90 天），写操作走 Vercel 服务端 API。

## 本地运行

```bash
npm install
npm run dev   # http://localhost:3000
npm test      # 宠物逻辑回归测试（隔离数据）
```

## 配置 Supabase（让数据上云、换设备不丢失）

1. 打开 https://supabase.com ，用 GitHub 登录，免费创建一个项目（区域选 Singapore 即可）。
2. 进入项目的 **SQL Editor**，把 `supabase/schema.sql` 的内容粘贴执行（建 `pet_state` / `checkins` / `study_logs` 三张表）。
3. 在 **Project Settings → API** 里复制 `Project URL` 和 `anon public` key。
4. 在 Vercel 项目 **Settings → Environment Variables** 里添加：
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public key
5. 在 Vercel 里 Redeploy 一次即可；打卡后在 Supabase 的 `pet_state` 表能看到数据即成功。

> 注意：anon/publishable key 是公开密钥，可以放前端；安全迁移后它只能读公开的打卡与学习日志，读不到含聊天记录的 `pet_state`。secret key（`sb_secret_`）绝不能放前端或 GitHub，只能填 Vercel 服务端环境变量（见下一节）。

## 配置安全版主人模式（访客只读，必填）

正式版读状态公开，打卡/喂食/陪玩/写日志/AI 聊天都要主人身份：浏览器输一次 PIN 后 Cookie 记住设备 90 天；Muse 云端版服务端用同步密钥调用同一 API。

1. 打开 Supabase 项目 **Project Settings → API Keys**，复制 secret key（新版以 `sb_secret_` 开头，等同旧 `service_role`）（不要发聊天、不要截图外传）。
2. 打开 Vercel 项目 **Settings → Environment Variables**，逐个添加（勾选 Production / Preview / Development）：
   - `SUPABASE_SERVICE_ROLE_KEY` = 上一步复制的 secret key（`sb_secret_` 开头）
   - `PET_OWNER_PIN` = 你自己定的主人 PIN（建议 6 位以上数字）
   - `PET_SYNC_SECRET` = 自己编一串 32 位以上的随机字符（云端版同步调用和 Cookie 签名用）
   - 可选 `PET_COOKIE_SECRET`：不填则用 `PET_SYNC_SECRET` 签名 Cookie
3. 在 Vercel 里 **Redeploy** 一次。
4. 打开正式版，点小企鹅面板里的「🔒 主人解锁」，输入 PIN，实际测试一次喂食/陪玩/写日志能成功。
5. 确认第 4 步成功后，再到 Supabase **SQL Editor** 执行 `supabase/security-migration.sql`，收紧数据库权限：`pet_state`（内含聊天记录）与 `chat_messages` 对访客（anon）**无任何权限**，连读都不行；`checkins`/`study_logs` 保留访客只读（打卡与学习日志本就公开）；所有写入只走服务端 secret key。宠物公开状态由服务端读出后过滤返回，访客不需要直连数据库。**顺序不要反**：先执行 SQL 而服务端密钥没配好，会把主人锁在门外。SQL 幂等，可重复运行（已执行过旧版的，重跑即可收回 `pet_state` 的访客读权限）。

未完成上面配置时，站点仍可打开，面板会提示「主人模式待配置」，读写都不会回退到 publishable key（不会拿默认数据冒充真实状态，也不会静默回退到访客可写）。

## 一次性数据迁移 importStore（云端版覆盖 Supabase）

Muse 云端版服务端把完整 Store 一次性推入 Supabase 时调用。**只接受同步密钥头，主人 Cookie 不够**；`migrationId` 幂等，重复调用不重复导入。

```http
POST /api/pet/action
x-pet-sync-secret: <PET_SYNC_SECRET>
Content-Type: application/json

{
  "action": "importStore",
  "args": {
    "migrationId": "cloud-merge-20261225",
    "pet": { "name": "小企鹅", "hunger": 69, "mood": 99, "energy": 43,
             "level": 1, "exp": 38, "sleeping": 0, "coins": 30,
             "invFish": 0, "invNoodle": 0, "invIcecream": 0, "invMilk": 0,
             "reminder": "09:30", "lastRemindDate": "",
             "economySince": "2026-12-25", "angry": 0, "angryDays": 0,
             "angryPenaltyDate": "", "missedDates": "[]", "lastTs": 0 },
    "checkins": ["2026-12-25"],
    "logs": [{ "id": 1, "date": "2026-12-25", "title": "小企鹅的诞生",
               "body": "…", "tags": "", "checkText": "" }],
    "chat": [{ "id": 1, "role": "me", "text": "你好" }],
    "nextLogId": 2,
    "nextChatId": 2
  }
}
```

响应 `result`：`{ imported, alreadyImported, migrationId, backupId, backupFile, backupStore, warnings, state }`。
导入前先备份当前数据：Supabase `pet_state` 备份行（`backupId`）+ 本地 `backups/` 文件（自托管时；Vercel serverless 文件系统只读，生产以备份行和响应回传的 `backupStore` 为准，调用方应把 `backupStore` 落盘到 workspace 私有备份）。随后按导入数据对齐 `checkins` 表与 `study_logs` 镜像，`pet.lastTs` 更新为导入时刻。结构/数值非法返回 400 不写库。

## 每日自动快照与回档

- 当天第一次成功写操作（打卡/喂食/陪玩/日志/聊天等）后，服务端异步把**写前**完整 Store 存入 Supabase `pet_state` 备份行 `zoyare-daily-YYYY-MM-DD`（北京时间日期），不阻塞操作响应；快照失败只记日志，不影响主操作。
- 保留最近 14 天的 daily 快照，更旧的自动清理；`importStore` 的 migration 备份行（`zoyare-backup-*`）永不自动清理。
- 隐私：`GET /api/pet/state` 对访客只返回宠物状态、打卡与学习日志，**聊天记录仅主人 Cookie / 同步密钥可见**；访客聊天走本地问答。

回档方法（数据出错时）：

1. 在 Supabase `pet_state` 表找到要恢复的备份行（`zoyare-daily-日期` 或 `zoyare-backup-*`），复制其 `state` JSON。
2. 用同步密钥调用 `importStore`（见上一节），`migrationId` 用一个新的唯一值（如 `restore-20261226`），把备份 JSON 作为 Store 导入；导入前会自动再备份当前数据，且会同步对齐 `checkins` 表与 `study_logs` 镜像。
3. 回读 `GET /api/pet/state` 核对金币/背包/经验/打卡/日志/聊天无误后，再继续正常操作。

## 配置 DeepSeek AI 聊天（可选）

宠物聊天优先调用 DeepSeek（`deepseek-chat`），未配置或调用失败时自动回退本地问答。API key 是服务端密钥，**绝不要写进代码或提交到 GitHub**，代码只读环境变量 `DEEPSEEK_API_KEY`：

1. 在 https://platform.deepseek.com 创建 API key。
2. 在 Vercel 项目 **Settings → Environment Variables** 添加 `DEEPSEEK_API_KEY` = 你的 key，勾选 Production / Preview / Development。Vercel 会加密存储，浏览器端拿不到。
3. Redeploy 一次生效。本地开发则把 key 填到 `.env.local`（已被 `.gitignore` 忽略）。
4. 如果以后用 GitHub Actions 跑 CI，在仓库 **Settings → Secrets and variables → Actions** 添加同名 Secret `DEEPSEEK_API_KEY`（GitHub 加密存储），workflow 里用 `${{ secrets.DEEPSEEK_API_KEY }}` 引用。

## 部署到 Vercel

方式一（推荐，连 GitHub 自动部署）：把本仓库推到 GitHub，在 https://vercel.com 用 GitHub 登录 → Add New Project → 导入 `hello-penguin` 仓库 → Deploy。以后每次 push 自动重新部署。

方式二（命令行）：

```bash
npm i -g vercel
vercel --prod
```

## 功能

- 首页 / 项目 / 学习日志（12 周计划 + 打卡热力图）/ 关于我 / 联系我（GitHub 跳转、邮箱一键复制）
- 可自由拖动的宠物企鹅：AI 聊天（DeepSeek，懂学习计划/宠物状态；未配置 key 时回退本地问答）、吃饭（四种食物各有定位与动画）、睡觉、陪玩（摸摸头/滑冰/抛接小鱼/转圈圈）
- 先学习后吃饭：打卡领 30 金币 + 随机食物，连续 3 天起额外 +10；喂食先吃背包再花金币
- 漏打卡生气：开工后没打卡或当天 21:00 未打卡，企鹅头顶冒 💢；9:30 后打开页面会提醒学习

## 成就徽章与聊天延迟

- 成就徽章：基于共用数据自动判定（首次/连续/累计打卡、日志篇数、Pengu 等级、自测答对累计、专注完成累计），判定逻辑在 `app/lib/badges.ts` 与云端版共享；解锁记录存 Store `badges` 防重复庆祝，计数存 `stats`。关于我页与宠物面板有徽章墙（访客可看），解锁时 Pengu 气泡庆祝。
- 聊天延迟：出生/日期/日志检索/金币状态/徽章等事实问题走本地快速路径不调 DeepSeek；AI 问题只注入相关日志（总量约 1800 字封顶）、`max_tokens=280`、历史 4 条；思考气泡约 0.3 秒。

## 功能 3–6（2026-12-25 本地完成，待推送）

- 功能 3 GitHub 项目动态：项目页自动同步 zoyare 公开仓库与活动（服务端缓存 1 小时，失败回退旧数据/静态卡），Pengu 可答最近动态。已推送部署上线。
- 功能 4 错题卡点本：学习日志页记录卡点/错题/解决办法，主人增删改与复习标记，访客只读；Pengu 聊天优先提醒复习未解决卡点。
- 功能 5 河南队赛程比分：关于我页小角落同步 TheSportsDB 公开数据（缓存 6 小时，注明更新时间，失败回退不编造比分）。
- 功能 6 访客留言板：关于我页留言，待主人 PIN 审核后显示；IP 限流（3 条/小时）、长度/敏感词/多链接/刷屏过滤、蜜罐防机器人。
- 功能 4–6 已推送部署上线。
- 六个优化：SEO/分享卡片（OG/Twitter/sitemap/robots）、PWA（manifest+SW 离线静态缓存，API 不缓存）、性能（压缩/缓存头/图片异步解码/字体预连接）、简历 PDF 下载（关于我页）、中英文切换（默认中文，Pengu 聊天跟随）、访问统计（主人 PIN 可见，只计数不存 IP）。

## 版权

© 2026 zoyare. All rights reserved. 保留全部权利。
