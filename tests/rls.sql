\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','a@test.dev','{"full_name":"User A"}'),('00000000-0000-0000-0000-00000000000b','b@test.dev','{"full_name":"User B"}');
create function pg_temp.denied(q text) returns text language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; if n=0 then return 'PASS blocked'; end if; raise exception 'FAIL allowed: %', q;
exception when insufficient_privilege then return 'PASS denied'; end $$;
create function pg_temp.ok(c boolean, label text) returns text language plpgsql as $$ begin if c then return 'PASS '||label; end if; raise exception 'FAIL %', label; end $$;
select pg_temp.ok((select count(*) from public.states)=36,'36 states and UTs');
select pg_temp.ok((select count(*) from public.destinations)=144,'144 destinations');
select pg_temp.ok((select count(*) from public.profiles)=2,'profiles created on signup');
set role authenticated; set test.uid='00000000-0000-0000-0000-00000000000a';
insert into public.favorites(destination_id) values (1);
insert into public.reviews(destination_id,rating,review_text) values (1,4,'Lovely place');
insert into public.trips(trip_name,state_slug,start_date,end_date,travelers,plan) values ('A trip','kerala','2027-01-01','2027-01-03',2,'{}');
select pg_temp.ok((select author_name from public.reviews)='User A','review author from profile');
select pg_temp.denied($q$insert into public.favorites(user_id,destination_id) values ('00000000-0000-0000-0000-00000000000b',2)$q$);
select pg_temp.denied($q$update public.trips set user_id='00000000-0000-0000-0000-00000000000b'$q$);
select pg_temp.denied($q$update public.reviews set author_name='Someone else'$q$);
set test.uid='00000000-0000-0000-0000-00000000000b';
select pg_temp.ok((select count(*) from public.trips)+(select count(*) from public.favorites)=0,'B cannot see A trips or favorites');
select pg_temp.ok((select count(*) from public.profiles)=1,'B sees only own profile');
select pg_temp.denied('delete from public.reviews');
select pg_temp.denied('update public.trips set trip_name=''x''');
select pg_temp.denied($q$update public.profiles set full_name='x' where id='00000000-0000-0000-0000-00000000000a'$q$);
set role anon; set test.uid='';
select pg_temp.ok((select count(*) from public.reviews)=1,'visitors read reviews');
select pg_temp.denied('select * from public.trips');
select pg_temp.denied('select * from public.profiles');
select pg_temp.denied('delete from public.destinations');
