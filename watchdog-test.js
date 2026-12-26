// Node unit tests for Option/Bug Check AI watchdog pure logic.
// Run: node watchdog-test.js
const assert = require('assert');
const w = require('./public/bug-ai.js');

// sanitize: no personal data in logs
assert.strictEqual(w.sanitizeBugText('call 9876543210 or a@b.com'), 'call [number] or [email]');
assert.strictEqual(w.sanitizeBugText('x?token=abc123&y=1'), 'x?token=[hidden]&y=1');
assert.ok(w.sanitizeBugText('a'.repeat(300)).length <= 160);
assert.strictEqual(w.sanitizeBugText('  Book   Cab  '), 'Book Cab');

// classify
assert.strictEqual(w.classifyBug('Loading chunk c-app-3.js failed'), 'stale_code');
assert.strictEqual(w.classifyBug('renderBook is not a function'), 'stale_code');
assert.strictEqual(w.classifyBug('Failed to fetch'), 'network');
assert.strictEqual(w.classifyBug('Geolocation permission denied'), 'permission');
assert.strictEqual(w.classifyBug('something odd'), 'runtime');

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

// option label prefers id, sanitized
assert.strictEqual(w.optionLabel({ id: 'bookBtn', textContent: 'Book' }), 'bookBtn');
assert.strictEqual(w.optionLabel(null), 'unknown');

console.log('WATCHDOG TESTS PASSED');
