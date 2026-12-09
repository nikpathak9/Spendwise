-- Run once in the Supabase SQL editor before enabling live mode.
begin;
create table public.transactions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  constraint required_fields check (data ?& array['id','amount','merchant','date','category','method','kind','account','source','review']),
  constraint matching_id check (data->>'id' = id::text),
  constraint valid_amount check (jsonb_typeof(data->'amount') = 'number' and (data->>'amount')::numeric > 0 and (data->>'amount')::numeric <= 10000000000 and (data->>'amount')::numeric = trunc((data->>'amount')::numeric)),
  constraint valid_kind check (data->>'kind' in ('expense','income','refund','transfer'))
);
create index transactions_owner on public.transactions(user_id);
create unique index transactions_message on public.transactions(user_id,(data->>'connectionId'),(data->>'messageId')) where data->>'messageId' is not null;
create unique index transactions_reference on public.transactions(user_id,(data->>'reference'),(data->>'kind'),(data->>'amount')) where nullif(data->>'reference','') is not null;
alter table public.transactions enable row level security;
create policy transactions_owner on public.transactions for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,insert,update,delete on public.transactions to authenticated;
revoke all on public.transactions from anon;

create table public.preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  budgets jsonb not null default '[]',
  rules jsonb not null default '[]'
);
alter table public.preferences enable row level security;
create policy preferences_owner on public.preferences for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,insert,update,delete on public.preferences to authenticated;
revoke all on public.preferences from anon;

-- Tokens are server-only. No browser role can read this table, even the owner.
create table public.gmail_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  refresh_token text not null,
  last_sync timestamptz,
  page_token text,
  created_at timestamptz not null default now(),
  unique(user_id,email)
);
alter table public.gmail_connections enable row level security;
revoke all on public.gmail_connections from anon,authenticated;
grant select,insert,update,delete on public.transactions,public.preferences,public.gmail_connections to service_role;
commit;
