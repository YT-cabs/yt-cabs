# final65 — deep-check fixes (from final64)
High: corrupt main + valid .bak now rescue-copies corrupt bytes
(byte-verified, refuse if unverifiable), salvages newer records/
tombstones from corrupt main merged over .bak, persists merged;
waiting capped by real elapsed (+15m grace), pre-start+GPS observed
summed, sub-minute trip cannot invent 24h; SW version-skew: new
index never written into old cache, mismatched ?v= bypasses old
cache, hash-mismatch clears stale cache + reload once, precache
failure leaves old cache untouched.
Medium: toll/parking driver booleans no longer proof — receipt photo
or customer toll-confirm route, else accept-and-flag Admin review
above Rs300, trip end never blocked; Help filter both sides (rate/
split/metres/Tamil radius/spoken phone/gateway, radius regex bug,
five-per-hundred, 95:5, Rs-off/coupon, proprietor/office forms);
backend same-place + past-datetime booking blocked; refund processed
before capture held and applied on capture (partial remainder kept);
voice callbacks cancelled on logout; category merge never resurrects
disabled Mini/SUV; booking draft account-bound; test.sh secret scan
(symbol/token/secret/placeholder/archive evasions) + packaging gate
(no .git, SHA256SUMS always fatal, modes, APK manifest/version).
Rules kept: no offer, first5 Rs100 no commission incl waiting,
waiting Rs70, slabs 30/20/15/13, Drop Rs14 >50, commission Admin%
fare+waiting excl toll/parking/empty, gateway 2.5% fare+waiting,
Rs1000@5% driver Rs925. Cache yt-cabs-final65, health final65,
app 4.9/53 APKs unchanged (9am batch).
