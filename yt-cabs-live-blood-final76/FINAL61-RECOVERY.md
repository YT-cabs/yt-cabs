# final61 — data recovery boot
Live final59/final60: /data/data.json + .bak both corrupt/unopenable
even as root, no Railway backups, site 502.
final61: on corrupt boot NEVER overwrite originals; byte-copy both to
data.json.rescue-<rand> / .bak.rescue-<rand> (cp -n), log sizes/
envelope/valid flags + ls -l only, move corrupt files to
.corrupt-<rand> names, salvage complete records from both copies
merged by id/phone (lenient decode, truncated tail dropped), serve
salvaged DB (fresh if zero) with health recovered:true.
Strict envelope detection: savedPlaces marker inside plaintext DB
no longer poisons boot. Cache yt-cabs-final61, app 4.9/53 unchanged.
