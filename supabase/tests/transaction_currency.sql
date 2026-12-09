-- Run after 004_transaction_currency.sql. Synthetic records are always rolled back.
begin;
do $$
declare
  owner_id uuid;
  test_id uuid;
  test_ref text := 'currency-test-' || gen_random_uuid()::text;
  payload jsonb;
begin
  select id into owner_id from auth.users order by created_at limit 1;
  if owner_id is null then raise exception 'A test owner is required.'; end if;
  payload := jsonb_build_object(
    'merchant','Currency regression test','amount',5025,'date','2026-12-06',
    'category','Other','method','Card','kind','expense','account','Test card',
    'source','Manual','review',true,'reference',test_ref
  );
  test_id := gen_random_uuid();
  insert into public.transactions(id,user_id,data)
    values(test_id,owner_id,payload || jsonb_build_object('id',test_id));
  test_id := gen_random_uuid();
  insert into public.transactions(id,user_id,data)
    values(test_id,owner_id,payload || jsonb_build_object('id',test_id,'currency','USD'));
  begin
    test_id := gen_random_uuid();
    insert into public.transactions(id,user_id,data)
      values(test_id,owner_id,payload || jsonb_build_object('id',test_id,'currency','INR'));
    raise exception 'Legacy INR and explicit INR must share reference protection.';
  exception when unique_violation then null;
  end;
  begin
    test_id := gen_random_uuid();
    insert into public.transactions(id,user_id,data)
      values(test_id,owner_id,payload || jsonb_build_object('id',test_id,'currency','XXX'));
    raise exception 'Unsupported currency must be rejected.';
  exception when check_violation then null;
  end;
end;
$$;
select 'Passed currency separation, legacy INR uniqueness and currency validation' as result;
rollback;
