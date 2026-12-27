-- ============================================================
-- 智能任务管理系统 · Supabase 建表脚本
-- 用法：Supabase 项目 → 左侧 SQL Editor → New query → 粘贴本文件全部内容 → Run
-- 看到 “Success. No rows returned” 即代表建表成功
-- ============================================================

-- 1. 任务表
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,                                        -- 任务内容
  priority    text not null default 'medium'
              check (priority in ('high', 'medium', 'low')),        -- 优先级：高/中/低
  completed   boolean not null default false,                       -- 是否完成
  created_at  timestamptz not null default now()                    -- 创建时间
);

-- 2. 按创建时间倒序查询的索引（列表默认排序用）
create index if not exists tasks_created_at_idx on public.tasks (created_at desc);

-- 3. 行级安全（RLS）：课堂练习项目允许匿名读写
--    如果页面报 “row-level security policy” 错误，就是缺了这一段
alter table public.tasks enable row level security;

drop policy if exists "classroom_all_access" on public.tasks;
create policy "classroom_all_access" on public.tasks
  for all
  to anon, authenticated
  using (true)
  with check (true);
