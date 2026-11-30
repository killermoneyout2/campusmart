#!/usr/bin/env bash
# Rebuild a throwaway database, apply every migration in order, run every SQL test.
# Needs a local PostgreSQL. Usage:  supabase/tests/run_local.sh [database-name]
# Connection settings come from the usual PG* environment variables.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
db="${1:-passify_market_test}"
psql_db() { psql -v ON_ERROR_STOP=1 -q -X -d "$db" "$@"; }

psql -X -q -d postgres -c "drop database if exists $db" -c "create database $db"
psql_db -f "$here/local/supabase_shim.sql"

fail=0
for f in "$here"/../migrations/*.sql; do
  if out=$(psql_db -f "$f" 2>&1); then echo "ok    $(basename "$f")"
  else echo "FAIL  $(basename "$f")"; echo "$out" | grep -v NOTICE | sed 's/^/      /'; fail=1; fi
done
for f in "$here"/*.sql; do
  if out=$(psql_db -f "$f" 2>&1) && grep -q "passed" <<<"$out"; then echo "pass  $(basename "$f")"
  else echo "FAIL  $(basename "$f")"; echo "$out" | grep -E "ERROR|FAIL" | sed 's/^/      /'; fail=1; fi
done
exit $fail
