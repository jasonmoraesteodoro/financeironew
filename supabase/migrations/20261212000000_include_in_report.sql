alter table public.transactions
  add column if not exists include_in_report boolean not null default true;
