-- Creates NEW tables only. Stops without changing anything if any of these names already exist.
begin;
do $$
declare found text;
begin
  select string_agg(table_name, ', ') into found from information_schema.tables
  where table_schema='public' and table_name in ('profiles','states','destinations','favorites','reviews','trips');
  if found is not null then
    raise exception 'Nothing changed. These tables already exist: %. Share the 000_inspect.sql result so the migration can be adapted.', found;
  end if;
end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  email text, avatar_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table public.states (
  id bigint generated always as identity primary key,
  slug text not null unique, name text not null unique,
  type text not null check (type in ('state','ut')), region text not null,
  description text, cover_image text);

create table public.destinations (
  id bigint generated always as identity primary key,
  slug text not null unique, name text not null,
  state_id bigint not null references public.states(id),
  district text, category text, description text, hero_image text, best_time_to_visit text,
  latitude double precision, longitude double precision,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index destinations_state_idx on public.destinations(state_id);

create table public.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  destination_id bigint not null references public.destinations(id) on delete cascade,
  created_at timestamptz not null default now(), unique (user_id, destination_id));

create table public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  destination_id bigint not null references public.destinations(id) on delete cascade,
  author_name text not null default 'Traveller',
  rating int not null check (rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 3 and 2000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, destination_id));
create index reviews_destination_idx on public.reviews(destination_id);

create table public.trips (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_name text not null check (char_length(btrim(trip_name)) between 1 and 120),
  state_slug text not null references public.states(slug),
  start_date date not null, end_date date not null check (end_date >= start_date),
  travelers int not null check (travelers between 1 and 30),
  total_budget numeric not null default 0 check (total_budget >= 0),
  plan jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index trips_user_idx on public.trips(user_id);

create function public.yuva_touch() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create trigger touch before update on public.profiles for each row execute function public.yuva_touch();
create trigger touch before update on public.reviews for each row execute function public.yuva_touch();
create trigger touch before update on public.trips for each row execute function public.yuva_touch();

create function public.yuva_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name',''),100), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger yuva_on_auth_user_created after insert on auth.users for each row execute function public.yuva_new_user();
insert into public.profiles (id, full_name, email)
select id, left(coalesce(raw_user_meta_data->>'full_name',''),100), email from auth.users on conflict (id) do nothing;

create function public.yuva_review_author() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.author_name = coalesce(nullif((select full_name from public.profiles where id = new.user_id),''),'Traveller');
  return new;
end $$;
create trigger author before insert or update on public.reviews for each row execute function public.yuva_review_author();

alter table public.profiles enable row level security;
alter table public.states enable row level security;
alter table public.destinations enable row level security;
alter table public.favorites enable row level security;
alter table public.reviews enable row level security;
alter table public.trips enable row level security;

revoke all on public.profiles, public.states, public.destinations, public.favorites, public.reviews, public.trips from anon, authenticated;
grant select on public.states, public.destinations, public.reviews to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant insert, delete on public.reviews to authenticated;
grant update (rating, review_text) on public.reviews to authenticated;
grant select, insert, update, delete on public.trips to authenticated;

create policy "public read" on public.states for select using (true);
create policy "public read" on public.destinations for select using (true);
create policy "read own" on public.profiles for select to authenticated using (id = auth.uid());
create policy "update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own rows" on public.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "public read" on public.reviews for select using (true);
create policy "insert own" on public.reviews for insert to authenticated with check (user_id = auth.uid());
create policy "update own" on public.reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own" on public.reviews for delete to authenticated using (user_id = auth.uid());
create policy "own rows" on public.trips for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
commit;
