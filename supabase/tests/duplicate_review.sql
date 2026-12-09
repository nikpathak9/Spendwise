-- Run in the SQL editor after migrations. Test rows and role changes roll back.
-- Uses an existing workspace owner only for the FK/auth context; reads no receipts.
begin;
do $$
declare
  owner_id uuid := (select user_id from public.preferences limit 1);
  first_id uuid := gen_random_uuid();
  second_id uuid := gen_random_uuid();
  first_doc jsonb;
  second_doc jsonb;
  changed_first jsonb;
  changed_second jsonb;
  actual_doc jsonb;
  rejected boolean;
begin
  if owner_id is null then raise exception 'Create a workspace preference row before testing.'; end if;
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  execute 'set local role authenticated';
  first_doc := jsonb_build_object('id',first_id,'amount',37800,'merchant','Duplicate RPC test','date','2026-12-08','category','Groceries','method','UPI','kind','expense','account','Test account','source','Manual','review',false);
  second_doc := first_doc || jsonb_build_object('id',second_id);
  insert into public.transactions(id,user_id,data) values(first_id,owner_id,first_doc),(second_id,owner_id,second_doc);
  changed_first := first_doc || jsonb_build_object('category','Household');
  changed_second := second_doc || jsonb_build_object('duplicateMerge',jsonb_build_object('keptId',first_id,'mergedAt',now(),'keptBefore',first_doc,'keptAfter',changed_first));
  perform public.apply_duplicate_review(first_doc,second_doc,changed_first,changed_second);
  select data into actual_doc from public.transactions where id=second_id;
  if actual_doc is distinct from changed_second then raise exception 'Merge did not save the secondary record.'; end if;
  rejected := false;
  begin
    perform public.apply_duplicate_review(first_doc,second_doc,first_doc,second_doc);
  exception when others then rejected := true;
  end;
  if not rejected then raise exception 'Stale snapshots were incorrectly accepted.'; end if;
  select data into actual_doc from public.transactions where id=first_id;
  if actual_doc is distinct from changed_first then raise exception 'A stale request partially changed the retained payment.'; end if;
  rejected := false;
  begin
    perform public.apply_duplicate_review(changed_first,changed_second,changed_first || '{"amount":1}'::jsonb,second_doc);
  exception when others then rejected := true;
  end;
  if not rejected then raise exception 'An amount change was incorrectly accepted.'; end if;
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  rejected := false;
  begin
    perform public.apply_duplicate_review(changed_first,changed_second,first_doc,second_doc);
  exception when others then rejected := true;
  end;
  if not rejected then raise exception 'Another owner could change the pair.'; end if;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform public.apply_duplicate_review(changed_first,changed_second,first_doc,second_doc);
  select data into actual_doc from public.transactions where id=first_id;
  if actual_doc is distinct from first_doc then raise exception 'Undo did not restore the retained record.'; end if;
  select data into actual_doc from public.transactions where id=second_id;
  if actual_doc is distinct from second_doc then raise exception 'Undo did not restore the secondary record.'; end if;
end;
$$;
rollback;
