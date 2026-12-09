-- Source labels and card classifications use the existing owner-only preferences policy.
alter table public.preferences
  add column if not exists payment_sources jsonb not null default '[]'::jsonb
  check (jsonb_typeof(payment_sources) = 'array');
