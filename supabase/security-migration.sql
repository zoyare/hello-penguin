-- Hello, Penguin 安全版迁移：访客只读公开内容，主人写操作走 Vercel 服务端 API。
-- 隐私要点：pet_state.state JSON 内含聊天记录，anon 对 pet_state 与
-- chat_messages 无任何权限（连 SELECT 都没有），访客拿 publishable key
-- 直连 REST 也读不到聊天；宠物状态由服务端用 secret key 读取后，
-- 经 GET /api/pet/state 对访客只返回公开字段（chat=[]）。
--
-- ⚠️ 执行时机（非常重要）：
-- 1. 先在 Vercel 项目 Settings → Environment Variables 填好
--    SUPABASE_SERVICE_ROLE_KEY / PET_OWNER_PIN / PET_SYNC_SECRET 并 Redeploy；
-- 2. 打开正式版，用 PIN 解锁，实际测试一次喂食/陪玩/写日志能成功
--    （证明服务端 API 已能用 service_role 写库）；
-- 3. 确认无误后，再到 Supabase SQL Editor 执行本文件。
-- 如果在第 1 步之前执行，旧前端直写会被 RLS 拒绝，主人会被锁在门外。
--
-- 本文件幂等，可重复运行。service_role 绕过 RLS，不受下面策略影响。

-- 版本列（可选的未来 CAS 基础；当前 API 用 updated_at 做 CAS）
alter table public.pet_state
  add column if not exists version bigint not null default 1;

-- 学习日志镜像补齐稳定 ID 与验收标准，与 Store JSON 对齐
alter table public.study_logs
  add column if not exists client_id text,
  add column if not exists check_text text not null default '',
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists study_logs_client_id_key
  on public.study_logs (client_id)
  where client_id is not null;

-- 聊天记录独立表（为后续把聊天从 JSON 迁出做准备；当前主数据源仍是
-- pet_state.state.chat，API 不依赖此表，建表不影响现有功能）
create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  client_id text unique,
  role text not null check (role in ('me', 'pet')),
  text text not null,
  created_at timestamptz not null default now()
);
alter table public.chat_messages enable row level security;

-- RLS 收紧：
-- - pet_state / chat_messages：anon 无任何权限。pet_state.state 含聊天
--   记录，若给 anon SELECT，访客直连 REST 即可读全部聊天，与 API 层
--   访客 chat=[] 的隐私目标矛盾；宠物公开状态由服务端 secret key
--   读取后过滤返回，不需要 anon 直读。
-- - checkins / study_logs：保留 anon 只读 SELECT。打卡日期与学习日志
--   本就在网站公开页展示，无隐私内容；写权限全部撤销。
-- 写入只允许服务端 service_role（绕过 RLS，不受影响）。
alter table public.pet_state enable row level security;
alter table public.checkins enable row level security;
alter table public.study_logs enable row level security;
-- chat_messages 的 RLS 已在建表处启用。

-- 清掉旧版全开放 policy 与上一版 anon read policy，保证幂等重跑
-- （含已执行过旧版 SQL 的库：重跑本文件即可收回 pet_state/chat 读权限）。
drop policy if exists "anon all pet_state" on public.pet_state;
drop policy if exists "anon all checkins" on public.checkins;
drop policy if exists "anon all study_logs" on public.study_logs;
drop policy if exists "anon all chat_messages" on public.chat_messages;
drop policy if exists "anon read pet_state" on public.pet_state;
drop policy if exists "anon read checkins" on public.checkins;
drop policy if exists "anon read study_logs" on public.study_logs;
drop policy if exists "anon read chat_messages" on public.chat_messages;

-- 仅公开内容保留 anon 只读
create policy "anon read checkins" on public.checkins
  for select to anon using (true);
create policy "anon read study_logs" on public.study_logs
  for select to anon using (true);
-- pet_state / chat_messages 不建任何 anon policy。

revoke all on public.pet_state from anon;
revoke all on public.chat_messages from anon;
-- authenticated 同样无权读含聊天的表（本站不使用 Supabase Auth 登录）
revoke all on public.pet_state from authenticated;
revoke all on public.chat_messages from authenticated;
revoke insert, update, delete on public.checkins from anon;
revoke insert, update, delete on public.study_logs from anon;
grant select on public.checkins to anon;
grant select on public.study_logs to anon;
