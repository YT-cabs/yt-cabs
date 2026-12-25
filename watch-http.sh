#!/bin/sh
# Every second: HTTP health + estimate sanity against a running Blood server.
# Usage: PORT=18091 ./watch-http.sh [iterations]
set -u
PORT="${PORT:-18091}"; ITER="${1:-0}"; i=0
while :; do
  i=$((i+1)); ts=$(date '+%Y-%m-%d %H:%M:%S %Z')
  h=$(curl -s -m 2 "localhost:$PORT/api/health") || { echo "BUG $ts health unreachable"; exit 1; }
  case "$h" in *'"engine":"blood"'*) ;; *) echo "BUG $ts health: $h"; exit 1;; esac
  e=$(curl -s -m 2 -X POST "localhost:$PORT/api/estimate" -d '{"km_x10":1000}')
  case "$e" in *'"total":1470'*|*'"total":1440'*|*'"total":1455'*|*'"total":1425'*|*'"total":1485'*) ;; *) echo "BUG $ts estimate: $e"; exit 1;; esac
  echo "OK $ts check=$i http health+estimate"
  [ "$ITER" != "0" ] && [ "$i" -ge "$ITER" ] && { echo "watch-http: $i checks passed, 0 bugs"; exit 0; }
  sleep 1
done
