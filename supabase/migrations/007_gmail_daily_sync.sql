-- One automatic job per Indian calendar day; manual scans bypass the daily gate.
begin;
alter table public.gmail_connections
  add column if not exists auto_sync_attempted_at timestamptz,
  add column if not exists auto_sync_retry_after timestamptz;

create or replace function public.claim_gmail_sync(p_owner uuid, p_connection uuid, p_token uuid, p_min_interval integer default 0)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare affected integer;
begin
  if p_min_interval < 0 or p_min_interval > 86400 then raise exception 'Invalid sync interval'; end if;
  update public.gmail_connections set sync_lock = p_token, sync_lock_until = now() + interval '150 seconds',
    auto_sync_attempted_at = case when p_min_interval > 0 then now() else auto_sync_attempted_at end
    where id = p_connection and user_id = p_owner
      and (sync_lock_until is null or sync_lock_until < now())
      and (p_min_interval = 0 or auto_sync_retry_after is null or auto_sync_retry_after <= now())
      and (p_min_interval = 0 or
        case when p_min_interval = 86400 then
          coalesce(auto_sync_attempted_at,last_auto_sync) is null or
          (coalesce(auto_sync_attempted_at,last_auto_sync) at time zone 'Asia/Kolkata')::date < (now() at time zone 'Asia/Kolkata')::date
        else last_auto_sync is null or last_auto_sync < now() - make_interval(secs => p_min_interval) end);
  get diagnostics affected = row_count;
  return affected = 1;
end;
$$;
revoke all on function public.claim_gmail_sync(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.claim_gmail_sync(uuid,uuid,uuid,integer) to service_role;
commit;
