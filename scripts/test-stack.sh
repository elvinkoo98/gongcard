#!/usr/bin/env bash
set -euo pipefail
BASE=${1:-http://localhost:4173}
COOKIE_JAR=$(mktemp)
trap 'rm -f "$COOKIE_JAR"' EXIT

echo "Checking app health at ${BASE}/api/health"
curl -sS -f "$BASE/api/health"

echo
echo "Logging in as worker"
curl -sS -f -c "$COOKIE_JAR" \
  -H "Content-Type: application/json" \
  -d '{"email":"worker@workproof.local","password":"worker123"}' \
  "$BASE/api/login"

echo
echo "Checking data endpoint"
curl -sS -f -b "$COOKIE_JAR" "$BASE/api/data" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const data=JSON.parse(s); console.log(JSON.stringify({companies:data.companies.length, records:data.records.length}, null, 2));})"

echo "Stack check passed"
