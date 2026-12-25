# Hello, Penguin 🐧

zoyare 的个人网站：可爱企鹅风，兼顾实习展示与学习记录。页面里住着一只宠物小企鹅——先完成每天的学习任务打卡，才能领金币和食物喂它；漏打卡它会生气。

- GitHub：https://github.com/zoyare
- 邮箱：zoyaire@gmail.com

## 技术栈（开源免费路线）

- **Next.js 15 + React 19**（开源）
- **Supabase**（开源，PostgreSQL）：宠物状态 / 打卡 / 学习日志云端保存，免费版够用
- **Vercel**：部署，免费额度

界面与 Muse 里的 Hello, Penguin 云端版逐行对齐（见 `ALIGNMENT.md`）。未配置 Supabase 时，宠物数据自动回退到浏览器 `localStorage`。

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

> 注意：anon key 是公开密钥，可以放前端；不要把 `service_role` key 放进来。表里只存宠物/打卡这类非敏感数据。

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
