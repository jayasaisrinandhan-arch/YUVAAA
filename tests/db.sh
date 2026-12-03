#!/bin/sh
# Local database test. Needs PostgreSQL 16. Run from the app folder as a non-root user.
set -e
B=/usr/lib/postgresql/16/bin; D=$(mktemp -d)
$B/initdb -D $D/db -U postgres >/dev/null
$B/pg_ctl -D $D/db -o "-k $D -c listen_addresses=''" -l $D/log -w start >/dev/null
trap "$B/pg_ctl -D $D/db -w stop >/dev/null; rm -rf $D" EXIT
run() { psql -h $D -U postgres -qtA -v ON_ERROR_STOP=1 -f "$1"; }
run tests/stub.sql; run supabase/migrations/001_schema.sql; run supabase/migrations/002_seed_places.sql; run supabase/migrations/002_seed_places.sql; run tests/rls.sql
echo "--- rerunning migration must refuse:"
run supabase/migrations/001_schema.sql 2>&1 | grep -o "Nothing changed.*exist: [a-z, ]*" 
