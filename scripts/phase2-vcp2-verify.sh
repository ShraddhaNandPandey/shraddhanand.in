#!/usr/bin/env bash
# VCP-2 visual checkpoint — Phase 2 (SHRADDHANAND.)
# Captures every public route at 320/768/1024/1440, records horizontal
# overflow and console/page errors. Screenshots -> download/phase2-screenshots/
set -u
OUT="/home/z/my-project/download/phase2-screenshots"
mkdir -p "$OUT"

ROUTES=(
  "home|/"
  "about|/about"
  "projects|/projects"
  "project-rag|/projects/enterprise-document-qa-rag"
  "project-vrundora|/projects/vrundora"
  "research|/research"
  "research-spectral|/research/spectral-matching"
  "experience|/experience"
  "blog|/blog"
  "resume|/resume"
  "services|/services"
  "contact|/contact"
  "ai-assistant|/ai-assistant"
  "privacy-policy|/privacy-policy"
  "terms|/terms"
)

VIEWPORTS=("320 800" "768 1024" "1024 768" "1440 900")

RESULT_FILE="/tmp/vcp2-results.txt"
: > "$RESULT_FILE"

agent-browser close >/dev/null 2>&1 || true
sleep 1

for vp in "${VIEWPORTS[@]}"; do
  W=$(echo "$vp" | cut -d' ' -f1)
  H=$(echo "$vp" | cut -d' ' -f2)
  agent-browser set viewport "$W" "$H" >/dev/null 2>&1
  for entry in "${ROUTES[@]}"; do
    NAME="${entry%%|*}"
    PATH_="${entry#*|}"
    agent-browser open "http://localhost:3000${PATH_}" >/dev/null 2>&1
    agent-browser wait --load networkidle >/dev/null 2>&1
    agent-browser wait 400 >/dev/null 2>&1
    # Horizontal overflow check
    OVERFLOW=$(agent-browser eval "document.documentElement.scrollWidth > document.documentElement.clientWidth" 2>/dev/null | tail -1)
    # Console + page errors for this load
    ERRS=$(agent-browser errors 2>/dev/null | wc -l | tr -d ' ')
    agent-browser screenshot "${OUT}/vcp2-${NAME}-${W}.png" >/dev/null 2>&1
    echo "${W}|${NAME}|overflow=${OVERFLOW}|pageerrors=${ERRS}" >> "$RESULT_FILE"
  done
done

cat "$RESULT_FILE"
echo "DONE. Screenshots: $(ls "$OUT" | wc -l)"
