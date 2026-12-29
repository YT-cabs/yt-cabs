# Final28 app single view + Admin APK separate
Owner: APK-la customer/driver/admin ellame varudhu.
- Customer APK: book view only. Driver APK: driver only. Admin APK (NEW, in.ytcabs.admin): admin only.
- App marker (?app= or YTCabsApp UA): other bottom tabs hidden instantly (index inline, no flash) + view locked in render/tab-click. Old v2.7 APKs load live page, so fix applies to them too + update banner to v2.8.
- Website (no app marker, incl. bare ?mode=): Book/Driver/Admin all tabs, unchanged.
- Admin APK download card only on website Admin view (login + logged-in), never in customer/driver app. Driver APK card hidden inside apps.
- APK v2.8/code32 driver+customer+admin, same signing cert, in-app update kept. /api/app-version 2.8/32 + admin entry. Cache final28.
- Preserve: online fix, zoom lock, vertical minimal categories, fare/commission/offer rules.
