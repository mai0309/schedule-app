-- スケジュール管理ツール スキーマ
-- Supabase の SQL Editor にそのまま貼り付けて実行する。

-- ── users（ユーザーは最初から正式レコード。認証は後付け前提） ──
create table if not exists public.users (
  id         bigint generated always as identity primary key,
  name       text not null,
  created_at timestamptz not null default now()
);

-- ── schedules（1予定 = 1行。間のスロットは持たない。重なり許可） ──
create table if not exists public.schedules (
  id         bigint generated always as identity primary key,
  user_id    bigint not null references public.users(id) on delete cascade,
  date       date not null,
  start_time time not null,
  end_time   time not null,
  title      text not null,
  created_at timestamptz not null default now()
);

-- 日付での絞り込みが多いのでインデックス
create index if not exists schedules_date_idx on public.schedules(date);
create index if not exists schedules_user_date_idx on public.schedules(user_id, date);

-- ── デモ用の5人を投入 ──
insert into public.users (name) values
  ('田中'), ('佐藤'), ('鈴木'), ('高橋'), ('山田');

-- ── RLS（デモはログインなし＝anon から読み書きできるようにする） ──
-- 注意: これは「誰でも読み書き可」の緩い設定。認証を入れる段階で必ず締め直す。
alter table public.users enable row level security;
alter table public.schedules enable row level security;

create policy "demo anon all on users"
  on public.users for all to anon using (true) with check (true);

create policy "demo anon all on schedules"
  on public.schedules for all to anon using (true) with check (true);
