#!/bin/sh
# Runs the pgTAP tests in supabase/tests/database against the local database
# (start it first with `pnpm supabase:start`). Uses psql inside the database
# container, so no extra Docker image is needed.
# Fails when psql fails or any test prints "not ok".
set -e

for file in supabase/tests/database/*.test.sql; do
  echo "# $file"
  out=$(docker exec -i supabase_db_Landfall \
    psql -U postgres -d postgres -X -q -t -A -v ON_ERROR_STOP=1 < "$file")
  echo "$out"
  if echo "$out" | grep -q '^not ok'; then
    exit 1
  fi
done
