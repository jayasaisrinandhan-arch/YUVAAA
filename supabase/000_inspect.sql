-- Read only. Run first in the Supabase SQL Editor and keep the result.
select 'column' as kind, table_schema||'.'||table_name as item, column_name||' '||data_type as detail
from information_schema.columns where table_schema='public'
union all select 'policy', schemaname||'.'||tablename, policyname||' ('||cmd||')' from pg_policies where schemaname in ('public','storage')
union all select 'rls', n.nspname||'.'||c.relname, c.relrowsecurity::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'
union all select 'bucket', id, 'public='||public::text from storage.buckets
union all select 'auth trigger', tgname, tgfoid::regproc::text from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal
order by 1,2,3;
