#!/bin/bash
# Autonomous eval completion loop: retries `ai:eval --resume` (2 cases only)
# with generous spacing until the suite passes or attempts are exhausted.
# Long back-off friendly: each attempt is cheap; the provider quota window
# replenishes over time.
cd /home/z/my-project
for attempt in 1 2 3 4 5 6; do
  echo "[retry-loop] attempt $attempt at $(date -Iseconds)"
  bun run ai:eval -- --resume > eval-run.log 2>&1
  VERDICT=$(grep "VERDICT" eval-run.log | tail -1 | awk '{print $2}')
  echo "[retry-loop] verdict: ${VERDICT:-unknown}"
  if [ "$VERDICT" = "PASS" ]; then
    echo "[retry-loop] suite PASSED — stopping"
    exit 0
  fi
  if [ "$attempt" != "6" ]; then
    echo "[retry-loop] cooling down 12 minutes..."
    sleep 720
  fi
done
echo "[retry-loop] exhausted all attempts"
exit 1
