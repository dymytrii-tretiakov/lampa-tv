#!/usr/bin/env bash
# Extends the Developer Mode session of an LG TV, like the EXTEND button of the Developer Mode app.
# The request goes to LG's server, so the TV may be off. Run it weekly: see README.md.
# The token is a secret. Keep it in a file that only you can read, never in this repository.
#   TOKEN_FILE=~/.config/lg-devmode/token tools/lg-devmode-renew.sh
#   DRY_RUN=1 only shows the time left
set -euo pipefail

TOKEN_FILE=${TOKEN_FILE:-$HOME/.config/lg-devmode/token}
API=https://developer.lge.com/secure

[ -s "$TOKEN_FILE" ] || { echo "no session token in $TOKEN_FILE" >&2; exit 1; }
token=$(tr -d '[:space:]' < "$TOKEN_FILE")

# LG answers {"result":"success","errorCode":"200","errorMsg":"999:51:57"}; the address goes through stdin to stay out of `ps`
call() {
    local body
    body=$(printf 'url = "%s/%s.dev?sessionToken=%s"\n' "$API" "$1" "$token" | curl -fsS -m 30 --retry 3 --retry-delay 20 -K -)
    case $body in
        *'"result":"success"'*) printf '%s\n' "$body" ;;
        *) echo "LG refused $1: $body" >&2; return 1 ;;
    esac
}
left() { call CheckDevModeSession | sed 's/.*"errorMsg":"\([^"]*\)".*/\1/'; }

before=$(left)
echo "time left: $before"
[ "${DRY_RUN:-0}" = 1 ] && exit 0
call ResetDevModeSession > /dev/null
after=$(left)
echo "extended to: $after"
