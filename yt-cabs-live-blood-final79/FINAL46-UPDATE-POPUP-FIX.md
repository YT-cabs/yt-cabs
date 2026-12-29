# Final46 APK update popup repeating — fix (from final45, NOT deployed)
Root cause: MainActivity hardcoded homeUrl app=4.0&v=final40 and UA
YTCabsApp/4.0 since final40, never bumped. Web banner compared server
versionName against that stale 4.0, so after every successful update it
still thought app was old and popup/banner repeated. Native banner used
BuildConfig correctly, causing duplicate/false prompt.
Fix:
- APK homeUrl/UA now use BuildConfig.VERSION_NAME/CODE (4.6/50) + code param.
- Bridge getAppVersionCode/Name exposed; web banner trusts bridge/code only.
- Old APKs with no trustworthy code: web banner stays silent (native
  BuildConfig check still prompts genuinely), so false repeat stops on deploy.
- Banner removed on recheck when current (web + native).
- Download URL cache-busted ?v=code; native download filename timestamped,
  so a cached old APK file is not reinstalled.
- Server app-version 4.6/code50, cache final46, APKs v4.6/code50 same signing.
No fare/commission/offer/waiting/data/privacy change.

## Modern redesign (owner: whole interface/menu old)
Red Taxi-style clean patterns (own yellow/black, no copied assets): flat
white surfaces instead of heavy glass/gradients, white floating bottom nav
with yellow active pill, black profile header in menu drawer, grouped
icon-tile menu rows (customer+driver), clean category cards, one yellow
primary CTA, flat admin tabs/stat tiles, dark-mode pair. No option removed;
fare/commission/offer/waiting/data/privacy/flow unchanged.
Also fixed chunk-loader version regex (stale final43iface4 V in index).
