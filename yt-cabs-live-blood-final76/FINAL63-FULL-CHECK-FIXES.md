# final63 — deep-check fixes (from final62)
High: corrupt extra_top sanitized (persist valid JSON); recovery only
when corrupt (valid poorer main authoritative, deletions never resurrect);
salvaged DB persisted at boot; salvage newest-wins terminal states;
failed recharge retry credits once; refunded payment never resurrects;
refund webhook proportional reversal (payout/wallet/recharge).
Medium: salvage sessions/settings/devices safely; recoveredEmpty clears;
legacy gatewayBase fare+waiting only; Help filter comma phone/spoken
email/Tamil per-km/password/OTP (backend+frontend); Admin lockout
per-IP; Sedan slabs/drop/empty locked 30/20/15/13/14/10; estimate
oracle stripped unauthenticated; XSS num/idAttr sweep; draft restore
+ submit text/coords validation + Drop/Round sync; SW offline
app.js/style.css chunk-concat fallback + Leaflet CDN runtime cache;
test.sh secret scan breadth (data/db/keystore/JWT/bearer/api-key).
Rules kept: no offer, first5 Rs100 no commission, waiting Rs70,
commission Admin% fare+waiting excl toll/parking/empty, gateway 2.5%
fare+waiting, Rs1000@5% driver Rs925. Cache yt-cabs-final63,
health final63, app 4.9/53 APKs unchanged (9am batch).
