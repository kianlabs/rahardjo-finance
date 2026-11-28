#!/usr/bin/env bash
# Jalankan migrasi + tes SQL di Postgres sekali pakai (Docker).
# TIDAK PERNAH menyentuh database remote — semua tes punya safety guard
# (nama DB disposable + loopback + tolak skema vault Supabase).
#
# Cara pakai (dari root repo):
#   ./supabase/tests/run-local.sh            # bootstrap + semua migrasi + tes 01-06
#   ./supabase/tests/run-local.sh 06         # hanya tes 06 (tetap jalankan bootstrap + migrasi)
#   ./supabase/tests/run-local.sh 02 06      # hanya tes 02 dan 06
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
CONTAINER="rahardjo-pg-test"
IMAGE="${PG_IMAGE:-postgres:17}"

if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: docker tidak ditemukan di mesin ini." >&2
  exit 1
fi

docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
docker run --rm -d --name "$CONTAINER" \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=postgres \
  -v "$REPO_DIR/supabase:/supabase:ro" \
  "$IMAGE" >/dev/null

cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "Menunggu Postgres siap..."
for _ in $(seq 1 60); do
  if docker exec "$CONTAINER" pg_isready -U postgres -d postgres >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
docker exec "$CONTAINER" pg_isready -U postgres -d postgres >/dev/null

# The image runs a temporary server for initdb and then restarts, so pg_isready can pass
# just before that restart. Wait until real queries succeed three times in a row.
ok=0
for _ in $(seq 1 60); do
  if docker exec "$CONTAINER" psql -U postgres -d postgres -tAc 'select 1' >/dev/null 2>&1; then
    ok=$((ok + 1))
    [ "$ok" -ge 3 ] && break
  else
    ok=0
  fi
  sleep 1
done

psql_file() {
  echo "== $1 =="
  docker exec -i "$CONTAINER" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f "$1"
}

psql_file /supabase/tests/00_local_bootstrap.sql
for migration in "$REPO_DIR"/supabase/migrations/*.sql; do
  psql_file "/supabase/migrations/$(basename "$migration")"
done

if [ "$#" -eq 0 ]; then
  for file in "$REPO_DIR"/supabase/tests/[0-9][0-9]_*.sql; do
    base="$(basename "$file")"
    case "$base" in
      00_*) continue ;;
    esac
    psql_file "/supabase/tests/$base"
  done
else
  for n in "$@"; do
    file="$(ls "$REPO_DIR"/supabase/tests/"$n"_*.sql 2>/dev/null | head -n 1)"
    if [ -z "$file" ]; then
      echo "ERROR: tidak ada file tes bernomor $n" >&2
      exit 1
    fi
    psql_file "/supabase/tests/$(basename "$file")"
  done
fi

echo "SEMUA TES SQL LULUS"
