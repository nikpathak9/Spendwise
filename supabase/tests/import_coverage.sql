-- Run after 009_import_coverage.sql. Synthetic metadata only; all changes roll back.
begin;
do $$
declare owner_id uuid; valid boolean := false;
begin
  select id into owner_id from auth.users order by created_at limit 1;
  if owner_id is null then raise exception 'An existing workspace is required.'; end if;
  perform set_config('spendwise.test_owner', owner_id::text, true);
  insert into public.gmail_month_coverage(user_id,inbox_email,month,connection_id,scan_id,query_version,started_at,scan_before,status,checked_count,last_completed_at,completed_before,completed_query_version)
  values(owner_id,'coverage-regression@example.test','2026-01',gen_random_uuid(),gen_random_uuid(),1,'2026-02-01T00:00:00Z','2026-01-31T18:30:00Z','complete',0,'2026-02-01T00:01:00Z','2026-01-31T18:30:00Z',1);
  update public.gmail_month_coverage set status='failed', started_at='2026-02-02T00:00:00Z', checked_count=15
    where user_id=owner_id and inbox_email='coverage-regression@example.test';
  select completed_before='2026-01-31T18:30:00Z'::timestamptz into valid from public.gmail_month_coverage
    where user_id=owner_id and inbox_email='coverage-regression@example.test';
  if not valid then raise exception 'An interrupted rescan must retain prior coverage.'; end if;
  begin
    update public.gmail_month_coverage set checked_count=-1 where user_id=owner_id and inbox_email='coverage-regression@example.test';
    raise exception 'Negative progress must fail.';
  exception when check_violation then null; end;
  begin
    update public.gmail_month_coverage set last_completed_at=null where user_id=owner_id and inbox_email='coverage-regression@example.test';
    raise exception 'Partial completion metadata must fail.';
  exception when check_violation then null; end;
  begin
    update public.gmail_month_coverage set status='complete', next_page_token='unfinished' where user_id=owner_id and inbox_email='coverage-regression@example.test';
    raise exception 'Unfinished pagination cannot be complete.';
  exception when check_violation then null; end;
end;
$$;
set local role authenticated;
do $$
begin
  perform set_config('request.jwt.claim.sub',current_setting('spendwise.test_owner'),true);
  begin
    perform count(*) from public.gmail_month_coverage;
    raise exception 'Browser roles must not read server cursors.';
  exception when insufficient_privilege then null; end;
  begin
    update public.gmail_month_coverage set status='complete';
    raise exception 'Browser roles must not forge scan completion.';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
set local role anon;
do $$
begin
  begin
    perform count(*) from public.gmail_month_coverage;
    raise exception 'Anonymous roles must not read scan history.';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;
select 'Passed scan metadata constraints, preserved coverage and server-only access' as result;
rollback;
