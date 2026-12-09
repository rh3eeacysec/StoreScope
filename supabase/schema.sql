-- StoreScope database. Run this ONCE in Supabase -> SQL Editor -> New query -> Run.
-- It creates two tables and locks them so every owner can only see their own shop.
-- Keep "Confirm email" ON in Authentication -> Providers -> Email (it is on by default).

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  city text check (city is null or char_length(city) <= 60),
  phone text check (phone is null or phone ~ '^[6-9][0-9]{9}$'),
  address text check (address is null or char_length(address) <= 200),
  biz_type text check (biz_type is null or biz_type in ('retail','grocery','restaurant','pharmacy','bakery','clothing','electronics','salon','other')),
  upi_id text check (upi_id is null or upi_id ~ '^[a-zA-Z0-9._-]{2,60}@[a-zA-Z]{2,30}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 120 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  role text not null default 'staff' check (role in ('manager','staff')),
  added_at timestamptz not null default now(),
  unique (shop_id, email)
);

-- Helper checks. They run with the table owner's rights so the policies below cannot loop.
create or replace function public.is_shop_owner(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shops s where s.id = p_shop and s.owner_id = auth.uid());
$$;

-- A team member counts only after they have CONFIRMED the invited email address.
create or replace function public.is_shop_member(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_shop_owner(p_shop) or exists (
    select 1 from public.members m
    join auth.users u on lower(u.email) = m.email
    where m.shop_id = p_shop and u.id = auth.uid() and u.email_confirmed_at is not null);
$$;

revoke all on function public.is_shop_owner(uuid) from public, anon;
revoke all on function public.is_shop_member(uuid) from public, anon;
grant execute on function public.is_shop_owner(uuid) to authenticated;
grant execute on function public.is_shop_member(uuid) to authenticated;

-- At most 10 team members per shop.
create or replace function public.limit_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.members where shop_id = new.shop_id) >= 10 then
    raise exception 'A shop can have at most 10 team members';
  end if;
  return new;
end $$;
drop trigger if exists members_limit on public.members;
create trigger members_limit before insert on public.members for each row execute function public.limit_members();

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists shops_touch on public.shops;
create trigger shops_touch before update on public.shops for each row execute function public.touch_updated_at();

-- Lock everything: no access unless a policy below allows it.
alter table public.shops enable row level security;
alter table public.members enable row level security;
revoke all on public.shops, public.members from anon;
revoke all on public.shops, public.members from public;
grant select, insert, update, delete on public.shops to authenticated;
grant select, insert, delete on public.members to authenticated;

drop policy if exists shops_select on public.shops;
drop policy if exists shops_insert on public.shops;
drop policy if exists shops_update on public.shops;
drop policy if exists shops_delete on public.shops;
drop policy if exists members_select on public.members;
drop policy if exists members_insert on public.members;
drop policy if exists members_delete on public.members;

-- Shop: the owner and confirmed team members can read it; only the owner can change it.
create policy shops_select on public.shops for select to authenticated using (public.is_shop_member(id));
create policy shops_insert on public.shops for insert to authenticated with check (owner_id = auth.uid());
create policy shops_update on public.shops for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy shops_delete on public.shops for delete to authenticated using (owner_id = auth.uid());

-- Team list: visible to the shop's people; only the owner can add or remove.
create policy members_select on public.members for select to authenticated using (public.is_shop_member(shop_id));
create policy members_insert on public.members for insert to authenticated with check (public.is_shop_owner(shop_id));
create policy members_delete on public.members for delete to authenticated using (public.is_shop_owner(shop_id));
