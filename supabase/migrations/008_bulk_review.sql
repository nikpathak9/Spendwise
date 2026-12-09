-- Atomic owner-only category/review updates. All payment/source fields are immutable.
begin;
create or replace function public.apply_bulk_review(p_changes jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  change jsonb; before_data jsonb; after_data jsonb; current_data jsonb;
  ids uuid[]; locked integer; evidence jsonb; card jsonb; precision_factor numeric;
  mutable_keys text[] := array['category','review','reviewReasons','reviewDecision'];
begin
  if auth.uid() is null or jsonb_typeof(p_changes) is distinct from 'array' then raise exception 'Sign in and choose payments to review.'; end if;
  if jsonb_array_length(p_changes) not between 1 and 50 then raise exception 'Choose between 1 and 50 payments.'; end if;
  select array_agg((value#>>'{before,id}')::uuid) into ids from jsonb_array_elements(p_changes);
  if (select count(distinct item) from unnest(ids) item) <> cardinality(ids) then raise exception 'Choose different payments.'; end if;
  perform id from public.transactions where user_id = auth.uid() and id = any(ids) order by id for update;
  get diagnostics locked = row_count;
  if locked <> cardinality(ids) then raise exception 'A selected payment is unavailable. Refresh and preview again.'; end if;
  for change in select value from jsonb_array_elements(p_changes) loop
    before_data := change->'before'; after_data := change->'after';
    select data into current_data from public.transactions where id = (before_data->>'id')::uuid and user_id = auth.uid();
    if current_data is distinct from before_data then raise exception 'A payment changed after the preview. Close it and preview again.'; end if;
    if before_data->'review' is distinct from 'true'::jsonb or coalesce(before_data->'duplicateMerge','null'::jsonb) <> 'null'::jsonb or before_data#>>'{importReview,status}' = 'excluded' then raise exception 'A payment is no longer awaiting review.'; end if;
    if (before_data - mutable_keys) is distinct from (after_data - mutable_keys) then raise exception 'Bulk review cannot change payment amounts, dates, recipients or funding details.'; end if;
    if jsonb_typeof(after_data->'category') is distinct from 'string' or length(btrim(after_data->>'category')) not between 1 and 80 or lower(btrim(after_data->>'category')) = 'uncategorized' then raise exception 'Choose a valid category.'; end if;
    if jsonb_typeof(after_data->'review') is distinct from 'boolean' or jsonb_typeof(after_data->'reviewReasons') is distinct from 'array' then raise exception 'Invalid review update.'; end if;
    if after_data->'review' = 'true'::jsonb then
      if after_data->'reviewDecision' is distinct from before_data->'reviewDecision' or not (after_data->'reviewReasons' @> (coalesce(before_data->'reviewReasons','[]'::jsonb) - 'uncategorized' - 'category-suggestion' - 'awaiting-confirmation')) then raise exception 'Keep unresolved review reasons.'; end if;
    else
      if after_data->>'reviewDecision' is distinct from 'user' or after_data->'reviewReasons' is distinct from '[]'::jsonb then raise exception 'Confirmation must be explicit.'; end if;
      if coalesce(before_data->'reviewReasons','[]'::jsonb) ?| array['unknown-merchant','multiple-payments','payment-evidence','details-mismatch','restored'] or before_data#>>'{importReview,status}' = 'kept' or lower(btrim(before_data->>'merchant')) in ('unknown recipient','unknown','unidentified','') then raise exception 'This payment needs individual review.'; end if;
      card := before_data#>'{receipt,cardIdentity}';
      if card->>'status' in ('ambiguous','unverified') or
        ((before_data->>'method' = 'Card' or card->>'method' = 'Card') and
          (card->>'status' is distinct from 'identified' or coalesce(card->>'issuer','') = '' or coalesce(card->>'last4','') !~ '^[0-9]{4}$' or coalesce(card->>'type','') not in ('credit','debit'))) then raise exception 'Check this card individually.'; end if;
      if before_data->>'source' = 'Gmail' then
        evidence := before_data#>'{receipt,assessment}';
        if evidence->>'status' is distinct from 'payment' or evidence->'multiplePayments' = 'true'::jsonb or evidence->>'kind' is distinct from before_data->>'kind' or coalesce(evidence->>'currency','INR') <> coalesce(before_data->>'currency','INR') or coalesce(evidence->>'amount','') !~ '^[0-9][0-9,]*(\.[0-9]+)?$' then raise exception 'Check this email individually.'; end if;
        precision_factor := case when coalesce(before_data->>'currency','INR') in ('JPY','VND','KRW') then 1 when before_data->>'currency' in ('KWD','BHD','OMR') then 1000 else 100 end;
        if replace(evidence->>'amount',',','')::numeric * precision_factor <> (before_data->>'amount')::numeric then raise exception 'The email amount needs individual review.'; end if;
      end if;
    end if;
    update public.transactions set data = after_data where id = (before_data->>'id')::uuid and user_id = auth.uid();
  end loop;
end;
$$;
revoke all on function public.apply_bulk_review(jsonb) from public,anon;
grant execute on function public.apply_bulk_review(jsonb) to authenticated;
commit;
