-- Run after 005_account_registry.sql. All writes are rolled back.
begin;
do $$
declare
  owner_id uuid;
  original public.preferences%rowtype;
  changed public.preferences%rowtype;
  affected integer;
begin
  select * into original from public.preferences order by user_id limit 1;
  if original.user_id is null then raise exception 'An existing test workspace is required.'; end if;
  owner_id := original.user_id;
  perform set_config('spendwise.test_owner', owner_id::text, true);
  update public.preferences set account_registry = '[]', account_registry_version = original.account_registry_version + 1
    where user_id = owner_id and account_registry_version = original.account_registry_version;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'The current version should save once.'; end if;
  update public.preferences set account_registry = '[]', account_registry_version = original.account_registry_version + 1
    where user_id = owner_id and account_registry_version = original.account_registry_version;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'A stale version must not overwrite another window.'; end if;
  select * into changed from public.preferences where user_id = owner_id;
  if changed.budgets is distinct from original.budgets or changed.rules is distinct from original.rules
    or changed.payment_sources is distinct from original.payment_sources then
    raise exception 'Registry writes must preserve other preferences.';
  end if;
end;
$$;
set local role authenticated;
do $$
declare affected integer;
begin
  perform set_config('request.jwt.claim.sub', current_setting('spendwise.test_owner'), true);
  select count(*) into affected from public.preferences where user_id = current_setting('spendwise.test_owner')::uuid;
  if affected <> 1 then raise exception 'The owner must be able to read card settings.'; end if;
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  select count(*) into affected from public.preferences where user_id = current_setting('spendwise.test_owner')::uuid;
  if affected <> 0 then raise exception 'Another user must not read card settings.'; end if;
  update public.preferences set account_registry = '[]' where user_id = current_setting('spendwise.test_owner')::uuid;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Another user must not overwrite card settings.'; end if;
end;
$$;
reset role;
select 'Passed registry ownership, stale-edit protection and preference preservation' as result;
rollback;
