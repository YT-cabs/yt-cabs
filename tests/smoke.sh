set -u
cd ~/workspace/yt-cabs-rust
rm -rf /tmp/yt-rust-test && mkdir -p /tmp/yt-rust-test
cp -r public /tmp/yt-rust-test/
PORT=3917 DATA_FILE=/tmp/yt-rust-test/data.json PUBLIC_DIR=/tmp/yt-rust-test/public ADMIN_PASSWORD=testadmin SESSION_SECRET=testsecret ./target/release/yt-cabs-rust > /tmp/yt-rust-test/log.txt 2>&1 &
PID=$!
trap "kill $PID" EXIT
sleep 1
B=http://127.0.0.1:3917
pass=0; fail=0
chk(){ if echo "$2" | grep -q "$3"; then echo "PASS $1"; pass=$((pass+1)); else echo "FAIL $1 :: $2"; fail=$((fail+1)); fi; }
J(){ curl -s -H 'Content-Type: application/json' "$@"; }
chk health "$(J $B/api/health)" '"ok":true'
chk engine "$(J $B/api/health)" '"engine":"rust"'
chk estimate5 "$(J "$B/api/estimate?km=5")" '"fare":100'
chk estimate100 "$(J "$B/api/estimate?km=100")" '"grossFare":1500'
chk drop_blocked "$(J "$B/api/estimate?km=40&tripType=drop")" '"dropEligible":false'
chk home "$(curl -s $B/)" 'YT Cabs'
chk contact "$(curl -s $B/contact)" 'YT Cabs'
chk daily_ad "$(J $B/api/daily-ad)" '"offerPct"'
chk support "$(J -X POST -d '{"message":"fare evlo?","lang":"ta"}' $B/api/support-chat)" 'reply'
CUST=$(J -X POST -d '{"name":"Test Cust","phone":"9000000011","password":"pass1234"}' $B/api/register-customer)
CT=$(echo "$CUST" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
chk cust_register "$CUST" '"token"'
chk cust_login "$(J -X POST -d '{"phone":"9000000011","password":"pass1234"}' $B/api/login-customer)" '"token"'
chk cust_wrong "$(J -X POST -d '{"phone":"9000000011","password":"nope"}' $B/api/login-customer)" 'error'
DRV=$(J -X POST -d '{"name":"Test Driver","phone":"9000000022","password":"pass1234","vehicleNo":"TN47AB1234","carType":"Sedan"}' $B/api/register-driver)
chk drv_register "$DRV" '"status":"pending"'
ADM=$(J -X POST -d '{"password":"testadmin"}' $B/api/login-admin)
AT=$(echo "$ADM" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
STATE=$(J -H "Authorization: Bearer $AT" $B/api/admin/state)
DID=$(echo "$STATE" | python3 -c 'import sys,json;print(json.load(sys.stdin)["drivers"][0]["id"])')
chk admin_state "$STATE" '"drivers"'
chk approve "$(J -X POST -H "Authorization: Bearer $AT" -d "{\"driverId\":\"$DID\",\"status\":\"approved\"}" $B/api/admin/driver-status)" '"ok":true'
chk wallet_adjust "$(J -X POST -H "Authorization: Bearer $AT" -d "{\"driverId\":\"$DID\",\"amount\":500}" $B/api/admin/wallet-adjust)" '"walletBalance":500'
DLOGIN=$(J -X POST -d '{"phone":"9000000022","password":"pass1234"}' $B/api/login-driver)
DT=$(echo "$DLOGIN" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
chk drv_login "$DLOGIN" '"token"'
chk drv_online "$(J -X POST -H "Authorization: Bearer $DT" -d '{"lat":10.9601,"lng":78.0766}' $B/api/driver/location)" '"online":true'
BOOK=$(J -X POST -H "Authorization: Bearer $CT" -d '{"pickup":"Karur","drop":"Erode","pickupLat":10.9601,"pickupLng":78.0766,"dropLat":11.341,"dropLng":77.7172,"tripType":"round","estKm":130}' $B/api/book)
chk book "$BOOK" '"booking"'
BID=$(echo "$BOOK" | python3 -c 'import sys,json;print(json.load(sys.stdin)["booking"]["id"])')
DSTATE=$(J -H "Authorization: Bearer $DT" $B/api/driver/state)
chk offer "$DSTATE" '"offer":{'
chk accept "$(J -X POST -H "Authorization: Bearer $DT" -d "{\"bookingId\":\"$BID\"}" $B/api/driver/accept)" '"status":"accepted"'
MY=$(J -H "Authorization: Bearer $CT" $B/api/my-bookings)
PIN=$(echo "$MY" | python3 -c 'import sys,json;print(json.load(sys.stdin)["bookings"][0]["startPin"])')
chk pin_visible "$MY" 'startPin'
PHOTO='data:image/jpeg;base64,/9j/4AAQSkZJRg=='
chk reached "$(J -X POST -H "Authorization: Bearer $DT" -d "{\"bookingId\":\"$BID\"}" $B/api/driver/reached)" '"status":"reached"'
chk start_odo "$(J -X POST -H "Authorization: Bearer $DT" -d "{\"bookingId\":\"$BID\",\"odo\":10000,\"photo\":\"$PHOTO\"}" $B/api/driver/start-odo)" '"status":"odo_saved"'
chk wrong_pin "$(J -X POST -H "Authorization: Bearer $DT" -d "{\"bookingId\":\"$BID\",\"pin\":\"0000\"}" $B/api/driver/start)" 'error'
chk start "$(J -X POST -H "Authorization: Bearer $DT" -d "{\"bookingId\":\"$BID\",\"pin\":\"$PIN\"}" $B/api/driver/start)" '"status":"started"'
END=$(J -X POST -H "Authorization: Bearer $DT" -d "{\"bookingId\":\"$BID\",\"odo\":10100,\"photo\":\"$PHOTO\",\"waitingHrs\":0,\"toll\":0,\"parking\":0}" $B/api/driver/end)
chk end "$END" '"status":"completed"'
chk bill_fare "$END" '"distanceFare":1500'
echo "END=$END" | head -c 600; echo
chk rate "$(J -X POST -H "Authorization: Bearer $CT" -d "{\"bookingId\":\"$BID\",\"code\":\"$(echo "$BOOK" | python3 -c 'import sys,json;print(json.load(sys.stdin)["booking"]["code"])')\",\"stars\":5}" $B/api/rate)" '"ok":true'
# data persisted + backup behaviour
chk data_file "$(cat /tmp/yt-rust-test/data.json)" 'Test Driver'
echo "== $pass PASS / $fail FAIL =="
