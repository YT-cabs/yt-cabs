# final79 — data-loss guard (urgent, 29 Dec 2026 night)
Owner report: customer/driver data automatically deletes; data must not be lost again.
Root-cause weakness found: persist_db had no guard against writing a
poorer in-memory DB over richer disk data (stale instance in deploy
overlap / decode drop / list-shrinking bug), and only ONE .bak existed,
so two bad writes rotated the last good copy away. Live health at
check: final77, persistent:true, dataWritable:true, recovered:false.
Fix:
- heal_missing_records: before every persist, records present in
  data.json/.bak/.bak.1-.bak.5 but missing in memory are restored.
  Admin hard-deletes carry tombstones and stay deleted.
- 5 rotating backup generations (.bak.1-.bak.5) on every persist.
- Regression test: encode/decode/restart heal, no duplicates,
  tombstone respected. Blood tests 121/121.
Old data search (local): only yt-cabs-standalone/data.json (24 Dec,
237 bytes, 0 customers/0 drivers seed). No local backup/export with
real records; packages exclude data by design. History: final61
salvaged 2 customers, 1 driver, 14 bookings, 4 recharges (26 Dec);
Railway volume had no backups then. Recovery of anything lost since
depends on live /data rescue/corrupt/.bak files + Railway volume
backups + GitHub history — parent browser must check; not verified here.
