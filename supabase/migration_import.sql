-- Personal Finance Analyzer - Bank Statement Import Migration
-- Run this script in the Supabase SQL Editor after supabase/schema.sql.

-- 1. Extend transactions table for statement imports

alter table public.transactions
  add column if not exists import_hash text,
  add column if not exists source text default 'manual' check (source in ('manual', 'import'));

create unique index if not exists idx_transactions_user_import_hash
  on public.transactions (user_id, import_hash);

-- 2. User-defined auto-categorization rules

create table if not exists public.category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  keyword text not null,
  category_id uuid not null references public.categories(id) on delete cascade,
  unique (user_id, keyword)
);

create index if not exists idx_category_rules_user_id
  on public.category_rules (user_id);

alter table public.category_rules enable row level security;

create policy "Users can view their own category rules"
  on public.category_rules for select
  using (auth.uid() = user_id);

create policy "Users can insert their own category rules"
  on public.category_rules for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own category rules"
  on public.category_rules for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own category rules"
  on public.category_rules for delete
  using (auth.uid() = user_id);
