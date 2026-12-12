begin;
set local lock_timeout='3s';
create table public.movement_types (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80), impact smallint not null check(impact in (-1,0,1)), unique(user_id,name));
create table public.cash_movements (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 bank_id uuid references public.bank_accounts(id) on delete set null, kind text not null check(length(trim(kind)) between 1 and 80), impact smallint not null check(impact in (-1,0,1)),
 amount numeric(14,2) not null check(amount>0 and amount<'Infinity'::numeric), date date not null, note text not null default '', include_in_report boolean not null default true);
create index cash_movements_owner on public.cash_movements(user_id,date,id);
alter table public.movement_types enable row level security;
alter table public.cash_movements enable row level security;
create policy own_types on public.movement_types for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own_moves on public.cash_movements for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and (bank_id is null or exists(select 1 from public.bank_accounts b where b.id=bank_id and b.user_id=auth.uid())));
revoke all on public.movement_types,public.cash_movements from public,anon,authenticated;
grant select,insert,update,delete on public.movement_types,public.cash_movements to authenticated;
commit;
