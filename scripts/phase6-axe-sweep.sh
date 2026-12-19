#!/bin/bash
# Phase 6 accessibility sweep — axe-core (WCAG 2.0/2.1 A+AA) inside the real
# browser via agent-browser, over public routes + admin login.
# Results: /tmp/a11y/results/<name>.json
set -u
RESULTS=/tmp/a11y/results
mkdir -p "$RESULTS"

inject_axe() {
  agent-browser eval "fetch('/__axe-qa.min.js').then(r=>r.text()).then(s=>{(0,eval)(s);return true}).catch(e=>'inject-failed:'+e)" >/dev/null 2>&1
}

run_axe() {
  agent-browser eval "axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}).then(r=>JSON.stringify({violations:r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.map(n=>({target:n.target.join(' '),msg:(n.any[0]&&n.any[0].message)||''}))})),incomplete:r.incomplete.map(v=>({id:v.id,nodes:v.nodes.length}))}))" 2>/dev/null
}

ROUTES=(
  "home|/"
  "about|/about"
  "projects|/projects"
  "project-detail|/projects/enterprise-document-qa-rag"
  "research|/research"
  "research-detail|/research/spectral-matching"
  "experience|/experience"
  "blog|/blog"
  "resume|/resume"
  "services|/services"
  "contact|/contact"
  "ai-assistant|/ai-assistant"
  "privacy|/privacy-policy"
  "terms|/terms"
  "admin-login|/admin/login"
  "not-found|/does-not-exist"
)

printf "%-18s %-28s %s\n" "ROUTE" "VIOLATIONS" "INCOMPLETE"
for entry in "${ROUTES[@]}"; do
  name="${entry%%|*}"
  path="${entry#*|}"
  agent-browser open "http://localhost:3000${path}" >/dev/null 2>&1
  sleep 0.5
  inject_axe
  sleep 0.3
  out=$(run_axe)
  echo "$out" > "$RESULTS/$name.json"
  summary=$(python3 -c "
import json,sys
try:
    r=json.loads(open('$RESULTS/$name.json').read().strip().strip('\"').encode().decode('unicode_escape').encode('latin1',errors='replace').decode('utf-8',errors='replace')) if False else json.loads(open('$RESULTS/$name.json').read().strip().strip('\"').replace('\\\\\"','\"'))
except Exception as e:
    try:
        import re
        raw=open('$RESULTS/$name.json').read().strip()
        raw=raw[1:-1] if raw.startswith('\"') else raw
        raw=raw.replace('\\\\\"','\"').replace('\\\\n',' ')
        r=json.loads(raw)
    except Exception as e2:
        print('PARSE-ERR'); sys.exit()
v=[(x['id'],x['impact'],len(x['nodes'])) for x in r.get('violations',[])]
inc=sum(x['nodes'] for x in r.get('incomplete',[]))
print(', '.join(f'{i}({imp},{n})' for i,imp,n in v) if v else 'CLEAN', f'| incomplete:{inc}')
" 2>/dev/null)
  printf "%-18s %s\n" "$name" "$summary"
done
echo "-----"
echo "Full JSON in $RESULTS/"
