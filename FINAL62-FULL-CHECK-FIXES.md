# final62 — deep-check fixes (from final61)

High:
1. Dockerfile healthcheck version-agnostic (ok + persistent:true);
   stale salvaged persistError cleared at boot when data dir writable,
   so health persistent reflects current writability.
2. Secret files admin-password/session-secret REMOVED from package;
   .gitignore/.dockerignore cover them (+ *.pem/*.key); test.sh secret
   scan fails on secret-NAMED files anywhere. Treat final61 copies as
   compromised if ever used live; rotate via env if needed.

Medium:
3. Salvage merge newest-wins (main over .bak per record: wallet,
   booking status/total); only non-regression flags OR-merged
   (refunded/wallet-refunded/online wallet-refund flag, rating,
   code attempts); payment/recharge status rank never regresses.
4. Valid-but-empty/poorer main vs richer .bak goes through recovery
   merge; persist rotation never rotates poorer main over richer .bak.
5. Rescue copies byte-verified with cmp (unique stamp, paths must not
   pre-exist); cp failure falls back to mv preserving original;
   unverifiable rescue = fail closed, originals not overwritten.
6. Zero-salvage recovery flagged recoveredEmpty:true in health +
   Admin alert, never silently healthy; cleared when records exist.
7. Gateway 2.5% on fare+waiting only (total minus toll/parking/
   empty), stored as gatewayBase at order creation; Rs.1000 fare +
   Rs.500 toll at 5% -> gateway Rs.25, driver Rs.1425. Exact rule
   Rs.1000 at 5% -> driver Rs.925 unchanged.
10. Mini/SUV always present (sanitizeCategories merges fixed three);
    unpriced = "Price not available" disabled; priced Mini/SUV shows
    first-5km price pre-estimate.
11. Sedan first5 locked Rs.100, waiting locked Rs.70/hour: backend
    rate card/decode/Admin settings reject other values, Admin inputs
    disabled, public settings forced 100/70. Mini/SUV own rates remain
    Admin-entered.
12. Logout/401 clears Help panel/messages/draft/pending voice, welcome
    card and help cache for every role, redraws panel closed.
13. SW precache capped parallelism (6) + one retry per file, staging/
    atomic promote kept; single app.js/style.css duplicates dropped
    from precache (chunks only, manifest entries kept for fallback).

Low: recovered:true when booting from .bak; stale version labels
bumped to final62; lint warning baseline lowered 22 -> 8.

Cache yt-cabs-final62, health version final62, app 4.9/code53,
APKs unchanged (9am batch: debug signing, bridge, stale URL).
