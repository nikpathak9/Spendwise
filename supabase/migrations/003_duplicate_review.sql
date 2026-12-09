-- Atomic, owner-scoped compare-and-save for two existing transactions.
-- No records are deleted and Gmail/reference deduplication indexes remain intact.
create or replace function public.apply_duplicate_review(
  p_before_first jsonb, p_before_second jsonb,
  p_after_first jsonb, p_after_second jsonb
) returns void language plpgsql security invoker set search_path = public as $$
declare
  first_id uuid := (p_before_first->>'id')::uuid;
  second_id uuid := (p_before_second->>'id')::uuid;
  current_first jsonb;
  current_second jsonb;
  mutable_keys text[] := array['category','duplicateKeptWith','duplicateMerge'];
begin
  if auth.uid() is null or first_id = second_id then
    raise exception 'Sign in and choose two different payments.';
  end if;
  if p_after_first->>'id' is distinct from first_id::text or
     p_after_second->>'id' is distinct from second_id::text or
     (p_after_first - mutable_keys) is distinct from (p_before_first - mutable_keys) or
     (p_after_second - mutable_keys) is distinct from (p_before_second - mutable_keys) then
    raise exception 'Duplicate review cannot change payment amounts or source details.';
  end if;
  perform id from public.transactions
    where user_id = auth.uid() and id in (first_id, second_id)
    order by id for update;
  select data into current_first from public.transactions where id = first_id and user_id = auth.uid();
  select data into current_second from public.transactions where id = second_id and user_id = auth.uid();
  if current_first is null or current_second is null or
     current_first is distinct from p_before_first or current_second is distinct from p_before_second then
    raise exception 'A payment changed while you were reviewing it. Refresh and try again.';
  end if;
  update public.transactions set data = p_after_first where id = first_id and user_id = auth.uid();
  update public.transactions set data = p_after_second where id = second_id and user_id = auth.uid();
end;
$$;
revoke all on function public.apply_duplicate_review(jsonb,jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.apply_duplicate_review(jsonb,jsonb,jsonb,jsonb) to authenticated;
