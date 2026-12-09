-- Run after 006_gmail_auto_sync.sql. Uses one existing connection; rolls back.
begin;
do $$
declare original public.gmail_connections%rowtype; first_token uuid := gen_random_uuid(); second_token uuid := gen_random_uuid(); acquired boolean;
begin
  select * into original from public.gmail_connections limit 1;
  if original.id is null then raise exception 'An existing Gmail connection is required'; end if;
  update public.gmail_connections set sync_lock = null, sync_lock_until = null, last_auto_sync = null where id = original.id;
  acquired := public.claim_gmail_sync(gen_random_uuid(), original.id, first_token, 0);
  if acquired then raise exception 'Wrong owner claimed inbox'; end if;
  acquired := public.claim_gmail_sync(original.user_id, original.id, first_token, 0);
  if not acquired then raise exception 'Owner claim failed'; end if;
  if public.claim_gmail_sync(original.user_id, original.id, second_token, 0) then raise exception 'Concurrent claim succeeded'; end if;
  update public.gmail_connections set sync_lock_until = now() - interval '1 second' where id = original.id;
  if not public.claim_gmail_sync(original.user_id, original.id, second_token, 0) then raise exception 'Expired lease did not recover'; end if;
  update public.gmail_connections set sync_lock = null, sync_lock_until = null, last_auto_sync = now() where id = original.id;
  if public.claim_gmail_sync(original.user_id, original.id, first_token, 55) then raise exception 'Polling cooldown ignored'; end if;
  if not public.claim_gmail_sync(original.user_id, original.id, first_token, 0) then raise exception 'Manual fallback blocked by polling cooldown'; end if;
  if has_function_privilege('authenticated', 'public.claim_gmail_sync(uuid,uuid,uuid,integer)', 'execute') or has_function_privilege('anon', 'public.claim_gmail_sync(uuid,uuid,uuid,integer)', 'execute') then raise exception 'Browser role can claim server-only lease'; end if;
  if has_table_privilege('authenticated','public.gmail_connections','select') then raise exception 'Gmail credentials exposed'; end if;
end;
$$;
select 'Passed owner checks, concurrent lease rejection, expiry recovery, cooldown and server-only access' as result;
rollback;
