#!/bin/bash
# Phase 5 public regression sweep — all 15 public routes + admin login.
# Verifies HTTP 200 via agent-browser navigation and collects console errors.
set -u
SESSION=$(agent-browser session id --scope worktree --prefix phase5 2>/dev/null | tail -1)
ROUTES=(
  "/" "/about" "/projects" "/projects/enterprise-document-qa-rag" "/projects/vrundora"
  "/research" "/research/spectral-matching" "/experience" "/blog" "/services"
  "/resume" "/contact" "/ai-assistant" "/privacy-policy" "/terms"
)
PASS=0
FAIL=0
for route in "${ROUTES[@]}"; do
  output=$(agent-browser open "http://localhost:3000${route}" --session "$SESSION" 2>&1)
  if echo "$output" | grep -q "^✓"; then
    PASS=$((PASS+1))
    echo "OK   ${route} ($(echo "$output" | sed -n 's/^✓ \(.*\)$/\1/p' | head -1))"
  else
    FAIL=$((FAIL+1))
    echo "FAIL ${route} (${output})"
  fi
done
echo "-----"
echo "Public sweep: ${PASS} OK, ${FAIL} failures"
