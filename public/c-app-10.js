6 * 86400000);
      return adminCommPeriod === 'all' ? true : adminCommPeriod === 'today' ? d === today : adminCommPeriod === 'yesterday' ? d === yday : (d >= weekAgo && d <= today); };
    const allHistF = allHist.filter(h => inPeriod(h) && onHistDay(adminHistDate, h.at)
      && (adminCommType === 'all' || h.type === adminCommType)
      && (!adminCommSearch || (h.driverName || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.code || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.pickup || '').toLowerCase().includes(adminCommSearch.toLowerCase())
          || (h.drop || '').toLowerCase().includes(adminCommSearch.toLowerCase())));
    const commNet = list => list.filter(h => h.type === 'commission').reduce((a, h) => a + Math.abs(h.amount || 0), 0) - list.filter(h => h.type === 'commission_refund').reduce((a, h) => a + Math.abs(h.amount || 0), 0);
    const rechTot = list => list.filter(h => (h.type === 'recharge' || h.type === 'adjust') && h.amount > 0).reduce((a, h) => a + h.amount, 0);
    const todayH = allHist.filter(h => onHistDay(istDay(Date.now()), h.at));
    const ydayH = allHist.filter(h => onHistDay(istDay(Date.now() - 86400000), h.at));
    const weekH = allHist.filter(h => { const d = istDay(h.at); return d >= istDay(Date.now() - 6 * 86400000) && d <= istDay(Date.now()); });
    const curPct = s.settings.commissionPct ?? 5;
    const periodBtns = [['today', L('இன்று', 'Today')], ['yesterday', L('நேற்று', 'Yesterday')], ['week', L('இந்த வாரம்', 'This week')], ['all', L('எல்லாம்', 'All')]];
    const typeBtns = [['all', L('எல்லாம்', 'All')], ['commission', L('தரகு', 'Commission')], ['commission_refund', L('திரும்ப வந்தது', 'Refund')], ['recharge', L('நிரப்பல்', 'Recharge')], ['adjust', L('சரிசெய்தது', 'Adjustment')]];
    const driverCards = s.drivers.map(d => { const dh = allHist.filter(h => String(h.driverId) === String(d.id) && inPeriod(h));
      return { d, comm: commNet(dh), rech: rechTot(dh), trips: dh.filter(h => h.type === 'commission').length }; })
      .sort((a, b) => b.comm - a.comm);
    const commEntryHtml = h => {
      const title = { commission: '💸 ' + L('தரகு குறைக்கப்பட்டது', 'Commission deducted'), commission_refund: '↩️ ' + L('தரகு திரும்ப வந்தது', 'Commission refunded'), recharge: '👛 ' + L('பணப்பை நிரப்பல்', 'Wallet recharge'), adjust: '🛠 ' + L('நிர்வாகி சரிசெய்தது', 'Admin adjustment') }[h.type] || h.type;
      return `<div class="comm-entry"><p><b>${title}</b> · <b class="${h.amount < 0 ? 'comm-minus' : 'comm-plus'}">${h.amount < 0 ? '−' : '+'}₹${Math.abs(h.amount || 0)}</b>${h.edited ? ` <span class="pill">${L('திருத்தப்பட்டது', 'Edited')} · ${L('முதலில்', 'originally')} ₹${h.originalAmount}</span>` : ''}<br>
      ${esc(h.driverName || '')}${h.code ? ' · ' + esc(h.code) : ''}${h.pickup ? `<br>🟢 ${esc(h.pickup)}<br>🔴 ${esc(h.drop || '')}` : ''}${h.fare != null ? `<br>${L('கட்டணம்', 'Fare')} ₹${h.fare} · ${L('தரகு கணக்கு', 'commission on')} ₹${h.commissionBase ?? '—'} × ${h.commissionPct ?? '—'}%` : ''}${h.txnId ? `<br>${L('பரிவர்த்தனை எண்', 'txn')} ${esc(h.txnId)} · ${esc(stateLabel(h.status || ''))}` : ''}
      <br>${histDate('தேதி', 'Date', h.at)} · ${L('பணப்பை இருப்பு பிறகு', 'wallet balance after')} <b>₹${h.balanceAfter ?? '—'}</b></p>
      ${h.type === 'commission' && h.status === 'ended' ? `<button type="button" class="ghost commEditBtn" data-id="${h.bookingId}" data-amt="${h.commission}">✏️ ${L('தரகைத் திருத்து', 'Edit commission')}</button>` : ''}</div>`;
    };
    box.innerHTML =
    `<div class="card comm-hero"><h3>💸 ${L('தரகு அமைப்பு', 'Commission setting')}</h3>
      <p class="muted">${L('இந்த பெட்டியில் நீங்கள் வைக்கும் % தான் ஒவ்வொரு பயணம் முடிந்ததும் ஓட்டுநர் பணப்பையிலிருந்து முழுமையாகக் குறையும். சலுகை வாடிக்கையாளருக்கு மட்டும் — தரகைக் குறைக்காது. முதல் 5 km தரகு இல்லை. கட்டணம் + காத்திருப்புக்கு மட்டும் தரகு; சுங்கம் / நிறுத்தம் / கூடுதல் தூரத்திற்கு இல்லை.',
        'The % you set in this box is deducted in full from the driver wallet at trip end. Offer is for the customer only — it never reduces commission. No commission on the first 5 km. Commission is on fare + waiting only, not toll / parking / empty travel.')}</p>
      <div class="comm-pct-row"><label>${L('தரகு %', 'Commission %')}</label>
      <input id="commPctInput" type="number" step="0.1" min="0" max="50" inputmode="decimal" value="${curPct}">
      <button class="big" id="commPctSave">${L('சேமி', 'Save')}</button></div>
      <p class="comm-example">${L('உதாரணம்', 'Example')}: ${L('கட்டணம்', 'fare')} ₹570 × <b id="commPctExPct">${curPct}%</b> = <b id="commPctExAmt">₹${Math.round(570 * curPct / 100)}</b> ${L('பணப்பையிலிருந்து குறையும்', 'deducted from wallet')}</p>
      <p class="muted">${L('இப்போதைய தரகு', 'Current commission')}: <b>${curPct}%</b> · ${L('மாற்றினால் அடுத்த பயணங்களுக்கு மட்டும் பொருந்தும்; முடிந்த பயணம் மாறாது.', 'A change applies to new trips only; completed trips do not change.')}</p></div>` +
    `<div class="card"><h3>👛 ${L('தரகு மொத்தம்', 'Commission totals')}</h3>
    <div class="stat-grid comm-stats">
      <div class="stat"><b>₹${commNet(todayH)}</b><span>${L('இன்று', 'Today')}</span></div>
      <div class="stat"><b>₹${commNet(ydayH)}</b><span>${L('நேற்று', 'Yesterday')}</span></div>
      <div class="stat"><b>₹${commNet(weekH)}</b><span>${L('இந்த வாரம்', 'This week')}</span></div>
      <div class="stat"><b>₹${commNet(allHist)}</b><span>${L('மொத்தம் (எல்லாம்)', 'All time')}</span></div>
      <div class="stat"><b>₹${rechTot(allHist)}</b><span>${L('மொத்த நிரப்பல்', 'Total recharge')}</span></div>
      <div class="stat"><b>₹${s.drivers.reduce((a, d) => a + (d.walletBalance || 0), 0)}</b><span>${L('பணப்பை இருப்பு மொத்தம்', 'Wallet balances total')}</span></div>
    </div>
    <div class="row comm-chips">${periodBtns.map(([k, l]) => `<button type="button" class="${adminCommPeriod === k ? '' : 'ghost'} commPeriodBtn" data-period="${k}">${l}</button>`).join('')}</div>
    <div class="row comm-chips">${typeBtns.map(([k, l]) => `<button type="button" class="${adminCommType === k ? '' : 'ghost'} commTypeBtn" data-type="${k}">${l}</button>`).join('')}</div>
    ${histFilterHtml(adminHistDate, 'admin-hist-input')}
    <label>🔍 ${L('தேடு — ஓட்டுநர் / பயணம் / இடம்', 'Search — driver / trip / place')}</label>
    <input id="adminCommSearch" value="${esc(adminCommSearch)}" placeholder="${L('ஓட்டுநர் பெயர்', 'Driver name')}">
    <p><b>${L('தேர்ந்தவற்றின் மொத்தம்', 'Filtered total')}:</b> ${L('தரகு', 'commission')} <b>₹${commNet(allHistF)}</b> · ${L('நிரப்பல்', 'recharge')} <b>₹${rechTot(allHistF)}</b> · ${allHistF.length} ${L('பதிவுகள்', 'entries')}</p></div>` +
    `<div class="card"><h3>🧑‍✈️ ${L('ஓட்டுநர் வாரியாக', 'Per driver')} <span class="muted">(${periodBtns.find(x => x[0] === adminCommPeriod)?.[1] || ''})</span></h3>
    ${driverCards.length ? `<div class="comm-driver-grid">${driverCards.map(({ d, comm, rech, trips }) => `
      <button type="button" class="comm-driver-card" data-comm-driver="${esc(d.name)}">
      ${d.photo ? `<img class="avatar" src="${d.photo}">` : `<span class="avatar avatar-initial">${esc((d.name || 'Y').trim().charAt(0).toUpperCase())}</span>`}
      <b>${esc(d.name)}</b><span class="muted">${esc(d.vehicleNo || '')}</span>
      <span>${L('தரகு', 'Commission')} <b>₹${comm}</b> · ${trips} ${L('பயணம்', 'trips')}</span>
      <span>${L('நிரப்பல்', 'Recharge')} ₹${rech}</span>
      <span>👛 ${L('இருப்பு', 'Balance')} <b>₹${d.walletBalance ?? 0}</b>${(d.walletBalance ?? 0) <= 0 ? ` <span class="pill off">${L('பயணம் வராது', 'no orders')}</span>` : ''}</span>
      </button>`).join('')}</div><p class="muted">${L('ஓட்டுநர் அட்டையைத் தட்டினால் அவர் பதிவுகள் மட்டும் தெரியும்.', 'Tap a driver card to see only that driver\u2019s entries.')}</p>`
      : `<p class="muted">${L('ஓட்டுநர் யாரும் இல்லை.', 'No drivers yet.')}</p>`}</div>` +
    `<div class="card"><h3>🧾 ${L('தரகு வரலாறு', 'Commission History')}</h3>${allHistF.length ? allHistF.slice(0, 200).map(commEntryHtml).join('') : `<p class="muted">${L('தரகு பதிவு எதுவும் இல்லை. பயணம் முடிந்ததும் தரகு, நிரப்பல், திரும்ப வந்தது எல்லாம் இங்கே தெரியும்.', 'No commission entries yet. Commission deductions, refunds and recharges will appear here after trips complete.')}</p>`}</div>` +
    `<div class="card"><h3>👛 ${L('பணப்பை நிரப்பல் கோரிக்கைகள்', 'Wallet recharge requests')}</h3>${rechF.length ? '' : `<p class="muted">${adminHistDate ? L('அந்தத் தேதியில் நிரப்பல் இல்லை', 'No recharges on that date') : L('நிரப்பல் கோரிக்கை இல்லை', 'No recharge requests')}</p>`}</div>` +
    rechF.map(r => `<div class="card"><p><b>${esc(r.driverName)}</b> ${esc(r.driverPhone)} · ₹${r.amount} · <span class="pill">${esc(stateLabel(r.status))}</span></p>
      <p class="muted">${histDate('தேதி', 'Date', r.createdAt)} · ${L('பரிவர்த்தனை எண்', 'txn')} ${esc(r.txnId)}</p>
      ${r.ai ? `<p>${aiBadge(r.ai.verdict)} ${L('நிரப்பல் கட்டணப் படம்', 'recharge screenshot')}${r.ai.extracted?.txnId ? '<br><span class="muted">' + L('பரிவர்த்தனை எண்: ', 'txn: ') + esc(r.ai.extracted.txnId) + (r.ai.extracted.amount ? ' · ₹' + esc(r.ai.extracted.amount) : '') + '</span>' : ''}</p>` : ''}
      ${r.proofImg ? `<img class="doc" src="${r.proofImg}">` : ''}
      ${r.autoApproved ? `<span class="pill on">${L('தானியங்கி ஒப்புதல்', 'AI auto-approved')}</span>` : ''}${r.status === 'pending' ? `<div class="row"><button class="green rechDecide" data-id="${r.id}" data-dec="approved">${L('ஒப்புதல் + சேர்', 'Approve + credit')}</button><button class="danger rechDecide" data-id="${r.id}" data-dec="rejected">${L('நிராகரி', 'Reject')}</button></div>` : ''}</div>`).join('') +
    `<div class="card"><h3>${L('ஓட்டுநர் பணப்பை இருப்பு', 'Driver wallet balances')}</h3>${s.drivers.map(d => `<p><b>${esc(d.name)}</b> · 👛 ₹${d.walletBalance ?? 0} ${d.blocked ? `<span class="pill off">${L('பயணம் வராது', 'no orders')}</span>` : ''}</p>
      <div class="row"><input class="adjAmt" data-id="${d.id}" type="number" placeholder="+500 / -100"><input class="adjNote" data-id="${d.id}" placeholder="${L('குறிப்பு', 'note')}"><button class="ghost adjBtn" data-id="${d.id}">${L('சரிசெய்', 'Adjust')}</button></div>
      ${walletHistoryHtml(allHist.filter(h => String(h.driverId) === String(d.id) && onHistDay(adminHistDate, h.at)).slice(0, 50).map(h => ({ ...h, note: h.type === 'commission' ? 'Trip commission' : h.type === 'commission_refund' ? 'Commission refund (booking deleted)' : h.type === 'adjust' ? 'Admin manual adjust' : 'Wallet recharge approved' }))) || (adminHistDate ? `<p class="muted">${L('அந்தத் தேதியில் பதிவு இல்லை', 'No entries on that date')}</p>` : '')}`).join('') || '—'}</div>` +
    (!adminHistDate && s.commissionDue.length ? `<div class="card"><h3>${L('பழைய தரகு நிலுவை (பணப்பைக்கு முன்)', 'Old commission due (before wallet)')}</h3>${s.commissionDue.map(b => `<p>${esc(b.driver?.name || '')} · ₹${b.bill?.commission ?? 0} ${L('நிலுவை', 'due')} · ${esc(b.pickup)} → ${esc(b.drop)}<br>${histDate('பயணத் தேதி', 'Trip date', b.completedAt || b.createdAt)}</p>`).join('')}</div>` : ''); }

  if (adminTab === 'devices') { const dv = s.devices || { total: 0, driver: 0, customer: 0, web: 0, known: 0, unknown: 0, todayActive: 0, todayDriver: 0, todayCustomer: 0, todayWeb: 0, totalOpens: 0, versions: [], last7: [], devices: [] };
    const bar = (label, n, max) => `<div class="dev-bar-row"><span>${label}</span><div class="dev-bar"><i style="width:${max ? Math.max(3, Math.round(n * 100 / max)) : 0}%"></i></div><b>${n}</b></div>`;
    const flavorLabel = f => ({ driver: '🧑‍✈️ ' + L('ஓட்டுநர் செயலி', 'Driver app'), customer: '👤 ' + L('வாடிக்கையாளர் செயலி', 'Customer app'), web: '🌐 ' + L('இணையதளம்', 'Website') }[f] || f);
    const roleLabel = r => ({ driver: L('ஓட்டுநர்', 'Driver'), customer: L('வாடிக்கையாளர்', 'Customer'), admin: L('நிர்வாகி', 'Admin') }[r] || '');
    const maxFlavor = Math.max(dv.driver, dv.customer, dv.web, 1);
    const maxVer = Math.max(...dv.versions.map(v => v.count), 1);
    const max7 = Math.max(...dv.last7.map(x => x.active), 1);
    box.innerHTML = `<div class="card"><h3>📱 ${L('சாதனப் பயன்பாடு', 'Device usage')}</h3>
    <div class="stat-grid">
      <div class="stat"><b>${dv.total}</b><span>${L('மொத்த சாதனங்கள்', 'Total devices')}</span></div>
      <div class="stat"><b>${dv.todayActive}</b><span>${L('இன்று பயன்படுத்தியவை', 'Active today')}</span></div>
      <div class="stat"><b>${dv.totalOpens}</b><span>${L('மொத்த திறப்புகள்', 'Total opens')}</span></div>
      <div class="stat"><b>${dv.driver}</b><span>🧑‍✈️ ${L('ஓட்டுநர் செயலி', 'Driver app')}</span></div>
      <div class="stat"><b>${dv.customer}</b><span>👤 ${L('வாடிக்கையாளர் செயலி', 'Customer app')}</span></div>
      <div class="stat"><b>${dv.web}</b><span>🌐 ${L('இணையதளம்', 'Website')}</span></div></div>
    <p class="muted">${L('இன்று', 'Today')}: 🧑‍✈️ ${dv.todayDriver} · 👤 ${dv.todayCustomer} · 🌐 ${dv.todayWeb} · ${L('யார் எனத் தெரிந்தவை', 'Known users')} ${dv.known} · ${L('தெரியாத விருந்தினர்', 'Unknown guests')} ${dv.unknown}</p>
    ${bar(flavorLabel('driver'), dv.driver, maxFlavor)}${bar(flavorLabel('customer'), dv.customer, maxFlavor)}${bar(flavorLabel('web'), dv.web, maxFlavor)}
    <h4>${L('பதிப்பு வாரியாக', 'By version')}</h4>
    ${dv.versions.map(v => bar(`${flavorLabel(v.flavor)} v${esc(v.versionName || '?')}`, v.count, maxVer)).join('') || '<p class="muted">—</p>'}
    <h4>${L('கடைசி 7 நாட்கள் — தினசரி பயன்படுத்திய சாதனங்கள்', 'Last 7 days — devices active per day')}</h4>
    ${dv.last7.map(x => bar(esc(x.day), x.active, max7)).join('')}
    <p class="muted">${L('புதிய செயலிப் பதிப்பை நிறுவியவர்கள் மட்டும் இங்கே வருவார்கள்; பழைய பதிப்பில் இந்த எண்ணிக்கை இல்லை.', 'Only devices on the new app version are counted here; older versions do not report.')}</p></div>
    <div class="card"><h3>${L('யார் பயன்படுத்துகிறார்கள்', 'Who is using')}</h3>
    ${dv.devices.map(d => `<div class="list-row driver-row"><span class="avatar" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:20px;background:var(--yellow-soft);border-color:var(--yellow)">${d.flavor === 'driver' ? '🧑‍✈️' : d.flavor === 'customer' ? '👤' : '🌐'}</span>
      <div class="grow"><b>${d.userName ? esc(d.userName) : L('தெரியாத விருந்தினர்', 'Unknown guest')}</b>${d.userRole ? ` <span class="pill">${esc(roleLabel(d.userRole))}</span>` : ''}<br>
      <span class="muted">${d.userPhone ? esc(d.userPhone) + ' · ' : ''}${flavorLabel(d.flavor)}${d.versionName ? ' v' + esc(d.versionName) : ''}${d.model ? ' · ' + esc(d.model) : ''}</span><br>
      <span class="muted">📥 ${L('முதலில் நிறுவிய / வந்தது', 'First seen')}: <b>${fmtDate(d.firstSeen)}</b> IST · 👁 ${L('கடைசியாகப் பயன்படுத்தியது', 'Last used')}: <b>${fmtDate(d.lastSeen)}</b> IST · ${L('திறந்தது', 'Opens')}: <b>${d.opens}</b></span></div>
      ${d.userPhone ? `<a href="tel:${esc(d.userPhone)}"><button class="ghost">📞</button></a>` : ''}</div>`).join('') || `<p class="muted">${L('இன்னும் சாதனம் எதுவும் வரவில்லை. புதிய செயலி திறந்ததும் இங்கே காட்டும்.', 'No devices yet. They appear here when the new app is opened.')}</p>`}</div>`; }

  if (adminTab === 'security') { const sc = s.security || { todayEvents: 0, highToday: 0, activeBlocks: 0, byType: [], events: [], blocks: [] };
    const typeLabel = ty => ({ tamper_signature: L('மாற்றப்பட்ட செயலி', 'Tampered APK'), rooted_debug: L('ரூட் செய்யப்பட்ட சாதனம்', 'Rooted/debug device'),
      fake_gps: L('போலி இருப்பிடம்', 'Fake GPS'), duplicate_device: L('ஒரே சாதனம் பலர் / பல சாதனம்', 'Duplicate device'),
      brute_login: L('கடவுச்சொல் ஊக முயற்சி', 'Brute-force login'), auto_block: L('தானியங்கித் தடை', 'Auto block'),
      admin_unblock: L('நிர்வாகி தடை நீக்கம்', 'Admin unblock') }[ty] || ty);
    const sevPill = sv => sv === 'high' ? `<span class="pill off">🔴 ${L('அபாயம்', 'High')}</span>`
      : sv === 'medium' ? `<span class="pill">🟠 ${L('கவனம்', 'Medium')}</span>` : `<span class="pill on">🟢 ${L('சாதாரணம்', 'Low')}</span>`;
    box.innerHTML = `<div class="card"><h3>🛡️ ${L('AI பாதுகாப்புக் காவல்', 'AI Security Guard')}</h3>
    <p class="muted">${L('மாற்றப்பட்ட செயலி, ரூட் சாதனம், போலி இருப்பிடம், ஒரே சாதனம் பலர், கடவுச்சொல் ஊக முயற்சி — எல்லாம் தானாகக் கண்டறிந்து, அபாயமானதைத் தானாகத் தடுக்கும்.',
      'Automatically detects tampered APK, root/debug, fake GPS, duplicate devices and brute-force login — and auto-blocks the dangerous ones.')}</p>
    <div class="stat-grid">
      <div class="stat"><b>${sc.todayEvents}</b><span>${L('இன்றைய நிகழ்வுகள்', 'Events today')}</span></div>
      <div class="stat"><b>${sc.highToday}</b><span>🔴 ${L('அபாய நிகழ்வுகள்', 'High risk today')}</span></div>
      <div class="stat"><b>${sc.activeBlocks}</b><span>⛔ ${L('தடுக்கப்பட்டவை', 'Active blocks')}</span></div></div>
    ${sc.byType.map(x => `<p>${esc(typeLabel(x.type))}: <b>${x.count}</b></p>`).join('') || `<p class="muted">✅ ${L('இதுவரை சந்தேக நிகழ்வு எதுவும் இல்லை.', 'No suspicious events yet.')}</p>`}</div>
    <div class="card"><h3>⛔ ${L('தடுக்கப்பட்டவை', 'Blocked')}</h3>
    ${sc.blocks.map(b => `<div class="list-row"><div class="grow"><b>${esc(b.kind)}</b> · ${esc(b.reason)}<br>
      <span class="muted">📅 ${fmtDate(b.at)} IST${b.until ? ' · ' + L('வரை', 'until') + ' ' + fmtDate(b.until) + ' IST' : ' · ' + L('நிர்வாகி நீக்கும் வரை', 'until Admin unblocks')}</span></div>
      <button class="ghost secUnblock" data-id="${esc(b.id)}">${L('தடை நீக்கு', 'Unblock')}</button></div>`).join('')
      || `<p class="muted">${L('யாரும் தடுக்கப்படவில்லை.', 'Nobody is blocked.')}</p>`}</div>
    <div class="card"><h3>${L('பாதுகாப்பு நிகழ்வுகள்', 'Security events')}</h3>
    ${sc.events.map(e => `<div class="list-row"><div class="grow"><b>${esc(typeLabel(e.type))}</b> ${sevPill(e.severity)}${e.count > 1 ? ` ×${e.count}` : ''}<br>
      <span class="muted">${esc(e.detail || '')}</span><br>
      <span class="muted">📅 ${fmtDate(e.at)} IST</span></div></div>`).join('')
      || `<p class="muted">✅ ${L('நிகழ்வுகள் இல்லை.', 'No events.')}</p>`}</div>`;
    document.querySelectorAll('.secUnblock').forEach(b => b.onclick = async () => {
      try { await api('/api/admin/security-unblock', { body: { blockId: b.dataset.id } }, 'admin'); refreshAdmin(); }
      catch (e) { alert(e.message); }
    }); }
  if (adminTab === 'settings') {
    const st = s.settings;
    box.innerHTML = `<div class="card">${s.todayOffer ? `<p class="offer-line">🎉 ${L('இன்றைய சலுகை', "Today's offer")}: <b>${s.todayOffer.pct}%</b> ${L('தள்ளுபடி (5 km-க்கு மேல், எல்லா வாடிக்கையாளர்களுக்கும் தானாக)', 'discount (above 5 km, automatic for all customers)')} · ${esc(s.todayOffer.date)}</p>` : ''}${[['first5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['rateUpto30', '≤30 km ₹/km'], ['rate31to50', '31-50 ₹/km'], ['rate51to130', '51-130 ₹/km'], ['rateAbove130', '>130 ₹/km'], ['waitingPerHour', L('காத்திருப்பு ₹/மணி நேரம்', 'Waiting ₹/hour')], ['dropRate', L('ஒரு வழிப் பயணம் ₹/km', 'Drop Taxi ₹/km')], ['emptyRate', L('ஏறும் இடத்திற்கு வரும் தூரம் ₹/km', 'Empty (pickup) ₹/km')], ['emptyFreeKm', L('இலவசத் தூரம் km', 'Empty free km')], ['commissionPct', L('தரகு %', 'Commission %')]].map(([k, l]) =>
      `<label>${l}</label><input id="set_${k}" type="number" step="any" value="${st[k] ?? ''}">`).join('')}
      ${['mini', 'suv'].map(cat => { const rc = (s.rateCards || {})[cat] || {}; const nm = cat === 'mini' ? 'Mini' : 'SUV';
        return `<h3>🚕 ${nm} ${L('கட்டண அட்டை', 'rate card')} ${rc.enabled ? '✅' : L('(இன்னும் இயங்கவில்லை — எல்லா கட்டணமும் போட்டால் இயங்கும்)', '(not active yet — fills all rates to activate)')}</h3>` +
        [['First5Fare', L('முதல் 5 km ₹', 'First 5 km ₹')], ['RateUpto30', '≤30 km ₹/km'], ['Rate31to50', '31-50 ₹/km'], ['Rate51to130', '51-130 ₹/km'], ['RateAbove130', '>130 ₹/km'], ['DropRate', L('ஒரு வழி ₹/km', 'Drop ₹/km')], ['WaitingPerHour', L('காத்திருப்பு ₹/மணி', 'Waiting ₹/hour')]].map(([k, l]) =>
          `<label>${nm} ${l}</label><input id="set_${cat}${k}" type="number" step="any" min="0" v