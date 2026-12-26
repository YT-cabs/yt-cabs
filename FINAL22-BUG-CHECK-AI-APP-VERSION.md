# Final22 — Option/Bug Check AI + app-version authoritative
- Ponnuvel: display-ல option தொடும்போது work ஆகலனா ஏன் work ஆகலனு
  check பண்ணி bug அப்பவே clear பண்ணணும்.
- Client watchdog public/bug-ai.js (loaded before app chunks, precached):
  global error/unhandledrejection capture; tap-no-response detection
  (1.4s, no DOM mutation/network/alert/navigation); auto-retry tap once;
  fallback handler (link navigate / form submit / view switch); stale-code
  suspicion -> cache clear + service-worker update + one loop-guarded
  reload, then re-tap same option; clear Tamil/English toast (not silent).
- Logs POST /api/bug-report -> Admin Security tab Bug AI panel: option,
  error, auto-fix, result, view, version, IST time. No personal data:
  emails/long digit runs stripped client AND server; stored bug_ai events
  capped at 200; WAF rate-limited like ping.
- Tests: watchdog-test.js (node, pure logic) + final22 bug check ai
  report sanitize admin panel (Blood).
- App version authoritative from code: /api/app-version always
  2.5/code29 customer+driver (app_version_name/code), stored 2.4/code28
  in settings/top-level stripped on decode+encode, migration-safe.
  Test: final22 app version authoritative over stored 2.4 data.
- Cache final22, chunks regenerated (5 style + 15 app), SW yt-cabs-final22.
