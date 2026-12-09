begin;

-- Missing currency on historical records means INR. Keep references unique per currency.
alter table public.transactions add constraint valid_currency check (
  not (data ? 'currency') or (
    jsonb_typeof(data->'currency') = 'string' and data->>'currency' in (
      'INR','USD','EUR','GBP','AED','SGD','AUD','CAD','JPY','VND','THB','CHF',
      'CNY','HKD','NPR','LKR','MYR','IDR','SAR','QAR','KWD','BHD','OMR','KRW'
    )
  )
);
drop index public.transactions_reference;
create unique index transactions_reference on public.transactions (
  user_id, (data->>'reference'), (data->>'kind'), (data->>'amount'),
  (coalesce(data->>'currency', 'INR'))
) where nullif(data->>'reference','') is not null;

commit;
