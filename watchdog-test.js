// Node unit tests for Option/Bug Check AI watchdog pure logic.
// Run: node watchdog-test.js (also run by test.sh on every package check)
const assert = require('assert');
const w = require('./public/bug-ai.js');

// exported version is a finalNN tag (exact value bumps each round; the
// offline suite pins it to the round under test)
assert.ok(/^final\d+[a-z]?$/.test(w.VERSION), 'VERSION is a finalNN tag: ' + w.VERSION);

// sanitize: no personal data in logs (phone/UPI/email/number redacted;
// exact spacing around [phone] is not part of the contract)
assert.ok(/^call ?\[(phone|number)\] or \[email\]$/.test(w.sanitizeBugText('call 9876543210 or a@b.com')),
  'phone+email redacted: ' + w.sanitizeBugText('call 9876543210 or a@b.com'));
assert.ok(!/\d{7,}/.test(w.sanitizeBugText('call +91 98765 43210')), 'spaced +91 mobile redacted');
assert.ok(w.sanitizeBugText('pay name@okbank now').includes('[upi]'), 'UPI handle redacted');
assert.strictEqual(w.sanitizeBugText('x?token=abc123&y=1'), 'x?token=[hidden]&y=1');
assert.ok(w.sanitizeBugText('a'.repeat(300)).length <= 160);
assert.strictEqual(w.sanitizeBugText('  Book   Cab  '), 'Book Cab');
assert.strictEqual(w.sanitizeBugText('x?password=hunter2&otp=123456&pin=9999'),
  'x?password=[hidden]&otp=[hidden]&pin=[hidden]');
assert.strictEqual(w.sanitizeBugText(null), '');
assert.strictEqual(w.sanitizeBugText(undefined), '');

// classify: stale_code ONLY on explicit chunk/version evidence
// (final59 — generic runtime errors must never trigger cache-clear reload)
assert.strictEqual(w.classifyBug('Loading chunk c-app-3.js failed'), 'stale_code');
assert.strictEqual(w.classifyBug('c-app-3.js hash mismatch'), 'stale_code');
assert.strictEqual(w.classifyBug('renderBook is not a function'), 'runtime');
assert.strictEqual(w.classifyBug('x is not defined'), 'runtime');
assert.strictEqual(w.classifyBug('Failed to fetch'), 'network');
assert.strictEqual(w.classifyBug('Geolocation permission denied'), 'permission');
assert.strictEqual(w.classifyBug('something odd'), 'runtime');
assert.strictEqual(w.classifyBug('NetworkError when attempting to fetch'), 'network');
assert.strictEqual(w.classifyBug(''), 'runtime');
assert.strictEqual(w.classifyBug(null), 'runtime');

// tap verdict: response -> ok; silence -> retry once -> fallback
assert.strictEqual(w.tapVerdict({ mutations: 1, fetches: 0, alerts: 0 }), 'ok');
assert.strictEqual(w.tapVerdict({ mutations: 0, fetches: 1, alerts: 0 }), 'ok');
assert.strictEqual(w.tapVerdict({ mutations: 0, fetches: 0, alerts: 1 }), 'ok');
assert.strictEqual(w.tapVerdict({ mutations: 0, fetches: 0, alerts: 0, navigated: true }), 'ok');
assert.strictEqual(w.tapVerdict({ mutations: 0, fetches: 0, alerts: 0, disabled: true }), 'ok');
assert.strictEqual(w.tapVerdict({ mutations: 0, fetches: 0, alerts: 0, retried: false }), 'retry');
assert.strictEqual(w.tapVerdict({ mutations: 0, fetches: 0, alerts: 0, retried: true }), 'fallback');

// stale reload loop guard: same signature blocked for 10 min
assert.strictEqual(w.shouldReloadStale('sig', '', 0, 1000), true);
assert.strictEqual(w.shouldReloadStale('sig', 'sig', 1000, 2000), false);
assert.strictEqual(w.shouldReloadStale('sig', 'sig', 1000, 1000 + 11 * 60 * 1000), true);
assert.strictEqual(w.shouldReloadStale('other', 'sig', 1000, 2000), true);
assert.strictEqual(w.shouldReloadStale('', '', 0, 1000), false);

// option label: structural only (final59 — never free text, so no
// personal data can ride into bug logs via a label)
assert.strictEqual(w.optionLabel({ id: 'bookBtn', textContent: 'Book' }), '#bookBtn');
assert.strictEqual(w.optionLabel(null), 'unknown');
assert.strictEqual(
  w.optionLabel({ id: 'x', getAttribute: (k) => (k === 'data-bug-label' ? 'Book now' : null) }),
  'Book now');
assert.ok(!/9876543210/.test(w.optionLabel({ textContent: 'call 9876543210' })),
  'option label never carries free text/phone');

// no-repeat links: a tap that already leaves/downloads must never be
// fallback-navigated a second time (double APK download / re-open maps)
assert.strictEqual(w.noRepeatHref('/downloads/yt-cabs-customer.apk?v=53'), true);
assert.strictEqual(w.noRepeatHref('/downloads/yt-cabs-driver.apk'), true);
assert.strictEqual(w.noRepeatHref('/anything', true), true); // download attr
assert.strictEqual(w.noRepeatHref('/anything', false, '_blank'), true);
assert.strictEqual(w.noRepeatHref('tel:+919999999999'), true);
assert.strictEqual(w.noRepeatHref('https://wa.me/919999999999'), true);
assert.strictEqual(w.noRepeatHref('geo:10.95,78.07'), true);
assert.strictEqual(w.noRepeatHref('#book'), false);
assert.strictEqual(w.noRepeatHref(''), false);
assert.strictEqual(w.noRepeatHref(null), false);
assert.strictEqual(w.noRepeatHref('/privacy.html'), false);

console.log('WATCHDOG TESTS PASSED');
