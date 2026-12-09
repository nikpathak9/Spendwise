-- Run after 007_gmail_daily_sync.sql. Every write is rolled back.
begin;
do $$
declare inbox public.gmail_connections%rowtype; token uuid := gen_random_uuid(); recorded_attempt timestamptz;
begin
  select * into inbox from public.gmail_connections limit 1;
  if inbox.id is null then raise exception 'An existing Gmail connection is required'; end if;
  update public.gmail_connections set sync_lock = null, sync_lock_until = null, auto_sync_retry_after = null,
    last_auto_sync = now(), auto_sync_attempted_at = now() where id = inbox.id;
  if public.claim_gmail_sync(inbox.user_id,inbox.id,token,86400) then raise exception 'Second daily check was allowed'; end if;
  if not public.claim_gmail_sync(inbox.user_id,inbox.id,token,0) then raise exception 'Manual sync must bypass the daily limit'; end if;
  update public.gmail_connections set sync_lock = null, sync_lock_until = null,
    last_auto_sync = null, auto_sync_attempted_at = (date_trunc('day', now() at time zone 'Asia/Kolkata') - interval '1 minute') at time zone 'Asia/Kolkata' where id = inbox.id;
  if not public.claim_gmail_sync(inbox.user_id,inbox.id,token,86400) then raise exception 'New India calendar day did not permit a check'; end if;
  select auto_sync_attempted_at into recorded_attempt from public.gmail_connections where id = inbox.id;
  if recorded_attempt is distinct from now() then raise exception 'Automatic attempt was not saved'; end if;
  update public.gmail_connections set sync_lock = null, sync_lock_until = null, last_auto_sync = now() - interval '20 seconds' where id = inbox.id;
  if public.claim_gmail_sync(inbox.user_id,inbox.id,token,86400) then raise exception 'Another tab bypassed the daily limit'; end if;
  if not public.claim_gmail_sync(inbox.user_id,inbox.id,token,10) then raise exception 'An unfinished daily job must continue'; end if;
  update public.gmail_connections set sync_lock = null, sync_lock_until = null,
    auto_sync_retry_after = (date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '1 day') at time zone 'Asia/Kolkata' where id = inbox.id;
  if public.claim_gmail_sync(inbox.user_id,inbox.id,token,10) then raise exception 'Failed job retried before tomorrow'; end if;
  if not public.claim_gmail_sync(inbox.user_id,inbox.id,token,0) then raise exception 'Manual sync must remain available after a failed automatic job'; end if;
end;
$$;
select 'Passed daily limit, manual bypass, India midnight, cross-tab attempts, catch-up and failed-job cooldown' as result;
rollback;
