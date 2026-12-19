#!/usr/bin/env bash
# Resilient route warm-up for the platform dev server.
# The sandbox kills next-server after a few heavy compiles; the Turbopack
# compile cache persists in .next, so restarting and retrying accumulates
# progress until every route is cached and serving is cheap.
set -u
cd /home/z/my-project

ROUTES=(
  "research" "experience" "blog" "resume" "services" "contact"
  "ai-assistant" "privacy-policy" "terms"
  "projects/enterprise-document-qa-rag" "projects/vrundora"
  "research/spectral-matching" "sitemap.xml" "robots.txt" "rss.xml"
)

start_server() {
  pkill -f "next dev" 2>/dev/null
  pkill -f "next-server" 2>/dev/null
  sleep 2
  setsid nohup bun run dev </dev/null >/dev/null 2>&1 &
  disown
  # Wait until port 3000 answers
  for _ in $(seq 1 30); do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 60 http://localhost:3000/ 2>/dev/null)
    if [ "$code" != "000" ]; then return 0; fi
    sleep 3
  done
  return 1
}

for route in "${ROUTES[@]}"; do
  for attempt in 1 2 3 4 5; do
    code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 90 "http://localhost:3000/$route" 2>/dev/null)
    if [ "$code" != "000" ]; then
      echo "$route: $code (attempt $attempt)"
      break
    fi
    echo "$route: server down (attempt $attempt) — restarting"
    start_server || { echo "failed to start server"; exit 1; }
  done
done

# Final health sweep
echo "--- final sweep ---"
for route in "" about projects research experience blog resume services contact ai-assistant privacy-policy terms; do
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 30 "http://localhost:3000/$route" 2>/dev/null)
  echo "/$route → $code"
done
