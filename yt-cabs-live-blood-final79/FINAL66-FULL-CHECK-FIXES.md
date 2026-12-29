# final66 — deep-check fixes (from final65) + live map fix
High: non-UTF8 corrupt main byte-level lossy salvage (records/
tombstones merge over .bak, rescue byte-preserved); Help frontend
filter unicode-normalized (phone/email/split/offer/radius-metres/
owner/address/pincode/wrong-fare/Tanglish variants blocked, legit
first5 Rs100/waiting Rs70/Drop allowed); logout/401 closes ALL
modals; multi-tab account switch storage listener (old tab never
re-saves under new account).
Map: Leaflet 1.9.4 vendored same-origin public/vendor/leaflet/
loaded FIRST, CDN after; Leaflet load/init fail or 8s timeout ->
googleEmbed fallback (pickup->drop embed, no key), map never
blank; satellite + labels overlay, zoom/pinch enabled, layer
order satellite<labels<route<markers; tile-fallback race fixed.
Medium backend: same-place 100m + claimed-km ceiling; Reached
proximity 500m, pre-start waiting only verified arrival; entered
waiting capped observed stationary+15m; toll >Rs300 always Admin
review unless customer confirms, dummy photo not proof; receipt
3MB image routes, oversize stripped not 413; Help backend leaks
(per-one-km/office split/thousand metres/spoken phone filler/
100 off); future booking >60min held, dispatch at T-60; datetime
fractional/date+time/AM-PM parse; held-refund cap removed.
Medium frontend: SW recovery marker preserved, 1 reload/version/
hour; category dedupe authoritative, disabled Mini/SUV never
resurrect priced; estimate null = Price not available never Rs0;
back-nav no trap; contrast stars/sup-status raised.
Package: secret filename/assignment scan broadened (prod-data/
secrets2/env.production, passphrase/pwd/numeric/UTF-16, no test
bypass); packaging gate verifies shipped binary + completeness
recheck; Dockerfile final66, USER root kept (/data tradeoff).
Rules kept: no offer, first5 Rs100 no commission incl waiting,
waiting Rs70 first-hour-free only Round>50, slabs 30/20/15/13,
Drop Rs14 >50, commission Admin% fare+waiting excl toll/parking/
empty, gateway 2.5% fare+waiting, Rs1000@5% driver Rs925.
Cache yt-cabs-final66, health final66, app 4.9/53 APKs unchanged
(9am batch). fsync not done (no Blood API).
