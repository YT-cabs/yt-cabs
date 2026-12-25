# final11 — passphrase encryption + satellite label fix
Built 26 Dec 2026 from final10 (live satellite version). NOT deployed by
this build. No live data/keys touched. Cache final11 / yt-cabs-final11.

## Why
Ponnuvel cannot create a 64-hex DATA_ENCRYPTION_KEY value himself in
Railway. final11 accepts a passphrase he chooses himself.

## DATA_ENCRYPTION_KEY now accepts either
1. 64-hex key — original final6 derivation byte-for-byte unchanged
   (scrypt salt "ytcabs-data-encryption-v1", HMAC labels
   ytcabs/data-enc/v1 + ytcabs/data-mac/v1). Existing encrypted data
   still opens. Vector-tested against independent Python computation.
2. User-chosen passphrase of at least 20 characters (Unicode
   codepoints, not bytes) — domain-separated derivation:
   scrypt(passphrase, "ytcabs-data-encryption-passphrase-v1") ->
   HMAC labels ytcabs/data-enc/passphrase/v1 +
   ytcabs/data-mac/passphrase/v1. Same HMAC-SHA256-CTR +
   encrypt-then-MAC envelope, fresh nonce per write.
3. Shorter than 20 characters (and not 64-hex): REJECTED safely.
   Server refuses to serve BEFORE reading/writing data; data file
   untouched. Fix the Railway variable and restart. encrypt-file /
   decrypt-file CLI likewise reject and write nothing.
4. Absent variable: current plaintext behaviour unchanged.
Outer whitespace trimmed (paste safety); inner spaces kept. The value
is never logged/printed. Wrong passphrase on encrypted data: tag
verification fails, server refuses to serve, file untouched (same as
wrong hex key). Plaintext file + passphrase at startup migrates to
encrypted with one-time data.json.pre-encryption.bak plaintext rollback
copy (delete after phone verification), same as final6.

## Exact Railway steps for Ponnuvel (after final11 deploy)
1. Railway -> noble-inspiration -> yt-cabs -> production -> Variables
   -> + New.
2. Variable Name: DATA_ENCRYPTION_KEY
3. Variable Value: his OWN strong passphrase, at least 20 characters
   (a long sentence only he knows, with numbers/symbols). He types it
   himself in Railway. NEVER send it in chat, never tell Muse.
4. Before tapping Add: save the exact passphrase in iPhone Passwords
   app (or a notebook kept safe at home). Every character matters.
5. Tap Add. Railway redeploys/restarts automatically.
6. Verify: https://yt-cabs.islive.here/api/health must show
   "dataEncryptionConfigured":true and "dataEncryptedAtRest":true.
   Then phone-test customer/driver/Admin login + booking.
7. WARNING: losing/forgetting the passphrase makes the data
   UNRECOVERABLE. There is no reset. Do not change the value later
   unless decrypting first; a changed value = wrong passphrase =
   server refuses to serve (data still safe on disk, restore the
   correct value to recover).
8. After phone verification, delete data.json.pre-encryption.bak on
   the Railway volume (it is the last plaintext copy).

## Satellite map label fix (Map AI report)
Root cause: NOT Esri. CARTO keyless basemap tiles
(basemaps.cartocdn.com voyager_only_labels + voyager fallback) now
return HTTP 200 placeholder images stamped "API KEY REQUIRED"
(carto.com/basemaps/apikey) — that was the watermark and the missing
labels. Esri World Imagery satellite tiles themselves are clean
(verified z14/z16/z18 tiles over Karur, no watermark).
Fix in public/app.js (~line 478): CARTO removed entirely.
- Satellite: Esri World Imagery (unchanged).
- Labels: Esri Reference/World_Transportation +
  Reference/World_Boundaries_and_Places (keyless, shadowPane below
  route/markers).
- Road fallback: Esri World_Street_Map (was CARTO voyager), then
  Google embed last resort (unchanged).
Verified 26 Dec 2026, Karur tile z16/30749/46953, all HTTP 200:
World_Imagery 16545B jpeg, World_Transportation 872B png,
World_Boundaries_and_Places 1904B png, World_Street_Map 8023B jpeg.
Composited label tiles show place names, no watermark. Zero cartocdn
references remain in app.js/chunks. EOX Sentinel-2 cloudless was
checked as an alternative satellite source (free, HTTP 200) but is
~10 m/px and far blurrier than Esri, so Esri satellite stays.

## Tests
- Blood: check ok, 44/44 tests pass (41 final9 + 3 new: key modes
  hex/passphrase/short incl. Tamil codepoint count; hex derivation
  unchanged vector; passphrase derivation vector + roundtrip + wrong
  passphrase fails).
- E2E (local, temp data): plaintext register; short passphrase
  refused + file hash unchanged; passphrase migration plaintext ->
  encrypted (health flags true, phone not in file, pre-encryption.bak
  created, value not in logs); restart same passphrase login ok;
  wrong passphrase refused + file unchanged; absent key on encrypted
  data refused; hex encrypt-file/decrypt-file roundtrip; passphrase
  CLI decrypt; short CLI rejected, nothing written.
- Offline tests passed. Local health/demo ok.
