# YT Cabs final78
Bug-fix check of final77 live, owner asked 29 Dec 2026 night ("Bug fix check pannu").
Found + fixed:
1. Dark mode active tab text was light grey on yellow (later dark rule overrode .on at equal specificity) — now dark text on yellow, customer/driver/admin tabs.
2. Dark mode links were dark gold #8a6d00 on near-black — now yellow, readable.
3. contact/privacy/terms/refund pages linked theme.css?v=final75 (stale cache version, offline theme could miss) — now current version.
4. index.html zoom comment said fixed page/no zoom, contradicting owner zoom-allowed rule — comment corrected; viewport already allowed zoom.
Checked clean: full test.sh final77 (Blood 120/120), live health final77 persistent/dataWritable, SW cache final77, no personal name/phone/address/email public, no daily offer, waiting ₹70, fare pill once per customer screen, APK v5.0/code54 hashes pinned (v5.1 still 9am batch, not shipped).
Rules unchanged, /data untouched.
5. Bill logo cache-buster in app.js still v=final77 (test caught it) — now current version.
