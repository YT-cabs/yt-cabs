இருப்பு', 'Balance')} <b>${money(d.walletBalance ?? 0)}</b>${(d.walletBalance ?? 0) <= 0 ? ` <span class="pill off">${L('பயணம் வராது', 'no orders')}</span>` : ''}</span>
      </button>`).join('')}</div><p class="muted">${L('ஓட்டுநர் அட்டையைத் தட்டினால் அவர் பதிவுகள் மட்டும் தெரியும்.', 'Tap a driver card to see only that driver\u2019s entries.')}</p>`
      : `<p class="muted">${L('ஓட்டுநர் யாரும் இல்லை.', 'No drivers yet.')}</p>`}</div>` +
    `<div class="card"><h3>🧾 ${L('தரகு வரலாறு', 'Commission History')}</h3>${allHistF.length ? allHistF.slice(0, 200).map(commEntryHtml).join('') : `<p class="muted">${L('தரகு பதிவு எதுவும் இல்லை. பயணம் முடிந்ததும் தரகு, நிரப்பல், திரும்ப வந்தது எல்லாம் இங்கே தெரியும்.', 'No commission entries yet. Commission deductions, refunds and recharges will appear here after trips complete.')}</p>`}</div>` +
    `<div class="card"><h3>${L('ஓட்டுநர் பணப்பை இருப்பு', 'Driver wallet balances')}</h3>${s.drivers.map(d => `<p><b>${esc(d.name)}</b> · 👛 ${money(d.walletBalance ?? 0)} ${d.blocked ? `<span class="pill off">${L('பயணம் வராது', 'no orders')}</span>` : ''}</p>
      <div class="row"><input class="adjAmt" data-id="${idAttr(d.id)}" type="number" placeholder="+500 / -100"><input class="adjNote" data-id="${idAttr(d.id)}" placeholder="${L('குறிப்பு', 'note')}"><button class="ghost adjBtn" data-id="${idAttr(d.id)}">${L('சரிசெய்', 'Adjust')}</button></div>
      ${walletHistoryHtml(allHist.filter(h => String(h.driverId) === String(d.id) && onHistDay(adminHistDate, h.at)).slice(0, 50).map(h => ({ ...h, note: h.note || (h.type === 'commission' ? 'Trip commission' : h.type === 'commission_refund' ? (h.commissionVia === 'online-split' ? 'Commission refund (online split)' : 'Commission refund (booking deleted)') : h.type === 'adjust' ? 'Admin manual adjust' : 'Wallet recharge approved') }))) || (adminHistDate ? `<p class="muted">${L('அந்தத் தேதியில் பதிவு இல்லை', 'No entries on that date')}</p>` : '')}`).join('') || '—'}</div>` +
    ''; }

  if (adminTab === 'devices') { const dv = s.devices || { total: 0, driver: 0, customer: 0, web: 0, known: 0, unknown: 0, todayActive: 0, todayDriver: 0, todayCustomer: 0, todayWeb: 0, totalOpens: 0, versions: [], last7: [], devices: [] };
    const bar = (label, n, max) => `<div class="dev-bar-row"><span>${label}</span><div class="dev-bar"><i style="width:${num(max) ? Math.max(3, Math.min(100, Math.round(num(n) * 100 / num(max)))) : 0}%"></i></div><b>${num(n)}</b></div>`;
    const flavorLabel = f => ({ driver: '🧑‍✈️ ' + L('ஓட்டுநர் செயலி', 'Driver app'), customer: '👤 ' + L('வாடிக்கையாளர் செயலி', 'Customer app'), web: '🌐 ' + L('இணையதளம்', 'Website') }[f] || ('❔ ' + esc(f ?? ''))); // final59 whitelist + escaped fallback
    const roleLabel = r => ({ driver: L('ஓட்டுநர்', 'Driver'), customer: L('வாடிக்கையாளர்', 'Customer'), admin: L('நிர்வாகி', 'Admin') }[r] || ''); // whitelist, unknown = blank
    const maxFlavor = Math.max(num(dv.driver), num(dv.customer), num(dv.web), 1);
    const maxVer = Math.max(...dv.versions.map(v => num(v.count)), 1);
    const max7 = Math.max(...dv.last7.map(x => num(x.active)), 1);
    box.innerHTML = `<div class="card"><h3>📱 ${L('சாதனப் பயன்பாடு', 'Device usage')}</h3>
    <div class="stat-grid">
      <div class="stat"><b>${num(dv.total)}</b><span>${L('மொத்த சாதனங்கள்', 'Total devices')}</span></div>
      <div class="stat"><b>${num(dv.todayActive)}</b><span>${L('இன்று பயன்படுத்தியவை', 'Active today')}</span></div>
      <div class="stat"><b>${num(dv.totalOpens)}</b><span>${L('மொத்த திறப்புகள்', 'Total opens')}</span></div>
      <div class="stat"><b>${num(dv.driver)}</b><span>🧑‍✈️ ${L('ஓட்டுநர் செயலி', 'Driver app')}</span></div>
      <div class="stat"><b>${num(dv.customer)}</b><span>👤 ${L('வாடிக்கையாளர் செயலி', 'Customer app')}</span></div>
      <div class="stat"><b>${num(dv.web)}</b><span>🌐 ${L('இணையதளம்', 'Website')}</span></div></div>
    <p class="muted">${L('இன்று', 'Today')}: 🧑‍✈️ ${num(dv.todayDriver)} · 👤 ${num(dv.todayCustomer)} · 🌐 ${num(dv.todayWeb)} · ${L('யார் எனத் தெரிந்தவை', 'Known users')} ${num(dv.known)} · ${L('தெரியாத விருந்தினர்', 'Unknown guests')} ${num(dv.unknown)}</p>
    ${bar(flavorLabel('driver'), dv.driver, maxFlavor)}${bar(flavorLabel('customer'), dv.customer, maxFlavor)}${bar(flavorLabel('web'), dv.web, maxFlavor)}
    <h4>${L('பதிப்பு வாரியாக', 'By version')}</h4>
    ${dv.versions.map(v => bar(`${flavorLabel(v.flavor)} v${esc(v.versionName || '?')}`, v.count, maxVer)).join('') || '<p class="muted">—</p>'}
    <h4>${L('கடைசி 7 நாட்கள் — தினசரி பயன்படுத்திய சாதனங்கள்', 'Last 7 days — devices active per day')}</h4>
    ${dv.last7.map(x => bar(esc(x.day), x.active, max7)).join('')}
    <p class="muted">${L('புதிய செயலிப் பதிப்பை நிறுவியவர்கள் மட்டும் இங்கே வருவார்கள்; பழைய பதிப்பில் இந்த எண்ணிக்கை இல்லை.', 'Only devices on the new app version are counted here; older versions do not report.')}</p></div>
    <div class="card"><h3>${L('யார் பயன்படுத்துகிறார்கள்', 'Who is using')}</h3>
    ${dv.devices.map(d => `<div class="list-row driver-row"><span class="avatar" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:20px;background:var(--yellow-soft);border-color:var(--yellow)">${d.flavor === 'driver' ? '🧑‍✈️' : d.flavor === 'customer' ? '👤' : d.flavor === 'web' ? '🌐' : '❔'}</span>
      <div class="grow"><b>${d.userName ? esc(d.userName) : L('தெரியாத விருந்தினர்', 'Unknown guest')}</b>${d.userRole ? ` <span class="pill">${roleLabel(d.userRole)}</span>` : ''}<br>
      <span class="muted">${d.userPhone ? esc(d.userPhone) + ' · ' : ''}${flavorLabel(d.flavor)}${d.versionName ? ' v' + esc(d.versionName) : ''}${d.model ? ' · ' + esc(d.model) : ''}</span><br>
      <span class="muted">📥 ${L('முதலில் நிறுவிய / வந்தது', 'First seen')}: <b>${fmtDate(d.firstSeen)}</b> IST · 👁 ${L('கடைசியாகப் பயன்படுத்தியது', 'Last used')}: <b>${fmtDate(d.lastSeen)}</b> IST · ${L('திறந்தது', 'Opens')}: <b>${num(d.opens)}</b></span></div>
      ${d.userPhone ? `<a href="${telHref(d.userPhone)}"><button class="ghost">📞</button></a>` : ''}</div>`).join('') || `<p class="muted">${L('இன்னும் சாதனம் எதுவும் வரவில்லை. புதிய செயலி திறந்ததும் இங்கே காட்டும்.', 'No devices yet. They appear here when the new app is opened.')}</p>`}</div>`; }

  if (adminTab === 'security') { const sc = s.security || { todayEvents: 0, highToday: 0, activeBlocks: 0, byType: [], events: [], blocks: [] };
    const typeLabel = ty => ({ tamper_signature: L('மாற்றப்பட்ட செயலி', 'Tampered APK'), rooted_debug: L('ரூட் செய்யப்பட்ட சாதனம்', 'Rooted/debug device'),
      fake_gps: L('போலி இருப்பிடம்', 'Fake GPS'), duplicate_device: L('ஒரே சாதனம் பலர் / பல சாதனம்', 'Duplicate device'),
      brute_login: L('கடவுச்சொல் ஊக முயற்சி', 'Brute-force login'), auto_block: L('தானியங்கித் தடை', 'Auto block'),
      admin_unblock: L('நிர்வாகி தடை நீக்கம்', 'Admin unblock'), bill_check_corrected: L('Bill Check AI திருத்தம்', 'Bill Check AI correction'), bill_check_issue: L('Bill Check AI குறிப்பு', 'Bill Check AI note'), bug_ai: L('Bug Check AI', 'Bug Check AI') }[ty] || esc(ty ?? '')); // final59 escaped fallback
    const sevPill = sv => sv === 'high' ? `<span class="pill off">🔴 ${L('அபாயம்', 'High')}</span>`
      : sv === 'medium' ? `<span class="pill">🟠 ${L('கவனம்', 'Medium')}</span>` : `<span class="pill on">🟢 ${L('சாதாரணம்', 'Low')}</span>`;
    box.innerHTML = `<div class="card"><h3>🛡️ ${L('AI பாதுகாப்புக் காவல்', 'AI Security Guard')}</h3>
    <p class="muted">${L('மாற்றப்பட்ட செயலி, ரூட் சாதனம், போலி இருப்பிடம், ஒரே சாதனம் பலர், கடவுச்சொல் ஊக முயற்சி — எல்லாம் தானாகக் கண்டறிந்து, அபாயமானதைத் தானாகத் தடுக்கும்.',
      'Automatically detects tampered APK, root/debug, fake GPS, duplicate devices and brute-force login — and auto-blocks the dangerous ones.')}</p>
    <div class="stat-grid">
      <div class="stat"><b>${num(sc.todayEvents)}</b><span>${L('இன்றைய நிகழ்வுகள்', 'Events today')}</span></div>
      <div class="stat"><b>${num(sc.highToday)}</b><span>🔴 ${L('அபாய நிகழ்வுகள்', 'High risk today')}</span></div>
      <div class="stat"><b>${num(sc.activeBlocks)}</b><span>⛔ ${L('தடுக்கப்பட்டவை', 'Active blocks')}</span></div></div>
    ${sc.byType.map(x => `<p>${esc(typeLabel(x.type))}: <b>${num(x.count)}</b></p>`).join('') || `<p class="muted">✅ ${L('இதுவரை சந்தேக நிகழ்வு எதுவும் இல்லை.', 'No suspicious events yet.')}</p>`}</div>
    ${(() => { const bc = s.billCheck || { checked: 0, pass: 0, fail: 0, corrected: 0, issues: [] };
      const issueLabel = c => ({ fare_math: L('கட்டணக் கணக்கு', 'Fare math'), offer_not_customer_only: L('தரகு', 'Commission'), commission_mismatch: L('தரகு மாற்றம்', 'Commission mismatch'), missing_start_time: L('தொடங்கிய நேரம் இல்லை', 'Missing start time'), missing_end_time: L('முடிந்த நேரம் இல்லை', 'Missing end time'), end_before_start: L('நேரம் தலைகீழ்', 'End before start'), missing_vehicle_number: L('வாகன எண் இல்லை', 'Missing vehicle number'), customer_privacy: L('வாடிக்கையாளர் தனியுரிமை', 'Customer privacy'), template_mismatch: L('Bill வடிவம்', 'Bill template') }[c] || esc(c ?? '')); // final59 escaped fallback
      return `<div class="card"><h3>🧾 ${L('Bill Check AI — பில் சரிபார்ப்பு', 'Bill Check AI')}</h3>
      <p class="muted">${L('ஒவ்வொரு bill-ம் download-க்கு முன்னாடி நம்ம server-லயே சரிபார்க்கும்: கட்டணக் கணக்கு, முழு தரகு %, start/end நேரம், வாகன எண், ஒரே மொழி, logo + சின்ன car, address/phone/email/பெயர் இல்லை, footer சரியாக. தப்பு இருந்தா தானா திருத்தி இங்கே பதிவு பண்ணும்.', 'Every bill is verified on our own server before download: fare math, full commission %, start/end time, vehicle number, single language, logo + small car, no address/phone/email/name, exact footer. Mismatches auto-correct and are logged here.')}</p>
      <div class="stat-grid">
        <div class="stat"><b>${num(bc.checked)}</b><span>${L('சரிபார்த்த bill', 'Bills checked')}</span></div>
        <div class="stat"><b>${num(bc.pass)}</b><span>✅ ${L('சரி', 'Pass')}</span></div>
        <div class="stat"><b>${num(bc.fail)}</b><span>⚠️ ${L('குறிப்பு', 'Notes')}</span></div>
        <div class="stat"><b>${num(bc.corrected)}</b><span>🔧 ${L('தானா திருத்தியது', 'Auto-corrected')}</span></div></div>
      ${(bc.issues || []).map(x => `<div class="list-row"><div class="grow"><b>${esc(x.code)}</b> · ${(x.issues || []).map(c => issueLabel(c)).join(', ')}<br><span class="muted">${L('மொத்தம்', 'Total')} ${money(x.total)} → ${money(x.expectedTotal)} · ${L('தரகு', 'Commission')} ${money(x.commission)} → ${money(x.expectedCommission)}</span></div></div>`).join('')
        || `<p class="muted">✅ ${L('எல்லா bill-ம் சரியாக இருக்கு.', 'All bills are correct.')}</p>`}</div>`; })()}
    ${(() => { const m = s.museAi || {}; return `<div class="card"><h3>🛡️ Muse AI</h3><p class="muted">${L('Coding உள்ளே Muse AI மட்டும் — வெளி AI இல்லை, data வெளியே போகாது. Stuck trip, stale driver, fare/commission, privacy தானா check பண்ணி safe fix பண்ணும்.','Only Muse AI inside coding — no external AI, no data leaves. Auto-checks stuck trips, stale drivers, fare/commission, privacy and safely repairs.')}</p><div class="stat-grid"><div class="stat"><b>${m.ok ? '✅' : '⚠️ ' + num(m.issues)}</b><span>${L('நிலை','Status')}</span></div><div class="stat"><b>${num(m.activeTrips)}</b><span>${L('Active trip','Active trips')}</span></div><div class="stat"><b>${m.fareOk ? '✅' : '⚠️'}</b><span>Fare</span></div><div class="stat"><b>${m.privacyOk ? '✅' : '⚠️'}</b><span>Privacy</span></div></div></div>`; })()}
    ${(() => { const bg = s.bugCheck || { total: 0, fixed: 0, unresolved: 0, recent: [] };
      return `<div class="card"><h3>🐞 ${L('Muse AI — Bug Check', 'Muse AI — Bug Check')}</h3>
      <p class="muted">${L('Option தொட்டு work ஆகலனா தானா கண்டுபிடிச்சு, மீண்டும் முயற்சி / fallback / cache clear பண்ணி சரி பண்ணும். என்ன option, என்ன error, சரி ஆச்சா — எல்லாம் இங்கே IST நேரத்தோட வரும். Personal data வராது.', 'If an option is tapped and does not work, it auto-detects, retries / falls back / clears cache to fix it. Option, error and fix result appear here with IST time. No personal data.')}</p>
      <div class="stat-grid">
        <div class="stat"><b>${num(bg.total)}</b><span>${L('கண்டுபிடித்த bug', 'Bugs found')}</span></div>
        <div class="stat"><b>${num(bg.fixed)}</b><span>✅ ${L('தானா சரி பண்ணியது', 'Auto-fixed')}</span></div>
        <div class="stat"><b>${num(bg.unresolved)}</b><span>⚠️ ${L('பார்க்க வேண்டியது', 'Needs attention')}</span></div></div>
      ${(bg.recent || []).map(x => `<div class="list-row"><div class="grow"><b>${esc(x.option)}</b> · ${esc(x.result)}<br>
        <span class="muted">${esc(x.error)} · ${L('சரி செய்த வழி', 'Fix')}: ${esc(x.fix)}${x.view ? ' · ' + esc(x.view) : ''}${x.version ? ' · ' + esc(x.version) : ''}</span><br>
        <span class="muted">📅 ${fmtDate(x.at)} IST</span></div></div>`).join('')
        || `<p class="muted">✅ ${L('இதுவரை bug எதுவும் இல்லை.', 'No bugs yet.')}</p>`}</div>`; })()}
    <div class="card"><h3>⛔ ${L('தடுக்கப்பட்டவை', 'Blocked')}</h3>
    ${sc.blocks.map(b => `<div class="list-row"><div class="grow"><b>${esc(b.kind)}</b> · ${esc(b.reason)}<br>
      <span class="muted">📅 ${fmtDate(b.at)} IST${b.until ? ' · ' + L('வரை', 'until') + ' ' + fmtDate(b.until) + ' IST' : ' · ' + L('நிர்வாகி நீக்கும் வரை', 'until Admin unblocks')}</span></div>
      <button class="ghost secUnblock" data-id="${idAttr(b.id)}">${L('தடை நீக்கு', 'Unblock')}</button></div>`).join('')
      || `<p class="muted">${L('யாரும் தடுக்கப்படவில்லை.', 'Nobody is blocked.')}</p>`}</div>
    <div class="card"><h3>${L('பாதுகாப்பு நிகழ்வுகள்', 'Security events')}</h3>
    ${sc.events.map(e => `<div class="list-row"><div class="grow"><b>${typeLabel(e.type)}</b> ${sevPill(e.severity)}${num(e.count) > 1 ? ` ×${num(e.count)}` : ''}<br>
      <span class="muted">${esc(e.detail || '')}</span><br>
      <span class="muted">📅 ${fmtDate(e.at)} IST</span></div></div>`).join('')
      || `<p class="muted">✅ ${L('நிகழ்வுகள் இல்லை.', 'No events.')}</p>`}</div>`;
    document.querySelectorAll('.secUnblock').forEach(b => b.onclick = async () => {
      try { await api('/api/admin/security-unblock', { body: { blockId: b.dataset.id } }, 'admin'); refreshAdmin(); }
      catch (e) { alert(e.message); }
    }); }
  if (adminTab === 'settings') {
    const st = s.settings;
    box.innerHTML = `<div class="card">${[['first5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['rateUpto30', '≤30 km ₹/km'], ['rate31to50', '31-50 ₹/km'], ['rate51to130', '51-130 ₹/km'], ['rateAbove130', '>130 ₹/km'], ['waitingPerHour', L('காத்திருப்பு ₹/மணி நேரம்', 'Waiting ₹/hour')], ['dropRate', L('ஒரு வழிப் பயணம் ₹/km', 'Drop Taxi ₹/km')], ['emptyRate', L('ஏறும் இடத்திற்கு வரும் தூரம் ₹/km', 'Empty (pickup) ₹/km')], ['emptyFreeKm', L('இலவசத் தூரம் km', 'Empty free km')], ['commissionPct', L('தரகு %', 'Commission %')]].map(([k, l]) =>
      (k === 'first5Fare' || k === 'waitingPerHour')
        ? `<label>${l} 🔒</label><input id="set_${k}" type="number" value="${k === 'first5Fare' ? 100 : 70}" disabled aria-readonly="true">`
        : `<label>${l}</label><input id="set_${k}" type="number" step="any" value="${st[k] != null ? num(st[k]) : ''}">`).join('')}
      ${['mini', 'suv'].map(cat => { const rc = (s.rateCards || {})[cat] || {}; const nm = cat === 'mini' ? 'Mini' : 'SUV';
        return `<h3>🚕 ${nm} ${L('கட்டண அட்டை', 'rate card')} ${rc.enabled ? '✅' : L('(இன்னும் இயங்கவில்லை — எல்லா கட்டணமும் போட்டால் இயங்கும்)', '(not active yet — fills all rates to activate)')}</h3>` +
        [['First5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['RateUpto30', '≤30 km ₹/km'], ['Rate31to50', '31-50 ₹/km'], ['Rate51to130', '51-130 ₹/km'], ['RateAbove130', '>130 ₹/km'], ['DropRate', L('ஒரு வழி ₹/km', 'Drop ₹/km')], ['WaitingPerHour', L('காத்திருப்பு ₹/மணி', 'Waiting ₹/hour')]].map(([k, l]) =>
          `<label>${nm} ${l}</label><input id="set_${cat}${k}" type="number" step="any" min="0" value="${rc[k.charAt(0).toLowerCase() + k.slice(1)] != null ? num(rc[k.charAt(0).toLowerCase() + k.slice(1)]) : ''}" placeholder="0">`).join(''); }).join('')}
      <label><input id="set_odometerEnabled" type="checkbox" ${st.odometerEnabled ? 'checked' : ''}> ${L('கார் தூரமானி எண் (வேண்டுமெனில் மட்டும் — எப்போதும் தடுக்காது)', 'Car odometer reading (optional — never blocks)')}</label>
      <label>${L('அவசர உரிமையாளர் கைபேசி', 'SOS owner phone')}</label><input id="set_sosPhone" inputmode="tel" placeholder="98XXXXXXXX" value="${esc(st.sosPhone || '')}">
      <label>${L('SOS வாட்ஸ்அப் எண் (மாற்று)', 'SOS WhatsApp number (fallback)')}</label><input id="set_whatsappPhone" inputmode="tel" placeholder="98XXXXXXXX" value="${esc(st.whatsappPhone || '')}">
      <p class="muted">${L('SOS எண் காலியாக இருந்தால், அவசர WhatsApp/SMS/அழைப்புக்கு இந்த எண் பயன்படும். பொதுவில் காட்டப்படாது.', 'Used for emergency WhatsApp/SMS/call only if the SOS phone above is empty. Never shown publicly.')}</p>
      <button class="big" id="saveSettings">${L('சேமி', 'Save')}</button></div>`;
    $('#saveSettings').onclick = e => {
      const keys = ['first5Fare', 'rateUpto30', 'rate31to50', 'rate51to130', 'rateAbove130', 'waitingPerHour', 'dropRate', 'emptyRate', 'emptyFreeKm', 'commissionPct'];
      const body = {};
      for (const k of keys) {
        if (k === 'first5Fare') { body[k] = 100; continue; } // final62 locked
        if (k === 'waitingPerHour') { body[k] = 70; continue; } // final62 locked
        const v = $('#set_' + k).value.trim();
        if (v === '' || !Number.isFinite(+v) || +v < 0) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரியான எண்ணைக் கொடுங்கள் (0 அல்லது அதற்கு மேல்).', 'Enter a valid number (0 or more).')}</p><p class="muted">${L('படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.', 'The form is kept as-is — fix it and save again.')}</p>`); return; }
        body[k] = +v;
      }
      for (const cat of ['mini', 'suv']) for (const k of ['First5Fare', 'RateUpto30', 'Rate31to50', 'Rate51to130', 'RateAbove130', 'DropRate', 'WaitingPerHour']) {
        const v = $('#set_' + cat + k).value.trim(); body[cat + k] = v === '' ? 0 : +v;
        if (!Number.isFinite(body[cat + k]) || body[cat + k] < 0) { showModal(`<h3>⚠️ ${L('முடியவில்லை', 'Could not do it')}</h3><p>${L('சரியான எண்ணைக் கொடுங்கள் (0 அல்லது அதற்கு மேல்).', 'Enter a valid number (0 or more).')}</p>`); return; } }
      body.odometerEnabled = $('#set_odometerEnabled').checked;
      // final59 M10 validate SOS/WhatsApp before save (empty = fallback chain)
      const sosRaw = $('#set_sosPhone').value.trim(), waRaw = $('#set_whatsappPhone').value.trim();
      body.sosPhone = sosRaw ? validIndianMobile(sosRaw) : '';
      body.whatsappPhone = waRaw ? validIndianMobile(waRaw) : '';
      if ((sosRaw && !body.sosPhone) || (waRaw && !body.whatsappPhone)) {
        showModal(`<h3>⚠️ ${L('எண் சரியில்லை', 'Invalid number')}</h3><p>${L('SOS / WhatsApp எண் 10 இலக்க இந்திய கைபேசி எண்ணாக இருக்க வேண்டும் (6-9-ல் தொடங்கும்). படிவம் அப்படியே உள்ளது — சரி செய்து மீண்டும் சேமியுங்கள்.', 'SOS / WhatsApp must be a 10-digit Indian mobile number (starting 6-9). The form is kept as-is — fix it and save again.')}</p>`); return; }
      adminAction(e.currentTarget, async () => {
        await api('/api/admin/settings', { body }, 'admin'); loadSettings();
        keys.concat(['sosPhone', 'whatsappPhone']).forEach(k => adminDirty.delete('#set_' + k)); // saved: values stay shown, refresh can resume
      }, L('✅ அமைப்புகள் சேமிக்கப்பட்டன', '✅ Settings saved'));
    };
  }
  if (adminTab === 'map') {
    const online = s.drivers.filter(d => d.online), offline = s.drivers.filter(d => !d.online);
    const mapRow = d => `<button type="button" class="admin-map-row${String(adminFocusDriverId) === String(d.id) ? ' focused' : ''}" data-locate-driver="${idAttr(d.id)}">
      ${safeImgSrc(d.photo) ? `<img class="avatar" src="${imgSrcAttr(d.photo)}">` : `<span class="avatar avatar-initial">${esc((d.name||'Y').trim().charAt(0).toUpperCase())}</span>`}
      <span class="grow