#!/bin/bash
# Phase 6 — VCP-4 final visual gate (v2 §15.17) via agent-browser.
# Breakpoints: 320 / 768 / 1024 / 1440. Full-page screenshots into
# download/phase6-screenshots/. Dark mode via next-themes localStorage.
set -u
OUT=/home/z/my-project/download/phase6-screenshots
mkdir -p "$OUT"
BASE=http://localhost:3000

vp() { agent-browser set viewport "$1" "$2" >/dev/null 2>&1; }

shoot() { # name path
  agent-browser open "$BASE$2" >/dev/null 2>&1
  sleep 1.2
  agent-browser screenshot --full "$OUT/$1.png" >/dev/null 2>&1
  echo "  captured $1"
}

dark() {
  agent-browser eval "localStorage.setItem('theme','dark'); 'ok'" >/dev/null 2>&1
}

echo "== VCP-4 1440 desktop =="
vp 1440 900
shoot vcp4-home-1440 /
shoot vcp4-projects-1440 /projects
shoot vcp4-project-detail-1440 /projects/enterprise-document-qa-rag
shoot vcp4-research-detail-1440 /research/spectral-matching
shoot vcp4-blog-1440 /blog
shoot vcp4-resume-1440 /resume
shoot vcp4-services-1440 /services
shoot vcp4-about-1440 /about
shoot vcp4-contact-1440 /contact
shoot vcp4-ai-assistant-1440 /ai-assistant
shoot vcp4-admin-login-1440 /admin/login

echo "== VCP-4 1024 laptop =="
vp 1024 768
shoot vcp4-home-1024 /

echo "== VCP-4 768 tablet =="
vp 768 900
shoot vcp4-home-768 /
shoot vcp4-contact-768 /contact
shoot vcp4-ai-assistant-768 /ai-assistant

echo "== VCP-4 320 mobile =="
vp 320 720
shoot vcp4-home-320 /
shoot vcp4-home-320-menu /   # (menu state captured via closed nav; hamburger interaction in walkthrough)
shoot vcp4-projects-320 /projects
shoot vcp4-contact-320 /contact
shoot vcp4-ai-assistant-320 /ai-assistant
shoot vcp4-admin-login-320 /admin/login

echo "== VCP-4 dark mode (1440) =="
vp 1440 900
dark
shoot vcp4-home-dark-1440 /
shoot vcp4-projects-dark-1440 /projects
shoot vcp4-ai-assistant-dark-1440 /ai-assistant
agent-browser eval "localStorage.setItem('theme','light'); 'ok'" >/dev/null 2>&1

echo "== VCP-4 resume print (PDF) =="
vp 1440 900
agent-browser open "$BASE/resume" >/dev/null 2>&1
sleep 1.5
agent-browser pdf "$OUT/vcp4-resume-print.pdf" >/dev/null 2>&1
echo "  captured resume print PDF"

echo "-----"
ls -la "$OUT" | tail -22
