-- Payment-alert scan coverage, never a claim of complete bank history.
begin;
create table if not exists public.gmail_month_coverage (
  user_id uuid not null references auth.users(id) on delete cascade,
  inbox_email text not null check (length(inbox_email) between 3 and 320 and inbox_email = lower(inbox_email)),
  month text not null check (month ~ '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])$'),
  connection_id uuid not null,
  scan_id uuid not null,
  query_version integer not null check (query_version > 0),
  started_at timestamptz not null,
  scan_before timestamptz not null,
  next_page_token text,
  status text not null check (status in ('scanning','failed','complete')),
  checked_count integer not null default 0 check (checked_count >= 0),
  last_completed_at timestamptz,
  completed_before timestamptz,
  completed_query_version integer check (completed_query_version > 0),
  primary key (user_id,inbox_email,month),
  check (scan_before <= started_at),
  check ((last_completed_at is null and completed_before is null and completed_query_version is null)
    or (last_completed_at is not null and completed_before is not null and completed_query_version is not null and completed_before <= last_completed_at)),
  check (status <> 'complete' or (next_page_token is null and completed_before is not null))
);
-- Coverage survives disconnect/reconnect for the same mailbox. Ownership of a live
-- connection is verified server-side before starting or advancing a scan.
alter table public.gmail_month_coverage enable row level security;
revoke all on public.gmail_month_coverage from public,anon,authenticated;
grant select,insert,update,delete on public.gmail_month_coverage to service_role;
commit;
