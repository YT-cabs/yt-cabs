#!/bin/sh
set -eu
cd "$(dirname "$0")"
export HOME="/home/hatch/workspace/yt-cabs-blood-rattle/home"
export PATH="$PWD/.blood/bin:$PATH"
export TMPDIR="$PWD/tmp"
mkdir -p "$HOME" "$TMPDIR" logs
cd ytcabs
blood check
blood test
blood lint || true
blood build ytcabs.main -o ../ytcabs-blood
cd ..
./ytcabs-blood health
./ytcabs-blood demo
./watch.sh 5
rm -f /tmp/blood-test-data.json
ADMIN_PASSWORD=testadmin SESSION_SECRET=test-secret PUBLIC_DIR="$PWD/public" ./ytcabs-blood serve 18091 /tmp/blood-test-data.json > logs/serve.log 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
sleep 1
PORT=18091 ./watch-http.sh 5
curl -s localhost:18091/api/health | grep -q '"engine":"blood"'
curl -s localhost:18091/api/health | grep -q '"razorpayEnabled":false'
curl -s localhost:18091/ | grep -qi 'yt cabs'
curl -s localhost:18091/svelte.html | grep -qi 'yt'
curl -s localhost:18091/contact.html | grep -qi 'yt'
# concurrency: 20 parallel health + one slow partial client must not block
seq 1 20 | xargs -P 20 -I{} curl -s -m 5 localhost:18091/api/health | grep -o '"engine":"blood"' | wc -l | grep -q '^20$'
python3 - <<'PYEOF'
import socket, time, urllib.request
slow = socket.create_connection(("127.0.0.1", 18091))
slow.sendall(b"GET /api/health HTTP/1.1\r\n")  # partial, holds open
t0 = time.time()
body = urllib.request.urlopen("http://127.0.0.1:18091/api/health", timeout=5).read().decode()
assert '"engine":"blood"' in body, body
assert time.time() - t0 < 3, "slow client blocked server"
slow.close()
print("concurrency ok: slow client did not block")
PYEOF
node nav-test.js
echo "ALL BLOOD CHECKS PASSED"
