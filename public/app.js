(() => {
  'use strict';
  const LS = 'homecue.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const TOOL_LABEL = { save_home_profile: 'Home profile', build_care_plan: 'Plan builder', diagnose_problem: 'Problem helper', find_service: 'Service matcher', create_reminders: 'Calendar file' };
  const URG = { now: 'Act now', soon: 'Soon', can_wait: 'Can wait' };
  const STATUS = { overdue: 'Due now', no_record: 'No record: worth doing', scheduled: 'Scheduled' };
  const ICON = { ac: 'i-ac', geyser: 'i-geyser', ro: 'i-ro', washing_machine: 'i-wm', refrigerator: 'i-fridge', chimney: 'i-chimney', water_tank: 'i-tank', walls: 'i-paint', electrical: 'i-elec', plumbing: 'i-plumb', pest: 'i-pest', cleaning: 'i-clean' };
  const icon = id => `<svg class="ico"><use href="#${ICON[id] || 'i-hc'}"/></svg>`;
  const wide = () => window.matchMedia('(min-width: 900px)').matches;
  const ymNow = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  let catalog = [
    { id: 'ac', label: 'Air conditioner' }, { id: 'geyser', label: 'Geyser (water heater)' }, { id: 'ro', label: 'Water purifier (RO)' },
    { id: 'washing_machine', label: 'Washing machine' }, { id: 'refrigerator', label: 'Refrigerator' }, { id: 'chimney', label: 'Kitchen chimney' },
    { id: 'water_tank', label: 'Overhead water tank' }, { id: 'walls', label: 'Wall paint' }];

  try { if (new URLSearchParams(location.search).get('reset') === '1') { localStorage.removeItem(LS); localStorage.removeItem('homecue.tip'); history.replaceState(null, '', location.pathname); } } catch (e) { /* ignore */ }
  // ------------------------------------------------------------ state
  let S = { profile: { items: [], city: null, home_type: null }, messages: [], plan: null, filter: 'all', lang: 'auto', lastLang: 'en' };
  try { const raw = JSON.parse(localStorage.getItem(LS) || 'null'); if (raw && raw.profile) S = Object.assign(S, raw); } catch (e) { /* start fresh */ }
  const save = () => { try { localStorage.setItem(LS, JSON.stringify({ profile: S.profile, messages: S.messages.slice(-30), plan: S.plan, filter: S.filter, lang: S.lang, lastLang: S.lastLang })); } catch (e) { /* storage full or blocked */ } };

  // ------------------------------------------------------------ helpers
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const UC = /^https:\/\/www\.urbancompany\.com\//;
  function md(text) {
    const lines = esc(text).split('\n'); const out = []; let list = false;
    const inline = t => t
      .replace(/\[([^\]]+)\]\((https:\/\/www\.urbancompany\.com\/[^)\s]*)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1 &#8599;</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\s)\*([^*\s][^*]*)\*(?=\s|$|[.,!?])/g, '$1<i>$2</i>');
    for (const raw of lines) {
      const l = raw.trim(); const li = /^([*\-\u2022])\s+(.*)$/.exec(l);
      if (li) { if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + inline(li[2]) + '</li>'); continue; }
      if (list) { out.push('</ul>'); list = false; }
      if (l) out.push('<p>' + inline(l) + '</p>');
    }
    if (list) out.push('</ul>');
    return out.join('');
  }
  let toastTimer;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200); }
  const labelOf = id => (catalog.find(c => c.id === id) || {}).label || id;
  async function api(path, body) {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 45000);
    try {
      const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Something went wrong');
      return j;
    } finally { clearTimeout(to); }
  }

  const EN_L = { causes: 'Likely causes', safe: 'Safe things to try first', now: 'Do this now', pro: 'When to call a professional', now_b: 'Act now', soon: 'Soon', can_wait: 'Can wait', nobook: 'No booking needed yet. Try the steps first.', ifcont: 'If it continues: ', onuc: ' on Urban Company', checked: 'Checked with:', fixed: 'Did that fix it?', yes: 'Yes, fixed', no: 'Still not working', summary: 'Copy a summary for the booking', copied: 'Summary copied', yes_msg: "Glad that fixed it. If it comes back, I'm here.", no_msg: 'Okay.' };
  const Lof = m => (m && m.labels) || EN_L;
  const planLang = () => (S.lang !== 'auto' ? S.lang : (S.lastLang || 'en'));
  // ------------------------------------------------------------ tabs
  function showTab(name) {
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
    ['chat', 'plan', 'home'].forEach(n => { $('#view-' + n).hidden = n !== name; });
    if (name === 'plan') renderPlan(); if (name === 'home') renderHome();
    const mm = $('.hc-main'); if (mm) mm.scrollTop = 0;
  }
  $$('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ------------------------------------------------------------ calendar file (.ics), made in the customer's own browser
  const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  function fold(line) { const out = []; let l = line; while (l.length > 73) { out.push(l.slice(0, 73)); l = ' ' + l.slice(73); } out.push(l); return out.join('\r\n'); }
  function makeICS(items) {
    const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HomeCue//Home care planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:HomeCue home care'];
    for (const it of items) {
      const d = it.due.replace(/-/g, '');
      const dtEnd = new Date(it.due + 'T00:00:00'); dtEnd.setDate(dtEnd.getDate() + 1);
      const end = dtEnd.getFullYear() + String(dtEnd.getMonth() + 1).padStart(2, '0') + String(dtEnd.getDate()).padStart(2, '0');
      const svc = it.service ? `\nBook it yourself on Urban Company: ${it.service.url}` : '';
      L.push('BEGIN:VEVENT', `UID:${it.id}@homecue`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`,
        fold('SUMMARY:' + icsEsc('HomeCue: ' + it.title + ' (' + it.item + ')')), fold('DESCRIPTION:' + icsEsc(it.detail + svc)),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:HomeCue reminder', 'TRIGGER;RELATED=START:-PT15H', 'END:VALARM', 'END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n');
  }
  function downloadICS(items, name) {
    if (!items.length) { toast('Nothing to save yet. Set up your home first.'); return; }
    const blob = new Blob([makeICS(items)], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'homecue-reminders.ics';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Calendar file saved. Open it to add the reminders to your calendar.');
  }

  // ------------------------------------------------------------ plan
  async function refreshPlan() {
    try { S.plan = await api('/api/plan', { profile: S.profile, lang: planLang() }); save(); } catch (e) { toast('Could not update the plan. Please check your connection.'); }
    updateBadge(); refreshBooking();
  }
  function updateBadge() {
    const items = S.plan ? S.plan.items : [];
    const due = items.filter(i => i.kind === 'pro' && (i.status === 'overdue' || i.status === 'no_record'));
    const n = due.length;
    const bd = $('#planCount'); bd.hidden = !n; bd.textContent = n;
    const f = $('#fabBadge'); f.hidden = !n; f.textContent = n;
    if (S.profile.items.length && items.length) {
      const next = items.filter(i => i.kind === 'pro')[0];
      $('#stripText').textContent = n ? `${n} job${n > 1 ? 's' : ''} worth doing now` : 'Your home is on track';
    } else { $('#stripText').textContent = "New: plan your home's care"; }
    renderBrief();
  }
  function renderBrief() {
    const box = $('#brief'); const items = S.plan ? S.plan.items.filter(i => i.kind === 'pro').slice(0, 3) : [];
    if (!S.profile.items.length || !items.length) { box.hidden = true; return; }
    box.innerHTML = '<h3>Coming up for your home</h3>' + items.map(i => `<div class="brief-row"><span class="bi">${icon(i.item_id)}</span><span>${esc(i.title)}<small>${esc(i.month)} \u00b7 ${esc(i.item)}</small></span></div>`).join('')
      + '<button class="btn sm" type="button" data-go-plan>See my full plan</button>';
    $('[data-go-plan]', box).addEventListener('click', () => showTab('plan'));
    refreshIntro();
  }
  function renderPlan() {
    const has = S.plan && S.plan.items;
    $('#planEmpty').hidden = !!(S.profile.items.length); $('#planBody').hidden = !S.profile.items.length || !has;
    if (!S.profile.items.length || !has) return;
    const sm = S.plan.summary;
    $('#stDue').textContent = sm.overdue_or_no_record; $('#stPro').textContent = sm.pro_jobs; $('#stDiy').textContent = sm.diy;
    $$('.segbtn').forEach(b => b.classList.toggle('on', b.dataset.filter === S.filter));
    const items = S.plan.items.filter(i => S.filter === 'all' || i.kind === S.filter);
    const groups = {}; items.forEach(i => { (groups[i.month] = groups[i.month] || []).push(i); });
    $('#planList').innerHTML = Object.keys(groups).map(m => `<div class="month"><h3>${esc(m)}</h3><div class="tasks">${groups[m].map(taskCard).join('')}</div></div>`).join('') || '<p class="muted">Nothing in this view.</p>';
    $$('#planList [data-ics]').forEach(b => b.addEventListener('click', () => { const it = S.plan.items.find(x => x.id === b.dataset.ics); if (it) downloadICS([it], 'homecue-' + it.task_id + '.ics'); }));
  }
  function taskCard(i) {
    const svc = i.service ? `<a class="btn primary" href="${esc(i.service.url)}" target="_blank" rel="noopener noreferrer">See it on Urban Company &#8599;</a>` : '';
    const note = i.service && i.service.note ? `<p class="why">${esc(i.service.note)}</p>` : '';
    const due = i.status === 'scheduled' ? '' : `<span class="due ${esc(i.status)}">${esc(STATUS[i.status] || i.status)}</span>`;
    return `<article class="task ${i.kind}"><span class="tk-ic">${icon(i.item_id)}</span><div class="tk-body">
      <div class="tk-top"><h4>${esc(i.title)}</h4>${due}</div>
      <p class="tk-sub"><span>${esc(i.item)}</span><span class="who ${i.kind}">${i.kind === 'pro' ? 'Professional' : 'Do it yourself'}</span></p>
      <details><summary>What and why</summary><p>${esc(i.detail)}</p><p class="why">Why: ${esc(i.basis)}</p>${note}</details>
      <div class="actions">${svc}<button class="btn" data-ics="${esc(i.id)}">Add to calendar</button></div></div></article>`;
  }
  $$('.segbtn').forEach(b => b.addEventListener('click', () => { S.filter = b.dataset.filter; save(); renderPlan(); }));
  $('#icsAll').addEventListener('click', () => downloadICS(S.plan ? S.plan.items : [], 'homecue-reminders.ics'));

  // ------------------------------------------------------------ my home
  const SPOTS = { ac: [36, 112], walls: [100, 112], chimney: [182, 112], ro: [238, 112], refrigerator: [294, 112], washing_machine: [60, 216], geyser: [236, 216], water_tank: [244, 24] };
  const SHORT = { ac: 'AC', walls: 'Walls', chimney: 'Chimney', ro: 'RO', refrigerator: 'Fridge', washing_machine: 'Washer', geyser: 'Geyser', water_tank: 'Water tank' };
  const ROOMS = [['Living room', 20, 88, 150, 102], ['Kitchen', 170, 88, 170, 102], ['Utility', 20, 190, 150, 102], ['Bathroom', 170, 190, 170, 102]];
  const COL = { now: '#D93A2B', warn: '#E8A317', ok: '#1B873F' };
  let mapSel = null;
  function itemState(id) {
    const its = (S.plan ? S.plan.items : []).filter(i => i.item_id === id && i.kind === 'pro'); if (!its.length) return 'ok';
    const u = its.find(i => i.status === 'overdue' || i.status === 'no_record'); return u ? (u.status === 'overdue' ? 'now' : 'warn') : 'ok';
  }
  function stateText(id) {
    const st = itemState(id); const its = (S.plan ? S.plan.items : []).filter(i => i.item_id === id && i.kind === 'pro');
    return st === 'now' ? 'Due now' : st === 'warn' ? 'Worth doing now' : its.length ? 'Next service ' + its[0].month : 'On track';
  }
  function renderHome() {
    const have = new Set(S.profile.items.map(i => i.id)); const max = ymNow();
    const need = S.profile.items.filter(i => itemState(i.id) !== 'ok').length;
    const g = Object.keys(SPOTS).map(id => {
      const [x, y] = SPOTS[id]; const on = have.has(id); const st = itemState(id);
      return `<g class="ap ${on ? '' : 'ghost'} ${mapSel === id ? 'sel' : ''}" data-ap="${id}" tabindex="0" role="button" aria-label="${esc(labelOf(id))}${on ? ', ' + esc(stateText(id)) : ', not added yet'}">
        <circle class="halo" cx="${x + 22}" cy="${y + 24}" r="29"/><use href="#${ICON[id]}" x="${x}" y="${y}" width="44" height="44"/>
        ${on ? `<circle class="${st === 'ok' ? '' : 'sdot'}" cx="${x + 40}" cy="${y + 6}" r="6" fill="${COL[st]}" stroke="#fff" stroke-width="2"/>` : `<text class="plus" x="${x + 40}" y="${y + 11}">+</text>`}
        <text class="lbl" x="${id === 'water_tank' ? x - 6 : x + 22}" y="${id === 'water_tank' ? y + 28 : y + 58}" ${id === 'water_tank' ? 'style="text-anchor:end"' : ''}>${esc(SHORT[id])}</text></g>`;
    }).join('');
    $('#homeMap').innerHTML = `<svg viewBox="0 0 360 300" role="group" aria-label="Your home, with each appliance in its room">
      <rect x="20" y="76" width="320" height="12" rx="3" fill="#DDD3FA"/><rect x="20" y="288" width="320" height="6" rx="3" fill="#CFCFD6"/>
      ${ROOMS.map(r => `<rect class="room" x="${r[1]}" y="${r[2]}" width="${r[3]}" height="${r[4]}"/><text class="rname" x="${r[1] + 8}" y="${r[2] + 14}">${r[0]}</text>`).join('')}
      <text class="rname" x="26" y="60">Terrace</text>${g}</svg>
      <p class="mapsum">${S.profile.items.length ? (need ? `<span class="dot warn"></span>${need} of ${S.profile.items.length} need a look` : '<span class="dot ok"></span>Everything is on track') : 'Tap a faded appliance to add it to your home'}</p>`;
    $('#mapHint').textContent = S.profile.items.length ? 'Tap an appliance to see how it is doing.' : 'Tap the appliances your home has.';
    $$('[data-ap]', $('#homeMap')).forEach(n => { const go = async () => {
      const id = n.dataset.ap;
      if (!have.has(id)) { S.profile.items.push({ id, last_serviced: null }); S.profile.city = S.profile.city || 'Pune'; mapSel = id; save(); await refreshPlan(); renderHome(); toast(labelOf(id) + ' added to your home.'); return; }
      mapSel = id; renderHome();
    }; n.addEventListener('click', go); n.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } }); });
    const sel = S.profile.items.find(i => i.id === mapSel); const det = $('#mapDetail');
    det.innerHTML = sel ? `<div class="mapdetail"><div class="ht"><span class="ht-ic">${icon(sel.id)}</span><b>${esc(labelOf(sel.id))}</b><span class="ht-st ${itemState(sel.id) === 'now' ? 'now' : itemState(sel.id) === 'warn' ? 'warn' : ''}">${esc(stateText(sel.id))}</span>
      <label>Last serviced<input type="month" max="${max}" value="${esc(sel.last_serviced || '')}" data-ls="${esc(sel.id)}"></label>
      <div class="acts"><button class="btn sm primary" type="button" data-askitem="${esc(sel.id)}">Ask HomeCue about it</button><button class="btn sm" type="button" data-rm="${esc(sel.id)}">Remove</button></div></div></div>` : '';
    $('#homeMeta').textContent = (S.profile.city ? 'City: ' + S.profile.city : '') + (S.profile.home_type ? ' · ' + S.profile.home_type : '');
    $$('[data-ls]', det).forEach(inp => inp.addEventListener('change', async () => { const it = S.profile.items.find(x => x.id === inp.dataset.ls); if (it) { it.last_serviced = inp.value || null; save(); await refreshPlan(); renderHome(); toast('Plan updated.'); } }));
    $$('[data-rm]', det).forEach(b => b.addEventListener('click', async () => { S.profile.items = S.profile.items.filter(x => x.id !== b.dataset.rm); mapSel = null; save(); await refreshPlan(); renderHome(); toast('Removed.'); }));
    $$('[data-askitem]', det).forEach(b => b.addEventListener('click', () => { showTab('chat'); send('Is my ' + labelOf(b.dataset.askitem).replace(/ \(.*\)/, '').toLowerCase() + ' due for maintenance?'); }));
  }
  // ------------------------------------------------------------ setup sheet
  function openSheet() {
    const box = $('#itemChips'); const now = new Date(); const max = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    box.innerHTML = catalog.map(c => { const cur = S.profile.items.find(i => i.id === c.id);
      return `<div class="iitem ${cur ? 'on' : ''}" data-id="${c.id}"><button type="button" class="tg" aria-pressed="${!!cur}"><span class="nm">${icon(c.id)}<span>${esc(c.label)}</span></span><span class="tick">${cur ? '&#10003;' : ''}</span></button>
        <div class="sub"><label>Last serviced (optional) <input type="month" max="${max}" value="${esc((cur && cur.last_serviced) || '')}"></label></div></div>`; }).join('');
    $$('.iitem .tg', box).forEach(b => b.addEventListener('click', () => { const it = b.parentElement; const on = !it.classList.contains('on'); it.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); $('.tick', b).innerHTML = on ? '&#10003;' : ''; }));
    $('#city').value = S.profile.city || ''; $('#homeType').value = S.profile.home_type || '';
    $('#sheet').hidden = false; $('.sheet-card').setAttribute('tabindex', '-1'); $('.sheet-card').focus({ preventScroll: true });
  }
  function closeSheet() { $('#sheet').hidden = true; }
  $('#closeSheet').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
  ['#startSetup'].forEach(s => $(s).addEventListener('click', openSheet));
  document.addEventListener('click', e => { if (e.target.closest('[data-open-setup]')) openSheet(); });
  $('#usual').addEventListener('click', () => { ['ac', 'geyser', 'ro', 'washing_machine', 'refrigerator'].forEach(id => { const it = $(`.iitem[data-id="${id}"]`); if (it && !it.classList.contains('on')) $('.tg', it).click(); }); if (!$('#city').value) $('#city').value = 'Pune'; });
  $('#buildPlan').addEventListener('click', async () => {
    const items = $$('.iitem.on').map(el => ({ id: el.dataset.id, last_serviced: $('input', el).value || null }));
    S.profile = { items, city: $('#city').value || null, home_type: $('#homeType').value || null };
    const btn = $('#buildPlan'); btn.disabled = true; btn.textContent = 'Building…';
    await refreshPlan(); btn.disabled = false; btn.textContent = 'Build my plan'; closeSheet(); save();
    if (S.plan) {
      const sm = S.plan.summary;
      pushBot(`Your plan is ready: **${sm.pro_jobs} jobs** a professional can do and **${sm.diy} things** you can do yourself over the next 12 months. Open **My plan** to see it and save reminders to your calendar. You can also ask me anything, like *my AC is not cooling*.`, { plan: true });
    }
    showTab('plan');
  });

  // ------------------------------------------------------------ chat
  const log = $('#log');
  function toolsRow(tools, L) {
    if (!tools || !tools.length) return '';
    L = L || EN_L;
    return `<div class="tools"><span>${esc(L.checked)}</span>` + tools.map((t, i) => `${i ? '<span class="arrow">&rarr;</span>' : ''}<span class="tool ${t.forced ? 'safe' : ''}" title="${esc(t.note || '')}"><svg class="ico"><use href="#i-check"/></svg>${esc(t.forced ? 'Safety check' : (TOOL_LABEL[t.name] || t.name))}</span>`).join('') + '</div>';
  }
  function diagCard(d, L) {
    if (!d || !d.matched) return '';
    L = L || EN_L;
    const safety = d.safety_issue || d.recommendation === 'safety_first';
    const urg = { now: L.now_b, soon: L.soon, can_wait: L.can_wait }[d.urgency] || d.urgency;
    const svc = d.service && d.recommendation !== 'safety_first' ? `<a class="svc" href="${esc(d.service.url)}" target="_blank" rel="noopener noreferrer">${d.recommendation === 'try_first_no_booking_needed_yet' ? esc(L.ifcont) : ''}${esc(d.service.name)}${esc(L.onuc)} &#8599;</a>${d.service.note ? `<p class="svc-note">${esc(d.service.note)}</p>` : ''}` : '';
    const extra = d.service_note ? `<p class="svc-note">${esc(d.service_note)}</p>` : '';
    const nobook = d.recommendation === 'try_first_no_booking_needed_yet' ? `<p class="svc-note">${esc(L.nobook)}</p>` : '';
    return `<div class="diag ${safety ? 'safety' : ''}"><div><span class="badge ${esc(d.urgency)}">${esc(urg)}</span> <h3>${esc(d.problem)}</h3></div>
      <div><p class="lbl">${esc(L.causes)}</p><p>${esc(d.likely_causes.join(', '))}</p></div>
      <div><p class="lbl">${esc(safety ? L.now : L.safe)}</p><ul>${d.safe_things_to_try_first.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><p class="lbl">${esc(L.pro)}</p><p>${esc(d.call_a_professional_when)}</p></div>${nobook}${svc}${extra}</div>`;
  }
  function linkBtns(links, skipUrl, L) {
    L = L || EN_L;
    return (links || []).filter(l => l.url !== skipUrl && UC.test(l.url)).map(l => `<a class="svc" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}${esc(L.onuc)} &#8599;</a>${l.note ? `<p class="svc-note">${esc(l.note)}</p>` : ''}`).join('');
  }
  function cardsHTML(m) {
    const d = m.diag; const dUrl = d && d.service ? d.service.url : ''; const L = Lof(m);
    const fix = d && d.matched && d.recommendation !== 'safety_first' && !m.answered && !m.summary && !m._early ? `<div class="fixrow"><span>${esc(L.fixed)}</span><button class="btn sm" type="button" data-fix="yes">${esc(L.yes)}</button><button class="btn sm" type="button" data-fix="no">${esc(L.no)}</button></div>` : '';
    return diagCard(d, L) + fix + linkBtns(m.links, dUrl, L)
      + (m.summary ? `<div class="summary"><pre>${esc(m.summary)}</pre><button class="btn sm" type="button" data-copy>${esc(L.summary)}</button></div>` : '')
      + (m.plan ? '<button class="btn" data-go="plan">View my plan</button>' : '')
      + (m.ics ? '<button class="btn primary" data-ics-all>Save reminders to my calendar</button>' : '');
  }
  function botHTML(m) { return '<div class="slot">' + (m.content ? md(m.content) : '') + '</div><div class="cards">' + cardsHTML(m) + '</div>' + toolsRow(m.tools, Lof(m)); }
  function wire(el) {
    $$('[data-go]', el).forEach(b => b.addEventListener('click', () => showTab(b.dataset.go)));
    $$('[data-ics-all]', el).forEach(b => b.addEventListener('click', () => downloadICS(S.plan ? S.plan.items : [], 'homecue-reminders.ics')));
  }
  function addMsgEl(m) {
    const el = document.createElement('div'); el.className = 'msg ' + (m.role === 'user' ? 'user' : 'bot');
    el._m = m; if (m.role === 'user') el.textContent = m.content; else el.innerHTML = botHTML(m);
    log.appendChild(el);
    wire(el);
    el.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return el;
  }
  function pushBot(content, extra) { const m = Object.assign({ role: 'bot', content }, extra || {}); S.messages.push(m); save(); addMsgEl(m); refreshIntro(); }
  function refreshIntro() {
    const talked = S.messages.length > 0, has = S.profile.items.length > 0;
    $('#intro').hidden = talked; $('#introHero').hidden = has; $('#symWrap').hidden = talked;
    $('#brief').hidden = !has || !S.plan || !S.plan.items.length;
  }

  let busy = false;
  const msgFromUI = (ui, tools, content) => ({ role: 'bot', content, labels: (ui && ui.labels) || null, tools: tools || [], diag: (ui && ui.diagnosis) || null, links: (ui && ui.links) || [], ics: !!(ui && ui.reminders), plan: !!(ui && ui.plan) && !(ui && ui.diagnosis) });
  async function send(text) {
    text = (text || '').trim(); if (!text || busy) return;
    busy = true; $('#send').disabled = true; $('#msg').value = '';
    const um = { role: 'user', content: text }; S.messages.push(um); addMsgEl(um); refreshIntro(); showTab('chat');
    const pend = document.createElement('div'); pend.className = 'msg bot';
    pend.innerHTML = '<div class="slot"><span class="typing" aria-label="HomeCue is thinking"><i></i><i></i><i></i></span></div><div class="cards"></div>';
    log.appendChild(pend); pend.scrollIntoView({ block: 'end', behavior: 'smooth' });
    let early = false, earlyLang = null;
    try {
      const history = S.messages.slice(0, -1).slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
      // 1) the instant half: the fixed-rule tools run in code and the card appears straight away
      const quick = api('/api/lookup', { message: text, profile: S.profile, lang: S.lang }).then(q => {
        if (q && q.route) { early = true; earlyLang = q.lang; const m = msgFromUI(q.ui, q.tools_used, ''); m._early = true; $('.cards', pend).innerHTML = cardsHTML(m); wire(pend); pend.scrollIntoView({ block: 'end', behavior: 'smooth' }); }
      }).catch(() => {});
      // 2) the AI half: it explains the result in a sentence or two
      const r = await api('/api/chat', { message: text, history, profile: S.profile, lang: S.lang });
      await quick;
      if (r.profile) S.profile = r.profile;
      if (r.lang) S.lastLang = r.lang;
      const ui = r.ui || {};
      if (ui.plan) { S.plan = ui.plan; updateBadge(); }
      const bm = msgFromUI(ui, r.tools_used, r.reply);
      S.messages.push(bm); save(); pend._m = bm;
      $('.slot', pend).innerHTML = md(r.reply);
      if (!early || (r.lang && r.lang !== earlyLang)) { $('.cards', pend).innerHTML = cardsHTML(bm); wire(pend); }
      pend.insertAdjacentHTML('beforeend', toolsRow(bm.tools, Lof(bm)));
      pend.scrollIntoView({ block: 'end', behavior: 'smooth' });
      if (r.mode === 'fallback') toast('The AI is busy right now, so this answer came from the built-in guide.');
    } catch (e) {
      const msg = e.name === 'AbortError' ? "That took too long. Please try again. Your plan and reminders still work." : (e.message || "I couldn't reach HomeCue's server. Please try again.");
      if (early) { $('.slot', pend).innerHTML = md(msg); } else { pend.remove(); pushBot(msg); }
    }
    busy = false; $('#send').disabled = false; if (!('ontouchstart' in window)) $('#msg').focus({ preventScroll: true });
  }
  $('#composer').addEventListener('submit', e => { e.preventDefault(); send($('#msg').value); });
  $$('#chips .chip, .sym').forEach(c => c.addEventListener('click', () => send(c.dataset.q)));

  // ------------------------------------------------------------ language and the mic (speech in, typed answers out)
  let rec = null, listening = false, transcribing = false;
  const PLACEHOLDER = $('#msg').placeholder;
  if (!['auto', 'en', 'hi'].includes(S.lang)) S.lang = 'auto';
  function paintLang() { $$('.lang-seg button').forEach(b => b.classList.toggle('on', b.dataset.lang === S.lang)); }
  $$('.lang-seg button').forEach(b => b.addEventListener('click', async () => { S.lang = b.dataset.lang; save(); paintLang(); if (S.profile.items.length) { await refreshPlan(); renderPlan(); } }));
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  async function toWav(blob) {   // any recording -> 16 kHz mono WAV, as base64
    const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC();
    const audio = await new Promise((res, rej) => ctx.decodeAudioData(blob_ab, res, rej)); ctx.close();
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * 16000)), 16000); const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start();
    const f = (await off.startRendering()).getChannelData(0); const dv = new DataView(new ArrayBuffer(44 + f.length * 2)); const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + f.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, f.length * 2, true);
    for (let i = 0; i < f.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, f[i])) * 0x7fff, true);
    return b64(new Uint8Array(dv.buffer));
  }
  let blob_ab = null;
  function micState(s) { const m = $('#mic'); m.classList.toggle('on', s === 'rec'); m.classList.toggle('busy', s === 'busy'); $('#msg').placeholder = s === 'rec' ? 'Listening… speak now' : s === 'busy' ? 'Understanding what you said…' : PLACEHOLDER; }
  $('#mic').addEventListener('click', async () => {
    if (transcribing) return;
    if (listening) { try { rec.stop(); } catch (e) { /* ignore */ } return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Voice needs a newer browser. You can type instead.'); return; }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast('Please allow the microphone so HomeCue can hear you.'); return; }
    const chunks = []; const mr = new MediaRecorder(stream); rec = mr; listening = true; micState('rec');
    const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); try { await ac.resume(); } catch (e) { /* ignore */ } const an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize); let heard = false; const t0 = Date.now(); let lastVoice = t0;
    const tick = setInterval(() => {   // stop by itself: 1.5 s of silence after speaking, 20 s at most, 7 s if nothing was said
      an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
      const now = Date.now(); if (Math.sqrt(sum / buf.length) > 0.03) { heard = true; lastVoice = now; }
      if ((heard && now - lastVoice > 1500) || now - t0 > 20000 || (!heard && now - t0 > 7000)) { try { mr.stop(); } catch (e) { /* ignore */ } }
    }, 100);
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      clearInterval(tick); stream.getTracks().forEach(t => t.stop()); try { ac.close(); } catch (e) { /* ignore */ } listening = false;
      if (!heard) { micState('idle'); toast("I didn't hear anything. Tap the mic and try again."); return; }
      transcribing = true; micState('busy');
      try {
        blob_ab = await new Blob(chunks, { type: mr.mimeType }).arrayBuffer();
        const r = await api('/api/transcribe', { audio: await toWav(), lang: S.lang });
        if (r.text) { $('#msg').value = r.text; transcribing = false; micState('idle'); await send(r.text); return; }
        toast("I couldn't make out the words. Please try again.");
      } catch (e) { toast(e.message && e.message.length < 120 ? e.message : 'I could not understand the audio. Please try again or type.'); }
      transcribing = false; micState('idle');
    };
    mr.start();
  });

  // ------------------------------------------------------------ "did that fix it?" and the booking summary
  function summaryText(d, L) {
    const when = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    return `${d.problem}\n${L.causes}: ${d.likely_causes.join(', ')}\n${L.safe}: ${d.safe_things_to_try_first.join('; ')}\n${L.no} (${when})${S.profile.city ? '\n' + S.profile.city : ''}`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fix]'); const c = e.target.closest('[data-copy]');
    const el = (b || c) && (b || c).closest('.msg'); const m = el && el._m; if (!m) return;
    const L = Lof(m);
    if (c) { const t = $('pre', el).textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(L.copied), () => toast('Select the text and copy it.')); return; }
    m.answered = true; save(); b.closest('.fixrow').remove();
    if (b.dataset.fix === 'yes') pushBot(L.yes_msg, { labels: m.labels });
    else { const d = m.diag; pushBot(L.no_msg, { labels: m.labels, links: d.service ? [d.service] : [], summary: summaryText(d, L) }); }
  });

  // ------------------------------------------------------------ opening and closing the HomeCue screen
  function openHC(tab) {
    $('#hc').hidden = false; document.body.classList.add('hc-open'); document.body.style.overflow = 'hidden';
    stopTeaser();
    showTab(tab || 'chat'); paintLang();
    if (location.hash !== '#homecue') history.pushState({ hc: 1 }, '', '#homecue');
  }
  function closeHC(fromPop) {
    $('#hc').hidden = true; document.body.classList.remove('hc-open'); document.body.style.overflow = '';
    if (!fromPop && location.hash === '#homecue') history.back();
  }
  window.addEventListener('popstate', () => { if (location.hash !== '#homecue' && !$('#hc').hidden) closeHC(true); });
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open-hc]'); if (o) { e.preventDefault(); openHC(o.id === 'strip' && !S.profile.items.length ? 'chat' : o.dataset.openHc); return; }
    const t = e.target.closest('[data-toast]'); if (t) toast(t.dataset.toast);
  });
  $('#hcBack').addEventListener('click', () => closeHC());
  $('#searchBar').addEventListener('click', () => { openHC('chat'); $('#msg').placeholder = 'What do you need help with at home?'; setTimeout(() => $('#msg').focus(), 250); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').hidden && !$('#hc').hidden) closeHC(); });

  // ------------------------------------------------------------ the sample booking on the concept home screen
  function refreshBooking() {
    const has = S.profile.items.some(i => i.id === 'ac'); const box = $('#recent');
    box.classList.toggle('done', has);
    const next = S.plan ? S.plan.items.find(i => i.item_id === 'ac' && i.kind === 'pro') : null;
    $('#rbLine').textContent = has ? `Added to HomeCue.${next ? ' Next AC service: ' + next.month + '.' : ''}` : "Happy with it? HomeCue can remind you before the next service, so you don't have to remember.";
    $('#rbBtn').textContent = has ? 'View plan' : 'Remind me';
  }
  $('#rbBtn').addEventListener('click', async () => {
    if (!S.profile.items.some(i => i.id === 'ac')) {
      S.profile.items.push({ id: 'ac', last_serviced: ymNow() }); S.profile.city = S.profile.city || 'Pune';
      save(); await refreshPlan(); refreshIntro(); toast('Added. HomeCue will remind you before the next AC service.');
    }
    openHC('plan');
  });

  // ------------------------------------------------------------ the teaser bubble beside the round button
  let tipTimers = [], tipShown = 0;
  const TIPS = ['Try HomeCue', 'Something wrong at home? Ask me', '\u0939\u093f\u0902\u0926\u0940 \u092e\u0947\u0902 \u092d\u0940 \u092a\u0942\u091b \u0938\u0915\u0924\u0947 \u0939\u0948\u0902', 'Plan your home care for the year', 'AC not cooling? Ask me', 'Never miss a home service',
    'Leaking tap? Tell me what you see', 'What does your home need next?', '\u092c\u094b\u0932\u0915\u0930 \u092d\u0940 \u092a\u0942\u091b \u0938\u0915\u0924\u0947 \u0939\u0948\u0902', 'Ask me, in English or Hindi'];
  const tipOrder = TIPS.map((t, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  function tipLine() {
    const n = S.plan ? S.plan.items.filter(i => i.kind === 'pro' && (i.status === 'overdue' || i.status === 'no_record')).length : 0;
    if (n && tipShown === 0) { tipShown++; return `${n} job${n > 1 ? 's' : ''} for your home. Take a look`; }
    return TIPS[tipOrder[(tipShown++) % TIPS.length]];
  }
  function showTip() { if (!$('#hc').hidden || sessionStorage.getItem('homecue.tipoff')) return; $('#tipText').textContent = tipLine(); $('#fabTip').hidden = false; tipTimers.push(setTimeout(() => { $('#fabTip').hidden = true; }, 6500)); }
  function startTeaser() { try { if (sessionStorage.getItem('homecue.tipoff')) return; } catch (e) { return; } [6000, 22000, 46000].forEach(t => tipTimers.push(setTimeout(showTip, t))); }
  function stopTeaser() { tipTimers.forEach(clearTimeout); tipTimers = []; $('#fabTip').hidden = true; }
  $('#tipGo').addEventListener('click', () => openHC('chat'));
  $('#tipX').addEventListener('click', () => { stopTeaser(); try { sessionStorage.setItem('homecue.tipoff', '1'); } catch (e) { /* ignore */ } });

  // ------------------------------------------------------------ boot
  (async function boot() {
    S.messages.forEach(addMsgEl); refreshIntro(); updateBadge(); refreshBooking(); paintLang();
    startTeaser();
    if (location.hash === '#homecue') openHC('chat');
    try { const c = await api('/api/catalog'); if (c.items && c.items.length) catalog = c.items; } catch (e) { /* keep built-in list */ }
    if (S.profile.items.length && !S.plan) refreshPlan();
    // Local testing only (never runs on the live site): ?script=[{"profile":{...}},{"send":"..."},{"tab":"plan"}]
    if (['localhost', '127.0.0.1'].includes(location.hostname)) {
      const raw = new URLSearchParams(location.search).get('script');
      if (raw) {
        try {
          for (const step of JSON.parse(raw)) {
            if (step.profile) { S.profile = step.profile; save(); await refreshPlan(); refreshIntro(); }
            if (step.send) { if ($('#hc').hidden) openHC('chat'); await send(step.send); }
            if (step.open) openHC(step.open);
            if (step.close) closeHC();
            if (step.tab) showTab(step.tab);
            if (step.sheet) openSheet();
            if (step.mic) $('#mic').click();
            if (step.wait) await new Promise(r => setTimeout(r, step.wait));
          }
        } catch (e) { console.error(e); }
      }
    }
  })();
})();
