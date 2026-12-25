-- Hello, Penguin 安全版迁移：访客只读，主人写操作走 Vercel 服务端 API。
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

-- RLS 收紧：anon（publishable key / 访客）只能 SELECT，
-- insert/update/delete 全部撤销；写入只允许服务端 service_role。
alter table public.pet_state enable row level security;
alter table public.checkins enable row level security;
alter table public.study_logs enable row level security;

drop policy if exists "anon all pet_state" on public.pet_state;
drop policy if exists "anon all checkins" on public.checkins;
drop policy if exists "anon all study_logs" on public.study_logs;
drop policy if exists "anon read pet_state" on public.pet_state;
drop policy if exists "anon read checkins" on public.checkins;
drop policy if exists "anon read study_logs" on public.study_logs;
drop policy if exists "anon read chat_messages" on public.chat_messages;

create policy "anon read pet_state" on public.pet_state
  for select to anon using (true);
create policy "anon read checkins" on public.checkins
  for select to anon using (true);
create policy "anon read study_logs" on public.study_logs
  for select to anon using (true);
create policy "anon read chat_messages" on public.chat_messages
  for select to anon using (true);

revoke insert, update, delete on public.pet_state from anon;
revoke insert, update, delete on public.checkins from anon;
revoke insert, update, delete on public.study_logs from anon;
revoke insert, update, delete on public.chat_messages from anon;
grant select on public.pet_state to anon;
grant select on public.checkins to anon;
grant select on public.study_logs to anon;
grant select on public.chat_messages to anon;
