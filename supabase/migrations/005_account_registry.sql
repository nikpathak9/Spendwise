-- The existing owner-only preferences policy also protects bank/card profiles.
alter table public.preferences
  add column account_registry jsonb default null
    check (account_registry is null or jsonb_typeof(account_registry) = 'array'),
  add column account_registry_version integer not null default 0
    check (account_registry_version >= 0);
