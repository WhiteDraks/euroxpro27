#!/usr/bin/env bash
# Live security check for the site and the delegate app. Read-only: it
# only sends requests a stranger could send, and changes nothing.
# Usage: SITE_URL=https://... APP_URL=https://... bash scripts/security-probe.sh
set -u
SITE="${SITE_URL:-https://euroxpro27.vercel.app}"
APP="${APP_URL:-https://app-mobile-murex.vercel.app}"
fail=0
pass() { echo "PASS  $1"; }
bad() { echo "FAIL  $1"; fail=1; }
check() { if eval "$2"; then pass "$1"; else bad "$1"; fi; }
code() { curl -s -o /dev/null -w "%{http_code}" --max-time 20 "$@"; }
# Vercel's firewall (bot protection / attack mode) may stop a script before
# it reaches the app; that also keeps it out, but then the app's own check
# could not be seen, so the line says so instead of passing silently.
FWFLAG=$(mktemp); rm -f "$FWFLAG"
fwhit() { [[ -e $FWFLAG ]]; }
vcode() {
  local hdrs c
  hdrs=$(curl -s -D - -o /dev/null --max-time 20 "$@")
  c=$(awk 'NR==1{print $2}' <<<"$hdrs")
  if [[ $c == 403 || $c == 429 ]] && grep -qi '^x-vercel-mitigated:' <<<"$hdrs"; then touch "$FWFLAG"; echo "firewall"; else echo "$c"; fi
}

for base in "$SITE" "$APP"; do
  echo "== $base"
  h=$(curl -sI --max-time 20 "$base/")
  for hdr in strict-transport-security x-frame-options x-content-type-options referrer-policy content-security-policy permissions-policy; do
    check "header $hdr" "grep -qi '^$hdr:' <<<\"\$h\""
  done
  check "no x-powered-by" "! grep -qi '^x-powered-by:' <<<\"\$h\""
  plain=$(code "http://${base#https://}/")
  check "plain HTTP redirects to HTTPS ($plain)" "[[ $plain == 30[1278] ]]"
  for f in .env .env.local .env.production .git/config .git/HEAD package.json package-lock.json .vercel/project.json next.config.ts vercel.json README.md docs/custom-domain.md .claude/settings.json lib/api.js lib/kv.js dev-server.js; do
    c=$(code "$base/$f")
    body=$(curl -s --max-time 20 "$base/$f" | head -c 200)
    # The app answers unknown paths with its own page (index.html); that is fine.
    if [[ $c == 200 ]] && ! grep -qi "<!doctype html" <<<"$body"; then bad "exposed file /$f ($c)"; else pass "not exposed /$f ($c)"; fi
  done
done

echo "== site admin"
c=$(vcode -X PUT "$SITE/api/admin/content" -H "content-type: application/json" -H "origin: $SITE" -d '{}')
check "content save needs sign-in ($c)" "[[ $c == 401 || $c == firewall ]]"
c=$(code -X POST "$SITE/api/admin/login" -H "content-type: application/json" -H "origin: https://evil.example" -d '{"password":"x"}')
check "login from another site refused ($c)" "[[ $c == 403 ]]"
acao=$(curl -s -D - -o /dev/null --max-time 20 -X OPTIONS "$SITE/api/admin/content" -H "origin: https://evil.example" -H "access-control-request-method: PUT" | grep -i '^access-control-allow-origin' || true)
check "no CORS for other sites (site)" "[[ -z \"$acao\" ]]"

echo "== app API"
c=$(vcode "$APP/api/admin/users")
check "organizer API needs sign-in ($c)" "[[ $c == 401 || $c == firewall ]]"
c=$(vcode "$APP/api/me")
check "profile needs sign-in ($c)" "[[ $c == 401 || $c == firewall ]]"
c=$(code -X POST "$APP/api/auth/logout-all" -H "origin: https://evil.example" -H "sec-fetch-site: cross-site")
check "cross-site POST refused ($c)" "[[ $c == 403 ]]"
acao=$(curl -s -D - -o /dev/null --max-time 20 -X OPTIONS "$APP/api/me" -H "origin: https://evil.example" -H "access-control-request-method: POST" | grep -i '^access-control-allow-origin' || true)
check "no CORS for other sites (app)" "[[ -z \"$acao\" ]]"
BAD_TOKEN="not-the-real-integration-token"
c=$(vcode "$APP/api/integration/delegates" -H "authorization: Bearer $BAD_TOKEN") # gitleaks:allow (made-up value)
check "integration API refuses a wrong token ($c)" "[[ $c == 401 || $c == 404 || $c == firewall ]]"
r=$(curl -s --max-time 20 -X POST "$APP/api/auth/login" -H "content-type: application/json" -H "origin: $APP" -d '{"email":"nobody@example.invalid","password":"wrong-password-1"}')
check "unknown e-mail gives the generic error" "grep -q 'bad_credentials\|login_wait\|rate_limited\|Vercel Security Checkpoint' <<<\"\$r\" || fwhit"
c=$(vcode -X POST "$APP/api/auth/reset" -H "content-type: application/json" -H "origin: $APP" -d '{"token":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","password":"Some-pass-123"}')
check "made-up reset link refused ($c; 404 = not deployed yet)" "[[ $c == 400 || $c == 404 || $c == firewall ]]"
fwhit && echo "NOTE  Vercel firewall stopped some requests from this machine before they reached the app."
exit $fail
