-- YUVA TOURISM: separate "yuva" schema. Existing public tables are not altered.
begin;
create schema yuva;
grant usage on schema yuva to anon, authenticated, service_role;

create table yuva.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  email text, avatar_url text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create table yuva.states (
  id bigint generated always as identity primary key,
  slug text not null unique, name text not null unique,
  type text not null check (type in ('state','ut')), region text not null,
  description text, cover_image text);

create table yuva.destinations (
  id bigint generated always as identity primary key,
  slug text not null unique, name text not null,
  state_id bigint not null references yuva.states(id),
  district text, category text, description text, hero_image text, best_time_to_visit text,
  latitude double precision, longitude double precision,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index destinations_state_idx on yuva.destinations(state_id);

create table yuva.favorites (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  destination_id bigint not null references yuva.destinations(id) on delete cascade,
  created_at timestamptz not null default now(), unique (user_id, destination_id));

create table yuva.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  destination_id bigint not null references yuva.destinations(id) on delete cascade,
  author_name text not null default 'Traveller',
  rating int not null check (rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 3 and 2000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (user_id, destination_id));
create index reviews_destination_idx on yuva.reviews(destination_id);

create table yuva.trips (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_name text not null check (char_length(btrim(trip_name)) between 1 and 120),
  state_slug text not null references yuva.states(slug),
  start_date date not null, end_date date not null check (end_date >= start_date),
  travelers int not null check (travelers between 1 and 30),
  total_budget numeric not null default 0 check (total_budget >= 0),
  plan jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index trips_user_idx on yuva.trips(user_id);

create function yuva.touch() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create trigger touch before update on yuva.profiles for each row execute function yuva.touch();
create trigger touch before update on yuva.reviews for each row execute function yuva.touch();
create trigger touch before update on yuva.trips for each row execute function yuva.touch();

create function yuva.new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into yuva.profiles (id, full_name, email)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name',''),100), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger yuva_schema_new_user after insert on auth.users for each row execute function yuva.new_user();
insert into yuva.profiles (id, full_name, email)
select id, left(coalesce(raw_user_meta_data->>'full_name',''),100), email from auth.users on conflict (id) do nothing;

create function yuva.review_author() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.author_name = coalesce(nullif((select full_name from yuva.profiles where id = new.user_id),''),'Traveller');
  return new;
end $$;
create trigger author before insert or update on yuva.reviews for each row execute function yuva.review_author();

alter table yuva.profiles enable row level security;
alter table yuva.states enable row level security;
alter table yuva.destinations enable row level security;
alter table yuva.favorites enable row level security;
alter table yuva.reviews enable row level security;
alter table yuva.trips enable row level security;

revoke all on yuva.profiles, yuva.states, yuva.destinations, yuva.favorites, yuva.reviews, yuva.trips from anon, authenticated;
grant select on yuva.states, yuva.destinations, yuva.reviews to anon, authenticated;
grant select on yuva.profiles to authenticated;
grant update (full_name) on yuva.profiles to authenticated;
grant select, insert, delete on yuva.favorites to authenticated;
grant insert, delete on yuva.reviews to authenticated;
grant update (rating, review_text) on yuva.reviews to authenticated;
grant select, insert, update, delete on yuva.trips to authenticated;

create policy "public read" on yuva.states for select using (true);
create policy "public read" on yuva.destinations for select using (true);
create policy "read own" on yuva.profiles for select to authenticated using (id = auth.uid());
create policy "update own" on yuva.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own rows" on yuva.favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "public read" on yuva.reviews for select using (true);
create policy "insert own" on yuva.reviews for insert to authenticated with check (user_id = auth.uid());
create policy "update own" on yuva.reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own" on yuva.reviews for delete to authenticated using (user_id = auth.uid());
create policy "own rows" on yuva.trips for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant all on all tables in schema yuva to service_role;

create temp table seed(name text, type text, region text, places text) on commit drop;
insert into seed values
('Andhra Pradesh','state','South','Araku Valley;Borra Caves;Gandikota;Tirupati'),
('Arunachal Pradesh','state','Northeast','Tawang;Ziro Valley;Bomdila;Namdapha National Park'),
('Assam','state','Northeast','Kaziranga National Park;Majuli;Kamakhya Temple;Manas National Park'),
('Bihar','state','East','Bodh Gaya;Nalanda;Rajgir;Vikramshila'),
('Chhattisgarh','state','Central','Chitrakote Falls;Sirpur;Barnawapara Sanctuary;Tirathgarh Falls'),
('Goa','state','West','Palolem Beach;Old Goa;Fort Aguada;Dudhsagar Falls'),
('Gujarat','state','West','Rann of Kutch;Gir National Park;Somnath Temple;Rani ki Vav'),
('Haryana','state','North','Kurukshetra;Sultanpur National Park;Morni Hills;Pinjore Gardens'),
('Himachal Pradesh','state','North','Manali;Shimla;Spiti Valley;Dharamshala'),
('Jharkhand','state','East','Hundru Falls;Betla National Park;Netarhat;Baidyanath Temple'),
('Karnataka','state','South','Hampi;Mysore Palace;Coorg;Gokarna'),
('Kerala','state','South','Munnar;Alappuzha Backwaters;Wayanad;Varkala'),
('Madhya Pradesh','state','Central','Khajuraho;Sanchi Stupa;Kanha National Park;Orchha'),
('Maharashtra','state','West','Ajanta Caves;Ellora Caves;Lonavala;Gateway of India'),
('Manipur','state','Northeast','Loktak Lake;Kangla Fort;Keibul Lamjao National Park;Ukhrul'),
('Meghalaya','state','Northeast','Cherrapunji;Dawki;Shillong;Mawlynnong'),
('Mizoram','state','Northeast','Aizawl;Phawngpui Peak;Vantawng Falls;Reiek'),
('Nagaland','state','Northeast','Dzukou Valley;Kohima;Khonoma;Mokokchung'),
('Odisha','state','East','Konark Sun Temple;Puri;Chilika Lake;Simlipal National Park'),
('Punjab','state','North','Golden Temple;Jallianwala Bagh;Wagah Border;Anandpur Sahib'),
('Rajasthan','state','North','Jaipur;Udaipur;Jaisalmer;Ranthambore'),
('Sikkim','state','Northeast','Gangtok;Pelling;Tsomgo Lake;Yumthang Valley'),
('Tamil Nadu','state','South','Madurai;Mahabalipuram;Ooty;Rameswaram'),
('Telangana','state','South','Charminar;Golconda Fort;Ramappa Temple;Bogatha Waterfalls'),
('Tripura','state','Northeast','Ujjayanta Palace;Neermahal;Unakoti;Jampui Hills'),
('Uttar Pradesh','state','North','Taj Mahal;Varanasi;Fatehpur Sikri;Sarnath'),
('Uttarakhand','state','North','Rishikesh;Nainital;Valley of Flowers;Kedarnath'),
('West Bengal','state','East','Darjeeling;Sundarbans;Victoria Memorial;Santiniketan'),
('Andaman and Nicobar Islands','ut','East','Radhanagar Beach;Cellular Jail;Ross Island;Baratang Island'),
('Chandigarh','ut','North','Rock Garden;Sukhna Lake;Capitol Complex;Rose Garden'),
('Dadra and Nagar Haveli and Daman and Diu','ut','West','Diu Fort;Nagoa Beach;Devka Beach;Vanganga Lake Garden'),
('Delhi','ut','North','Red Fort;Qutub Minar;Humayun''s Tomb;India Gate'),
('Jammu and Kashmir','ut','North','Dal Lake;Gulmarg;Pahalgam;Sonamarg'),
('Ladakh','ut','North','Pangong Lake;Nubra Valley;Thiksey Monastery;Tso Moriri'),
('Lakshadweep','ut','South','Agatti Island;Bangaram Island;Minicoy;Kavaratti'),
('Puducherry','ut','South','Promenade Beach;Auroville;White Town;Paradise Beach');

insert into yuva.states (slug, name, type, region)
select trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')), name, type, region from seed;

insert into yuva.destinations (slug, name, state_id)
select trim(both '-' from regexp_replace(lower(p || ' ' || s.name), '[^a-z0-9]+', '-', 'g')), p, s.id
from seed d join yuva.states s on s.name = d.name,
     unnest(string_to_array(d.places, ';')) as p;
commit;
