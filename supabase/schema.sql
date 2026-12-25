-- Hello, Penguin 云端数据表
-- 在 Supabase 项目的 SQL Editor 里粘贴执行（免费版即可）

create table if not exists public.pet_state (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- 学习打卡记录
create table if not exists public.checkins (
  id bigint generated always as identity primary key,
  checkin_date date not null unique,
  reward_coins int not null default 30,
  food text,
  created_at timestamptz not null default now()
);

-- 学习日志
create table if not exists public.study_logs (
  id bigint generated always as identity primary key,
  log_date date not null,
  title text not null,
  content text default '',
  tags text[] default '{}',
  created_at timestamptz not null default now()
);

-- 个人站单人使用：开启 RLS 并允许 anon 读写（只放宠物/打卡这类非敏感数据）。
-- 如果以后要做登录，把策略换成 auth.uid() 判断即可。
alter table public.pet_state enable row level security;
alter table public.checkins enable row level security;
alter table public.study_logs enable row level security;

create policy "anon all pet_state" on public.pet_state
  for all to anon using (true) with check (true);
create policy "anon all checkins" on public.checkins
  for all to anon using (true) with check (true);
create policy "anon all study_logs" on public.study_logs
  for all to anon using (true) with check (true);
