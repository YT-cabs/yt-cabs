// final5 offline tests: extract offlineHelpReply from app.js and run it with
// stubs; check SW precache files exist; check no internal-rule leaks.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = __dirname, pub = path.join(root, 'public');
const app = fs.readFileSync(path.join(pub, 'app.js'), 'utf8');
const block = app.split('// OFFLINE-HELP-START')[1].split('\n').slice(1).join('\n').split('// OFFLINE-HELP-END')[0];
assert(block && block.includes('function offlineHelpReply'), 'offline block present');

let langCode = 'ta';
const settings = { first5Fare: 100, waitingPerHour: 100, dropMinKm: 50, whatsappPhone: '', sosPhone: '', offerPct: null, offerDate: '' };
const istToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const helpCacheFind = () => '';
const supportChatLang = () => langCode;
eval(block); // defines offlineHelpReply

const leak = /commission|per km|₹\s*(30|20|15|13|14)\s*\/|50\s*km.*(radius|within)|wallet/i;
for (const q of ['கட்டணம் எவ்வளவு?', 'fare evlo', 'offer irukka', 'book pannanum', 'cab irukka',
                 'cancel pannanum', 'driver join', 'contact number', 'airport fare', 'xyz unknown']) {
  const a = offlineHelpReply(q);
  assert(a.includes('இணையம் இல்லை'), 'ta offline head: ' + q);
  assert(!leak.test(a), 'no internal leak: ' + q + ' -> ' + a);
}
assert(offlineHelpReply('கட்டணம்').includes('₹100'), 'first5 fare');
assert(offlineHelpReply('book').includes('முன்பதிவு ஆகாது'), 'draft is not booking');
assert(offlineHelpReply('cab irukka').includes('முடியாது'), 'availability needs internet');
assert(offlineHelpReply('offer').includes('சலுகை எதுவும் இல்லை'), 'offer removed answer');
assert(!offlineHelpReply('offer').includes('%'), 'no percentage shown');
langCode = 'en';
assert(offlineHelpReply('fare?').includes('₹100'), 'en fare');
assert(offlineHelpReply('unknown thing').includes('112'), 'en fallback emergency 112');
assert(!/\d{10}/.test(offlineHelpReply('contact number')), 'no public phone in offline contact reply');
assert(offlineHelpReply('contact number').includes('Help'), 'offline contact directs to Help');

// SW precache: every shell entry exists on disk
const sw = fs.readFileSync(path.join(pub, 'sw.js'), 'utf8');
assert(sw.includes("startsWith('/api/')"), 'api never cached');
const shell = JSON.parse(sw.match(/const SHELL = (\[.*?\]);/s)[1]);
for (const u of shell) {
  const p = u.split('?')[0];
  const file = p === '/' ? 'index.html' : p.slice(1);
  assert(fs.existsSync(path.join(pub, file)), 'precache exists: ' + u);
}
assert(shell.some(u => u.includes('c-app-11.js')), 'all 12 app chunks precached');
const man = JSON.parse(fs.readFileSync(path.join(pub, 'manifest.json'), 'utf8'));
assert(man.icons.length >= 2 && man.display === 'standalone', 'manifest installable');
const idx = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
assert(idx.includes("serviceWorker.register('/sw.js')"), 'sw registered');
assert(idx.includes('offlineBar') && !idx.includes('sideBtn'), 'offline bar, no sidebar');
assert(app.includes('yt_booking_draft') && app.includes('NOT a booking'), 'draft queue wording');
assert(!/offline.*\bAI\b.*(answer|reply).*(without|no) internet/i.test(app.replace(/needs internet/g, '')), 'no fake offline AI claim');
assert(app.includes('estKm * 2') && app.includes('estKm: tripKm()'), 'round trip estimate/book on up+down km');
console.log('OFFLINE TESTS PASSED');
