# Final27 in-app direct APK update
Owner: update must go direct to APK, not chat file.
- Web (works in already-installed old APKs, they load live page): ?app=/UA version vs GET /api/app-version; if newer, banner inside app "புது update vX வந்திருக்கு [Update செய்]"; tap downloads /downloads/yt-cabs-<mode>.apk -> Android install prompt. Browser/PWA no banner.
- Native v2.7/code31 (driver+customer, same signing cert 9831554c…cff60c): thread checks /api/app-version, versionCode compare, native banner, DownloadManager download, on complete ACTION_VIEW install prompt; REQUEST_INSTALL_PACKAGES + unknown-sources settings prompt if needed.
- app-version authoritative 2.7/code31; downloads/ APKs replaced with v2.7; cache final27.
- Preserve: final26 online fix, zoom lock, vertical minimal categories, all fare/commission rules.
