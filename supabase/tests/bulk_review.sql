-- Run after 008_bulk_review.sql. Synthetic test records; all writes roll back.
begin;
do $$
declare owner uuid; first_id uuid := gen_random_uuid(); second_id uuid := gen_random_uuid(); first_data jsonb; second_data jsonb;
begin
  select user_id into owner from public.preferences limit 1;
  if owner is null then raise exception 'An existing workspace is required'; end if;
  perform set_config('spendwise.bulk_owner',owner::text,true);
  perform set_config('spendwise.bulk_first',first_id::text,true);
  perform set_config('spendwise.bulk_second',second_id::text,true);
  first_data := jsonb_build_object('id',first_id,'amount',10000,'merchant','Bulk test merchant','date','2026-12-09','category','Uncategorized','method','UPI','kind','expense','account','Test account','source','Demo','review',true,'reviewReasons',jsonb_build_array('uncategorized'));
  second_data := jsonb_set(first_data,'{id}',to_jsonb(second_id::text));
  insert into public.transactions(id,user_id,data) values(first_id,owner,first_data),(second_id,owner,second_data);
end; $$;
set local role authenticated;
do $$
declare first_data jsonb; second_data jsonb; after_first jsonb; after_second jsonb; changed jsonb; caught boolean;
begin
  perform set_config('request.jwt.claim.sub',current_setting('spendwise.bulk_owner'),true);
  select data into first_data from public.transactions where id=current_setting('spendwise.bulk_first')::uuid;
  select data into second_data from public.transactions where id=current_setting('spendwise.bulk_second')::uuid;
  after_first := first_data || '{"category":"Shopping","review":false,"reviewDecision":"user","reviewReasons":[]}'::jsonb;
  after_second := second_data || '{"category":"Shopping","review":false,"reviewDecision":"user","reviewReasons":[]}'::jsonb;
  -- RLS prevents a different signed-in user from touching these rows.
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  caught:=false;
  begin perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first))); exception when others then caught:=true; end;
  if not caught then raise exception 'Another user changed this workspace'; end if;
  perform set_config('request.jwt.claim.sub',current_setting('spendwise.bulk_owner'),true);
  -- All-or-nothing even when a later preview is stale.
  update public.transactions set data=jsonb_set(data,'{category}','"Other"') where id=current_setting('spendwise.bulk_second')::uuid;
  caught:=false;
  begin perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first),jsonb_build_object('before',second_data,'after',after_second))); exception when others then caught:=true; end;
  if not caught then raise exception 'Stale batch succeeded'; end if;
  select data into changed from public.transactions where id=current_setting('spendwise.bulk_first')::uuid;
  if changed is distinct from first_data then raise exception 'Partial batch was committed'; end if;
  -- Financial/source edits are forbidden even for the owner.
  caught:=false;
  begin perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',jsonb_set(after_first,'{amount}','999')))); exception when others then caught:=true; end;
  if not caught then raise exception 'Amount changed in bulk'; end if;
  -- Unsupported Gmail receipts cannot be bulk confirmed.
  first_data:=first_data || '{"source":"Gmail"}'::jsonb;
  update public.transactions set data=first_data where id=current_setting('spendwise.bulk_first')::uuid;
  after_first:=first_data || '{"category":"Shopping","review":false,"reviewDecision":"user","reviewReasons":[]}'::jsonb;
  caught:=false;
  begin perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first))); exception when others then caught:=true; end;
  if not caught then raise exception 'Unsupported receipt confirmed'; end if;
  -- Category-only edits preserve pending review, even for unsupported receipts.
  after_first:=first_data || '{"category":"Shopping","reviewReasons":["awaiting-confirmation"]}'::jsonb;
  perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first)));
  select data into changed from public.transactions where id=current_setting('spendwise.bulk_first')::uuid;
  if changed is distinct from after_first or changed->'review' <> 'true'::jsonb then raise exception 'Category-only update failed'; end if;
  -- Conflicting card identities are blocked even with a matching receipt amount.
  first_data:=after_first || '{"method":"Card","receipt":{"assessment":{"status":"payment","kind":"expense","amount":"100.00"},"cardIdentity":{"version":1,"status":"ambiguous"}}}'::jsonb;
  update public.transactions set data=first_data where id=current_setting('spendwise.bulk_first')::uuid;
  after_first:=first_data || '{"review":false,"reviewDecision":"user","reviewReasons":[]}'::jsonb;
  caught:=false;
  begin perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first))); exception when others then caught:=true; end;
  if not caught then raise exception 'Ambiguous card confirmed'; end if;
  -- Matching foreign-currency evidence can be explicitly confirmed.
  first_data:=first_data || '{"method":"UPI","amount":1234,"currency":"KWD","receipt":{"assessment":{"status":"payment","kind":"expense","amount":"1.234","currency":"KWD"}}}'::jsonb;
  update public.transactions set data=first_data where id=current_setting('spendwise.bulk_first')::uuid;
  after_first:=first_data || '{"review":false,"reviewDecision":"user","reviewReasons":[]}'::jsonb;
  perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first)));
  select data into changed from public.transactions where id=current_setting('spendwise.bulk_first')::uuid;
  if changed is distinct from after_first then raise exception 'Native-currency confirmation failed'; end if;
  -- A valid multi-row batch updates every selected record together.
  first_data := (first_data - 'receipt' - 'currency') || '{"amount":10000,"source":"Demo","review":true,"category":"Uncategorized","reviewReasons":["uncategorized"]}'::jsonb;
  update public.transactions set data=first_data where id=current_setting('spendwise.bulk_first')::uuid;
  update public.transactions set data=second_data where id=current_setting('spendwise.bulk_second')::uuid;
  after_first:=first_data || '{"category":"Shopping","review":false,"reviewDecision":"user","reviewReasons":[]}'::jsonb;
  perform public.apply_bulk_review(jsonb_build_array(jsonb_build_object('before',first_data,'after',after_first),jsonb_build_object('before',second_data,'after',after_second)));
  if (select count(*) from public.transactions where id in(current_setting('spendwise.bulk_first')::uuid,current_setting('spendwise.bulk_second')::uuid) and data->'review' = 'false'::jsonb) <> 2 then raise exception 'Multi-row save failed'; end if;
end; $$;
reset role;
select 'Passed bulk ownership, atomic stale rejection, immutable amounts, receipt guards, category-only updates and native-currency confirmation' as result;
rollback;
