# Final48 daily offer removed (owner 26 Dec 2026, NOT deployed)
From final47 (Uber-style frontend + APK popup fix retained).
- Daily percentage offer removed completely: offer_pct() always 0.
- New bookings/estimates: discount 0, fare full. Commission unchanged
  (Admin box % on fare+waiting above 5 km, first 5 km none).
- No offer display anywhere: booking estimate, fare-info, daily-ad
  banner (hidden, no fetch/cache), bill/history/admin rows, Admin
  today-offer banner, Help AI prompt/reply, daily-ad prompt/fallback,
  offline help (answers: no offer, full fare), terms page.
- AI replies mentioning offer/discount/% are rejected to fallback.
- Historical bookings keep stored totals (quote_category unchanged for
  stored records; only new offer is 0), so old bills/wallet untouched.
- Instagram poster cron, WhatsApp broadcast cron and ad-video cron
  instructions updated: never mention offer/discount/percentage.
- Version 4.8/code52, cache final48, APKs v4.8/code52 same debug
  signing, homeUrl v=final48 + BuildConfig version.
Tests: ./test.sh ALL BLOOD CHECKS PASSED, node --check OK,
offline tests passed, chunks regenerated 7 style + 18 app.
