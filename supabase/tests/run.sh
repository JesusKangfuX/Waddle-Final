#!/usr/bin/env bash
# รันทดสอบ SQL กับ Postgres ธรรมดาในเครื่อง (ไม่ต้องใช้ Docker/Supabase CLI)
#   PGHOST=/tmp PGPORT=54329 PGUSER=postgres bash supabase/tests/run.sh [--no-seed]
# สร้างฐานข้อมูลใหม่ waddle_test → stub ของ Supabase → migrations ทั้งหมด → seed → ไฟล์ทดสอบ supabase/tests/test_*.sql
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${TEST_DB:-waddle_test}
PSQL="psql -X -q -v ON_ERROR_STOP=1"
dropdb --if-exists "$DB" >/dev/null 2>&1 || true
createdb "$DB"
$PSQL -d "$DB" -f supabase/tests/_supabase_stub.sql >/dev/null
# R-35: ลง migration ทุกไฟล์ในการเชื่อมต่อเดียว แต่ละไฟล์เป็น transaction เดียว เหมือน supabase db push
# (ของใน pg_temp จากไฟล์ก่อนหน้ายังอยู่ → จับได้ถ้าไฟล์ไหนสร้างของชั่วคราวซ้ำชื่อ)
all=$(mktemp)
for f in supabase/migrations/*.sql; do
  echo "migrate  $(basename "$f")"
  { echo "begin;"; echo "\\echo $(basename "$f")"; cat "$f"; echo; echo "commit;"; echo "reset all;"; } >> "$all"
done
$PSQL -d "$DB" -f "$all" >/dev/null
rm -f "$all"
if [[ "${1:-}" != "--no-seed" && -f supabase/seed.sql ]]; then
  echo "seed     seed.sql"
  $PSQL -d "$DB" -f supabase/seed.sql >/dev/null
fi
status=0
for f in supabase/tests/test_*.sql; do
  [[ -e "$f" ]] || continue
  if out=$($PSQL -d "$DB" -f "$f" 2>&1); then
    echo "PASS     $(basename "$f")"
  else
    echo "FAIL     $(basename "$f")"; echo "$out" | tail -20; status=1
  fi
done
exit $status
