#!/bin/sh
# YT Cabs Blood prototype — bug watch loop.
# Every INTERVAL seconds (default 1): health + fare sanity.
# On failure: prints BUG line with timestamp and exits 1 (clear immediately, do not hide).
# Usage: ./watch.sh [iterations]   (0 = forever, default forever)
set -u
cd "$(dirname "$0")"
BIN="./ytcabs-blood"
ITER="${1:-0}"
INTERVAL="${INTERVAL:-1}"
i=0
while :; do
  i=$((i + 1))
  ts=$(date '+%Y-%m-%d %H:%M:%S %Z')
  health=$("$BIN" health 2>&1) || { echo "BUG $ts health exit non-zero: $health"; exit 1; }
  case "$health" in
    *'"ok":true'*) ;;
    *) echo "BUG $ts health bad: $health"; exit 1 ;;
  esac
  fare=$("$BIN" fare 1000 0 2>&1) || { echo "BUG $ts fare exit non-zero: $fare"; exit 1; }
  case "$fare" in
    *"discount=0"*"total=1500"*"driver_net=1425"*) ;;
    *) echo "BUG $ts fare wrong (100km full fare must total 1500, no offer): $fare"; exit 1 ;;
  esac
  first5=$("$BIN" fare 50 5 2>&1)
  case "$first5" in
    *"total=100"*"commission=0"*) ;;
    *) echo "BUG $ts first5 wrong (must total 100, no commission): $first5"; exit 1 ;;
  esac
  echo "OK $ts check=$i health+fare+first5"
  if [ "$ITER" != "0" ] && [ "$i" -ge "$ITER" ]; then
    echo "watch: $i checks passed, 0 bugs"
    exit 0
  fi
  sleep "$INTERVAL"
done
