(() => {
  'use strict';
  const LS = 'homecue.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const TOOL_LABEL = { save_home_profile: 'Home profile', build_care_plan: 'Plan builder', diagnose_problem: 'Problem helper', find_service: 'Service matcher', create_reminders: 'Calendar file' };
  const URG = { now: 'Act now', soon: 'Soon', can_wait: 'Can wait' };
  const STATUS = { overdue: 'Due now', no_record: 'No record: worth doing', scheduled: 'Scheduled' };
  const PIC = { ac: 'p-ac', geyser: 'p-geyser', ro: 'p-ro', washing_machine: 'p-washer', refrigerator: 'p-fridge', chimney: 'p-chimney', water_tank: 'p-tank', walls: 'p-roller', air_cooler: 'p-cooler', gas_stove: 'p-stove', sofa: 'p-sofa', carpenter: 'p-drill', electrical: 'p-spark', plumbing: 'p-tap', pest: 'p-bug', cleaning: 'p-spray' };
  const icon = id => `<svg class="pic"><use href="#${PIC[id] || 'p-spray'}"/></svg>`;
  const wide = () => window.matchMedia('(min-width: 900px)').matches;
  const ymNow = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  let catalog = [
    { id: 'ac', label: 'Air conditioner' }, { id: 'geyser', label: 'Geyser (water heater)' }, { id: 'ro', label: 'Water purifier (RO)' },
    { id: 'washing_machine', label: 'Washing machine' }, { id: 'refrigerator', label: 'Refrigerator' }, { id: 'chimney', label: 'Kitchen chimney' },
    { id: 'water_tank', label: 'Overhead water tank' }, { id: 'walls', label: 'Wall paint' }];

  try { if (new URLSearchParams(location.search).get('reset') === '1') { localStorage.removeItem(LS); localStorage.removeItem('homecue.tip'); history.replaceState(null, '', location.pathname); localStorage.removeItem('homecue.welcome'); } } catch (e) { /* ignore */ }
  // ------------------------------------------------------------ state
  let S = { profile: { items: [], city: null, home_type: null, traits: [], used: [] }, messages: [], plan: null, filter: 'all', lang: 'auto', lastLang: 'en' };
  try { const raw = JSON.parse(localStorage.getItem(LS) || 'null'); if (raw && raw.profile) S = Object.assign(S, raw); } catch (e) { /* start fresh */ }
  const fixProfile = () => { S.profile.items = S.profile.items || []; S.profile.traits = S.profile.traits || []; S.profile.used = S.profile.used || []; };
  fixProfile();
  const hasHome = () => !!(S.profile.items.length || S.profile.traits.length || S.profile.used.length);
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

  const EN_L = { causes: 'Likely causes', safe: 'Safe things to try first', now: 'Do this now', pro: 'When to call a professional', now_b: 'Act now', soon: 'Soon', can_wait: 'Can wait', nobook: 'No booking needed yet. Try the steps first.', ifcont: 'If it continues: ', onuc: ' on Urban Company', checked: 'Checked with:', fixed: 'Did that fix it?', tried: 'tried', alldone: 'You have tried every safe step. If it still is not working, a professional is the next step.', yes: 'Yes, fixed', no: 'Still not working', summary: 'Copy a summary for the booking', copied: 'Summary copied', yes_msg: "Glad that fixed it. If it comes back, I'm here.", no_msg: 'Okay.' };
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
  const dueNow = () => (S.plan && S.plan.summary ? S.plan.summary.due_now : 0);
  function updateBadge() {
    const n = dueNow();
    const bd = $('#planCount'); bd.hidden = !n; bd.textContent = n;
    const f = $('#fabBadge'); f.hidden = !n; f.textContent = n;
    renderBrief();
  }
  function renderBrief() {
    const box = $('#brief'); const items = S.plan && S.plan.soon ? S.plan.soon.slice(0, 3) : [];
    if (!S.profile.items.length || !items.length) { box.hidden = true; return; }
    box.innerHTML = '<h3>Coming up for your home</h3>' + items.map(i => `<div class="brief-row"><span class="bi">${icon(i.item_id)}</span><span>${esc(i.title)}<small>${esc(i.month)}${i.item && i.item !== 'Your home' ? ' \u00b7 ' + esc(i.item) : ''}</small></span></div>`).join('')
      + '<button class="btn sm" type="button" data-go-plan>See my full plan</button>';
    $('[data-go-plan]', box).addEventListener('click', () => showTab('plan'));
    refreshIntro();
  }
  function renderPlan() {
    const has = S.plan && S.plan.items;
    $('#planEmpty').hidden = hasHome(); $('#planBody').hidden = !hasHome() || !has; $('#planSkel').hidden = !(hasHome() && !has);
    if (!hasHome() || !has) return;
    const sm = S.plan.summary;
    $('#stDue').textContent = sm.due_now; $('#stPro').textContent = sm.soon; $('#stDiy').textContent = sm.unknown;
    renderRibbon();
    const soon = S.plan.soon || []; $('#soonBox').hidden = !soon.length; $('#soonList').innerHTML = soon.map(miniCard).join('');
    const ex = S.plan.explore || []; $('#exploreBox').hidden = !ex.length; $('#exploreList').innerHTML = ex.map(exploreCard).join('');
    $$('.segbtn').forEach(b => b.classList.toggle('on', b.dataset.filter === S.filter));
    const items = S.plan.items.filter(i => S.filter === 'all' || i.kind === S.filter);
    const groups = {}; items.forEach(i => { (groups[i.month] = groups[i.month] || []).push(i); });
    $('#planList').innerHTML = Object.keys(groups).map(m => `<div class="month" data-m="${esc(m)}"><h3>${esc(m)}</h3><div class="tasks">${groups[m].map(taskCard).join('')}</div></div>`).join('') || '<p class="muted">Nothing in this view.</p>';
    $$('#planList [data-ics], #soonList [data-ics]').forEach(b => b.addEventListener('click', () => { const it = [...S.plan.items, ...(S.plan.soon || [])].find(x => x.id === b.dataset.ics); if (it) downloadICS([it], 'homecue-' + it.task_id + '.ics'); }));
  }
  function miniCard(i) {
    const svc = i.service ? `<div class="actions"><a class="btn primary" href="${esc(i.service.url)}" target="_blank" rel="noopener noreferrer">See it on Urban Company &#8599;</a></div>` : '';
    return `<article class="task mini ${i.kind}"><span class="tk-ic">${icon(i.item_id)}</span><div class="tk-body">
      <div class="tk-top"><h4>${esc(i.title)}</h4>${statusChip(i)}</div>
      <details><summary>What and why</summary><p>${esc(i.detail)}</p><p class="why">Why: ${esc(i.basis)}</p></details>${svc}</div></article>`;
  }
  // the year at a glance: one cell per month, a dot per job (filled = a professional, hollow = do it yourself)
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const SEASON = m => (m === 11 || m <= 1) ? 'Winter' : m <= 4 ? 'Summer' : m <= 8 ? 'Monsoon' : 'Festive';
  function renderRibbon() {
    const box = $('#ribbon'); const items = (S.plan && S.plan.items) || []; const now = new Date(); const cells = []; const bands = [];
    for (let k = 0; k < 12; k++) {
      const d = new Date(now.getFullYear(), now.getMonth() + k, 1); const key = MON[d.getMonth()] + ' ' + d.getFullYear(); const mine = items.filter(i => i.month === key);
      const pro = mine.filter(i => i.kind === 'pro').length, diy = mine.length - pro; const dots = [];
      for (let j = 0; j < Math.min(pro, 3); j++) dots.push('<i class="dot pro"></i>'); for (let j = 0; j < Math.min(diy, 3); j++) dots.push('<i class="dot diy"></i>');
      cells.push(`<button type="button" class="rib-m ${k === 0 ? 'now' : ''} ${mine.length ? '' : 'none'}" data-m="${esc(key)}" aria-label="${esc(key)}: ${mine.length} job${mine.length === 1 ? '' : 's'}"><span class="mn">${MON[d.getMonth()]}</span><span class="dots">${dots.join('') || '<i class="dot none"></i>'}</span></button>`);
      const sn = SEASON(d.getMonth()); if (bands.length && bands[bands.length - 1][0] === sn) bands[bands.length - 1][1]++; else bands.push([sn, 1]);
    }
    box.innerHTML = '<p class="rib-t">Your year at a glance</p><div class="rib-scroll"><div class="rib-in"><div class="rib-band">' + bands.map(([n, c]) => `<span style="flex:${c}">${n}</span>`).join('') + '</div><div class="rib-months">' + cells.join('') + '</div></div></div>'
      + '<p class="rib-key"><i class="dot pro"></i> a professional &nbsp; <i class="dot diy"></i> do it yourself</p>';
  }
  $('#ribbon').addEventListener('click', e => {
    const b = e.target.closest('.rib-m'); if (!b) return;
    if (b.classList.contains('none')) { toast('Nothing planned for ' + b.dataset.m.split(' ')[0] + '.'); return; }
    S.filter = 'all'; save(); const fp = $('#fullPlan'); fp.open = true; renderPlan();
    const t = $$('#planList .month').find(x => x.dataset.m === b.dataset.m); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function exploreCard(e) {
    return `<a class="task mini row" href="${esc(e.service.url)}" target="_blank" rel="noopener noreferrer"><span class="tk-ic">${icon(e.icon)}</span><div class="tk-body">
      <h4>${esc(e.title)}</h4><p class="what-s">${esc(e.what)}</p>${e.because ? `<p class="because">${esc(e.because)}</p>` : ''}</div><span class="go" aria-hidden="true">&#8599;</span></a>`;
  }
  const everyText = n => ({ 2: 'every 2 months', 3: 'every 3 months', 6: 'every 6 months', 12: 'every year', 24: 'every 2 years', 60: 'every 5 years' }[n] || (n ? `every ${n} months` : ''));
  function statusChip(i) {
    if (i.status === 'overdue') return '<span class="due overdue">Due now</span>';
    if (i.status === 'no_record') return `<span class="due no_record">Typical: ${esc(everyText(i.every_months))}</span>`;
    if (i.status === 'season') return `<span class="due season">${esc(i.month)}</span>`;
    return '';
  }
  function gcalUrl(i) {
    const d = i.due.replace(/-/g, ''); const e = new Date(i.due + 'T00:00:00'); e.setDate(e.getDate() + 1);
    const d2 = e.getFullYear() + String(e.getMonth() + 1).padStart(2, '0') + String(e.getDate()).padStart(2, '0');
    const svc = i.service ? 'Book it yourself on Urban Company: ' + i.service.url : '';
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('HomeCue: ' + i.title + ' (' + i.item + ')') + '&dates=' + d + '/' + d2 + '&details=' + encodeURIComponent(i.detail + (svc ? ' ' + svc : ''));
  }
  function taskCard(i) {
    const svc = i.service ? `<a class="btn primary" href="${esc(i.service.url)}" target="_blank" rel="noopener noreferrer">See it on Urban Company &#8599;</a>` : '';
    const note = i.service && i.service.note ? `<p class="why">${esc(i.service.note)}</p>` : '';
    const cal = `<details class="calmenu"><summary class="btn">Add to calendar</summary><div class="calpop"><a href="${esc(gcalUrl(i))}" target="_blank" rel="noopener noreferrer">Google Calendar<small>Opens it ready to save</small></a><button type="button" data-ics="${esc(i.id)}">Apple or Outlook<small>Saves a small calendar file</small></button></div></details>`;
    const date = i.status === 'no_record' ? '<button class="btn" type="button" data-open-hc="home">I know when it was done</button>' : '';
    return `<article class="task ${i.kind}"><span class="tk-ic">${icon(i.item_id)}</span><div class="tk-body">
      <div class="tk-top"><h4>${esc(i.title)}</h4>${statusChip(i)}</div>
      <p class="tk-sub"><span>${esc(i.item)}</span><span class="who ${i.kind}">${i.kind === 'pro' ? 'Professional' : 'Do it yourself'}</span></p>
      <details><summary>What and why</summary><p>${esc(i.detail)}</p><p class="why">Why: ${esc(i.basis)}</p>${note}</details>
      <div class="actions">${svc}${cal}${date}</div></div></article>`;
  }
  $$('.segbtn').forEach(b => b.addEventListener('click', () => { S.filter = b.dataset.filter; save(); renderPlan(); }));
  // one Google Calendar button per reminder (Google's link adds one event at a time); the file stays as the other choice
  function openCalSheet() {
    const items = S.plan && S.plan.items ? S.plan.items : [];
    if (!items.length) { toast('Nothing to save yet. Set up your home first.'); return; }
    $('#calList').innerHTML = items.map(i => `<div class="calrow"><span><b>${esc(i.title)}</b><small>${esc(i.month)}${i.item ? ' \u00b7 ' + esc(i.item) : ''}</small></span><a class="btn sm" href="${esc(gcalUrl(i))}" target="_blank" rel="noopener noreferrer">Google Calendar</a></div>`).join('');
    $('#calSheet').hidden = false;
    const card = $('#calSheet .sheet-card'); card.setAttribute('tabindex', '-1'); card.scrollTop = 0; card.focus({ preventScroll: true });
  }
  function closeCalSheet() { $('#calSheet').hidden = true; }
  $('#icsAll').addEventListener('click', openCalSheet);
  $('#closeCal').addEventListener('click', closeCalSheet);
  $('#calSheet').addEventListener('click', e => {
    if (e.target.id === 'calSheet') closeCalSheet();
    const a = e.target.closest('.calrow a');
    if (a) { a.textContent = 'Opened \u2713'; a.classList.add('done'); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCalSheet(); });
  $('#calFile').addEventListener('click', () => { downloadICS(S.plan ? S.plan.items : [], 'homecue-reminders.ics'); closeCalSheet(); });

  // ------------------------------------------------------------ my home
  function unitState(idx) {
    const its = (S.plan ? S.plan.items : []).filter(i => i.kind === 'pro' && (i.units || []).includes(idx));
    if (!its.length) return { cls: '', text: 'On track' };
    if (its.some(i => i.status === 'overdue')) return { cls: 'now', text: 'Due now' };
    if (its.some(i => i.status === 'no_record')) return { cls: 'unk', text: 'Date not known' };
    return { cls: '', text: 'Next service ' + its[0].month };
  }
  const TRAIT_CHIPS = [['flat', 'Flat'], ['house', 'Independent house'], ['balcony', 'Balcony'], ['pets', 'Pets'], ['kids', 'Young kids'], ['tank', 'Overhead water tank']];
  const USED_CHIPS = [['plumbing', 'Plumbers'], ['electrician', 'Electricians'], ['pest_control', 'Pest control'], ['home_cleaning', 'Full home cleaning'], ['bathroom_cleaning', 'Bathroom cleaning'], ['kitchen_cleaning', 'Kitchen cleaning'],
    ['sofa_cleaning', 'Sofa and carpet'], ['water_tank_cleaning', 'Water tank cleaning'], ['termite', 'Termite control'], ['carpenter', 'Carpenters'], ['furniture_assembly', 'Furniture assembly'], ['painting', 'Painting']];
  function paintChips() {
    $('#traitChips').innerHTML = TRAIT_CHIPS.map(([id, l]) => `<button type="button" class="tchip" data-trait="${id}" aria-pressed="${S.profile.traits.includes(id)}">${esc(l)}</button>`).join('');
    $('#usedChips').innerHTML = USED_CHIPS.map(([id, l]) => `<button type="button" class="tchip" data-usedchip="${id}" aria-pressed="${S.profile.used.includes(id)}">${esc(l)}</button>`).join('');
  }
  $('#homeGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-jump]'); if (!b) return; const c = $('.ucard[data-i="' + b.dataset.jump + '"]'); if (!c) return;
    c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
  });
  const popChip = sel => { const n = $(sel); if (n) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); } };
  let chipTimer;
  const chipSaved = () => { save(); clearTimeout(chipTimer); chipTimer = setTimeout(async () => { await refreshPlan(); }, 350); };
  $('#traitChips').addEventListener('click', e => {
    const b = e.target.closest('[data-trait]'); if (!b) return; const id = b.dataset.trait; const t = S.profile.traits;
    if (t.includes(id)) t.splice(t.indexOf(id), 1); else { t.push(id); const other = id === 'flat' ? 'house' : id === 'house' ? 'flat' : null; if (other && t.includes(other)) t.splice(t.indexOf(other), 1); }
    paintChips(); popChip('[data-trait="' + id + '"]'); chipSaved();
  });
  $('#usedChips').addEventListener('click', e => {
    const b = e.target.closest('[data-usedchip]'); if (!b) return; const id = b.dataset.usedchip; const u = S.profile.used;
    if (u.includes(id)) u.splice(u.indexOf(id), 1); else u.push(id);
    paintChips(); popChip('[data-usedchip="' + id + '"]'); chipSaved();
  });
  function renderHome() {
    paintChips();
    const max = ymNow(); const its = S.profile.items; const st = its.map((u, i) => unitState(i));
    const need = st.filter(x => x.cls === 'now').length;
    $('#homeSummary').innerHTML = its.length ? `<span class="dot ${need ? 'warn' : 'ok'}"></span>${its.length} item${its.length > 1 ? 's' : ''} at home &middot; ${need ? need + ' due now' : 'nothing is due now'}` : 'Nothing added yet. Tap the button below to add what your home has.';
    $('#homeList').innerHTML = its.map((u, i) => `<div class="ucard" data-i="${i}"><span class="ht-ic">${icon(u.id)}</span><div><b>${esc(labelOf(u.id))}</b>${u.room ? `<small>${esc(u.room)}</small>` : ''}<div class="st"><span class="ht-st ${st[i].cls}">${esc(st[i].text)}</span></div></div>
      <label>Last serviced<input type="month" max="${max}" value="${esc(u.last_serviced || '')}" data-lsx="${i}"></label><button class="rm" data-rmx="${i}" aria-label="Remove ${esc(labelOf(u.id))}">&times;</button></div>`).join('');
    $('#homeGrid').innerHTML = its.map((u, i) => `<button type="button" class="hg" data-jump="${i}" aria-label="${esc(labelOf(u.id))}, ${esc(st[i].text)}"><span class="hg-pic">${icon(u.id)}<i class="hg-dot ${st[i].cls || 'ok'}"></i></span><b>${esc(labelOf(u.id).replace(/ \(.*\)/, ''))}</b><small>${esc(u.room || st[i].text)}</small></button>`).join('');
    $('#homeMeta').textContent = (S.profile.city ? 'City: ' + S.profile.city : '') + (S.profile.home_type ? ' \u00b7 ' + S.profile.home_type : '');
    $$('[data-lsx]').forEach(inp => inp.addEventListener('change', async () => { const u = S.profile.items[+inp.dataset.lsx]; if (u) { u.last_serviced = inp.value || null; save(); await refreshPlan(); renderHome(); toast('Plan updated.'); } }));
    $$('[data-rmx]').forEach(b => b.addEventListener('click', async () => { S.profile.items.splice(+b.dataset.rmx, 1); save(); await refreshPlan(); renderHome(); toast('Removed.'); }));
  }

  // ------------------------------------------------------------ setup sheet
  const unitRow = u => `<div class="unit"><input class="room" type="text" maxlength="30" placeholder="Room (optional), e.g. Bedroom" value="${esc((u && u.room) || '')}" aria-label="Room"><input class="ls" type="month" max="${ymNow()}" value="${esc((u && u.last_serviced) || '')}" aria-label="Last serviced"><button type="button" class="u-rm" aria-label="Remove this one">&times;</button></div>`;
  function fillCities(c) {
    const opt = x => `<option>${esc(x.name)}</option>`;
    $('#city').innerHTML = '<option value="">Choose your city</option>' + (c && c.major ? `<optgroup label="Major cities">${c.major.map(opt).join('')}</optgroup><optgroup label="More cities and towns">${c.other.map(opt).join('')}</optgroup>` : ['Delhi NCR', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad'].map(n => `<option>${n}</option>`).join(''));
  }
  function openSheet() {
    const box = $('#itemChips');
    box.innerHTML = catalog.map(c => { const units = S.profile.items.filter(i => i.id === c.id); const on = units.length > 0;
      return `<div class="iitem ${on ? 'on' : ''}" data-id="${c.id}"><button type="button" class="tg" aria-pressed="${on}"><span class="nm">${icon(c.id)}<span>${esc(c.label)}</span></span><span class="tick">${on ? '&#10003;' : ''}</span></button>
        <div class="units">${units.map(unitRow).join('')}</div><button type="button" class="u-add">+ Add another ${esc(c.label.replace(/ \(.*\)/, '').toLowerCase())}</button></div>`; }).join('');
    $('#city').value = S.profile.city || ''; $('#homeType').value = S.profile.home_type || '';
    $('#sheet').hidden = false; $('.sheet-card').setAttribute('tabindex', '-1'); $('.sheet-card').focus({ preventScroll: true });
  }
  $('#itemChips').addEventListener('click', e => {
    const it = e.target.closest('.iitem'); if (!it) return;
    const tg = e.target.closest('.tg'), add = e.target.closest('.u-add'), rm = e.target.closest('.u-rm'); const units = $('.units', it);
    if (tg) { const on = !it.classList.contains('on'); it.classList.toggle('on', on); tg.setAttribute('aria-pressed', String(on)); $('.tick', tg).innerHTML = on ? '&#10003;' : ''; units.innerHTML = on ? unitRow(null) : ''; }
    else if (add) { units.insertAdjacentHTML('beforeend', unitRow(null)); const r = $$('.room', units); r[r.length - 1].focus(); }
    else if (rm) { rm.closest('.unit').remove(); }
  });
  function closeSheet() { $('#sheet').hidden = true; }
  $('#closeSheet').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
  ['#startSetup'].forEach(s => $(s).addEventListener('click', openSheet));
  document.addEventListener('click', e => { if (e.target.closest('[data-open-setup]')) openSheet(); });
  $('#buildPlan').addEventListener('click', async () => {
    const items = []; $$('.iitem.on').forEach(el => $$('.unit', el).forEach(u => items.push({ id: el.dataset.id, last_serviced: $('.ls', u).value || null, room: $('.room', u).value.trim() || null })));
    S.profile = Object.assign({}, S.profile, { items, city: $('#city').value || null, home_type: $('#homeType').value || null });
    const btn = $('#buildPlan'); btn.disabled = true; btn.textContent = 'Building…';
    await refreshPlan(); btn.disabled = false; btn.textContent = 'Build my plan'; closeSheet(); save(); refreshIntro();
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
      <div><p class="lbl">${esc(safety ? L.now : L.safe)}</p>${safety ? `<ul>${d.safe_things_to_try_first.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<ul class="steps" data-n="${d.safe_things_to_try_first.length}">${d.safe_things_to_try_first.map(x => `<li><label><input type="checkbox"><span>${esc(x)}</span></label></li>`).join('')}</ul><p class="prog" data-tried="${esc(L.tried || 'tried')}">0 / ${d.safe_things_to_try_first.length} ${esc(L.tried || 'tried')}</p><p class="alldone" hidden>${esc(L.alldone || EN_L.alldone)}</p>`}</div>
      <div><p class="lbl">${esc(L.pro)}</p><p>${esc(d.call_a_professional_when)}</p></div>${nobook}${svc}${extra}</div>`;
  }
  document.addEventListener('change', e => {
    const cb = e.target.closest('.steps input'); if (!cb) return; const ul = cb.closest('.steps'); const card = ul.parentElement;
    cb.closest('li').classList.toggle('done', cb.checked);
    const n = $$('input', ul).length, k = $$('input:checked', ul).length; const pg = $('.prog', card);
    pg.textContent = k + ' / ' + n + ' ' + pg.dataset.tried; $('.alldone', card).hidden = k < n;
  });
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
      + (m.ics ? '<button class="btn primary" data-ics-all>Add reminders to my calendar</button>' : '');
  }
  function botHTML(m) { return '<div class="cards">' + cardsHTML(m) + '</div><div class="slot">' + (m.content ? md(m.content) : '') + '</div>' + toolsRow(m.tools, Lof(m)); }
  function wire(el) {
    $$('[data-go]', el).forEach(b => b.addEventListener('click', () => showTab(b.dataset.go)));
    $$('[data-ics-all]', el).forEach(b => b.addEventListener('click', openCalSheet));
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
  function placeComposer() {   // before the first message the ask box sits under the greeting; after it, it docks at the bottom
    const foot = $('.chat-foot'); const talked = S.messages.length > 0;
    if (!talked && foot.parentElement.id !== 'intro') { $('#intro').insertBefore(foot, $('#symWrap')); foot.classList.add('top'); }
    if (talked && foot.parentElement.id !== 'view-chat') { $('#view-chat').appendChild(foot); foot.classList.remove('top'); }
  }
  function refreshIntro() {
    const talked = S.messages.length > 0, has = S.profile.items.length > 0;
    placeComposer(); renderChips();
    $('#intro').hidden = talked; $('#introHero').hidden = has; $('#symWrap').hidden = talked; $('#intro').classList.toggle('nohome', !has);
    $('#brief').hidden = !has || !S.plan || !S.plan.items.length;
  }

  let busy = false;
  const msgFromUI = (ui, tools, content) => ({ role: 'bot', content, labels: (ui && ui.labels) || null, tools: tools || [], diag: (ui && ui.diagnosis) || null, links: (ui && ui.links) || [], ics: !!(ui && ui.reminders), plan: !!(ui && ui.plan) && !(ui && ui.diagnosis) });
  async function send(text) {
    text = (text || '').trim(); if (!text || busy) return;
    busy = true; $('#send').disabled = true; $('#msg').value = '';
    const um = { role: 'user', content: text }; S.messages.push(um); addMsgEl(um); refreshIntro(); showTab('chat');
    const pend = document.createElement('div'); pend.className = 'msg bot';
    pend.innerHTML = '<div class="cards"></div><div class="slot"><span class="typing" aria-label="HomeCue is thinking"><i></i><i></i><i></i></span></div>';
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
      if (r.profile) { S.profile = r.profile; fixProfile(); }
      if (r.lang) S.lastLang = r.lang;
      const ui = r.ui || {};
      if (ui.plan) { S.plan = ui.plan; updateBadge(); }
      const bm = msgFromUI(ui, r.tools_used, r.reply);
      S.messages.push(bm); save(); pend._m = bm;
      $('.slot', pend).innerHTML = md(r.reply);
      { const c = $('.cards', pend); if (early) c.classList.add('norepeat'); c.innerHTML = cardsHTML(bm); wire(pend); }   // the final card adds the 'Did that fix it?' row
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
  $$('.sym').forEach(c => c.addEventListener('click', () => send(c.dataset.q)));
  // suggested questions: each one is a question the app answers well; they change with the language and with whether a home is saved
  const CHIPS = {
    en: { title: 'Try asking', setup: ['I have an AC, geyser and RO at home'], home: ['What should I do for my home this month?', 'Remind me when jobs are due'],
      any: ['How often should I service my AC?', 'Cockroaches keep coming back in my kitchen', 'Do you do sofa cleaning?', 'My washing machine is not draining water', 'My geyser makes a loud noise', 'Which Native water purifier should I buy?', 'There is a gas smell in the kitchen'] },
    hi: { title: '\य\े \प\ू\छ\क\र \द\े\ख\े\ं', setup: ['\म\े\र\े \घ\र \म\े\ं \ए\स\ी, \ग\ी\ज\़\र \औ\र \आ\र\ओ \ह\ै'],
      home: ['\इ\स \म\ह\ी\न\े \घ\र \म\े\ं \क\्\य\ा-\क\्\य\ा \क\र\व\ा\न\ा \च\ा\ह\ि\ए?'],
      any: ['\म\े\र\े \ए\स\ी \क\ी \स\र\्\व\ि\स \क\ि\त\न\ी \ब\ा\र \क\र\ा\न\ी \च\ा\ह\ि\ए?', '\म\े\र\ा \ए\स\ी \ठ\ं\ड\ा \न\ह\ी\ं \क\र \र\ह\ा',
        '\क\ि\च\न \म\े\ं \त\ि\ल\च\ट\्\ट\े \ब\ह\ु\त \ह\ो \ग\ए \ह\ै\ं', '\क\्\य\ा \आ\प \स\ो\फ\़\ा \क\्\ल\ी\न\ि\ं\ग \क\र\त\े \ह\ै\ं?',
        '\व\ॉ\श\ि\ं\ग \म\श\ी\न \म\े\ं \प\ा\न\ी \न\ह\ी\ं \न\ि\क\ल \र\ह\ा', '\ग\ी\ज\़\र \स\े \अ\ज\ी\ब \आ\व\ा\ज\़ \आ \र\ह\ी \ह\ै',
        '\र\स\ो\ई \म\े\ं \ग\ै\स \क\ी \ब\द\ब\ू \आ \र\ह\ी \ह\ै'] },
  };
  function renderChips() {
    const L = CHIPS[planLang() === 'hi' ? 'hi' : 'en']; const has = S.profile.items.length > 0;
    const list = has ? [...L.home, ...L.any] : [...L.setup, ...L.any, ...L.home];
    $('#chipsT').textContent = L.title;
    $('#chips').innerHTML = list.map(q => `<button class="chip" type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('');
  }
  $('#chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) send(c.dataset.q); });
  $('#moreSym').addEventListener('click', () => { const open = $('#moreSym').dataset.open !== '1'; $$('.sym.extra').forEach(b => { b.hidden = !open; }); $('#moreSym').dataset.open = open ? '1' : ''; $('#moreSym').textContent = open ? 'Show fewer' : 'See more problems'; });

  // ------------------------------------------------------------ language and the mic (speech in, typed answers out)
  let rec = null, listening = false, transcribing = false;
  const PLACEHOLDER = $('#msg').placeholder;
  if (!['auto', 'en', 'hi'].includes(S.lang)) S.lang = 'auto';
  function paintLang() { $$('.lang-seg button').forEach(b => b.classList.toggle('on', b.dataset.lang === S.lang)); }
  $$('.lang-seg button').forEach(b => b.addEventListener('click', async () => { S.lang = b.dataset.lang; save(); paintLang(); renderChips(); if (S.profile.items.length) { await refreshPlan(); renderPlan(); } }));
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
  function micState(s) { const m = $('#mic'); m.classList.toggle('on', s === 'rec'); m.classList.toggle('busy', s === 'busy'); const w = $('#wave'); w.hidden = s === 'idle'; w.classList.toggle('busy', s === 'busy'); if (s !== 'rec') w.style.removeProperty('--lvl'); $('#msg').placeholder = s === 'rec' ? 'Listening… tap mic when done' : s === 'busy' ? 'Understanding what you said…' : PLACEHOLDER; }
  $('#mic').addEventListener('click', async () => {
    if (transcribing) return;
    if (listening) { try { rec.stop(); } catch (e) { /* ignore */ } return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('Voice needs a newer browser. You can type instead.'); return; }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast('Please allow the microphone so HomeCue can hear you.'); return; }
    const chunks = []; const mr = new MediaRecorder(stream); rec = mr; listening = true; micState('rec');
    const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); try { await ac.resume(); } catch (e) { /* ignore */ } const an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize); let heard = false; const t0 = Date.now(); let lastVoice = t0;
    const tick = setInterval(() => {   // stop by itself: 1.1 s of silence after speaking, 20 s at most, 7 s if nothing was said
      an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
      const rms = Math.sqrt(sum / buf.length); $('#wave').style.setProperty('--lvl', Math.min(1, rms * 7).toFixed(2)); const now = Date.now(); if (rms > 0.03) { heard = true; lastVoice = now; }
      if ((heard && now - lastVoice > 1100) || now - t0 > 20000 || (!heard && now - t0 > 7000)) { try { mr.stop(); } catch (e) { /* ignore */ } }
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
  // ------------------------------------------------------------ first visit: three short screens
  const WSEEN = 'homecue.welcome'; let wi = 0;
  const wlSeen = () => { try { return localStorage.getItem(WSEEN) === '1'; } catch (e) { return true; } };
  function wlGo(n) {
    wi = n; $$('.wl-slide').forEach(x => { x.hidden = +x.dataset.i !== n; }); $$('.wl-dots i').forEach((d, k) => d.classList.toggle('on', k === n));
    $('#wlNext').textContent = n === 2 ? "Plan my home's care" : 'Next'; $('#wlSkip').hidden = n === 2;
  }
  function showWelcome() { wlGo(0); $('#welcome').hidden = false; }
  function endWelcome(setup) { $('#welcome').hidden = true; try { localStorage.setItem(WSEEN, '1'); } catch (e) { /* ignore */ } if (setup) openSheet(); }
  $('#wlNext').addEventListener('click', () => { if (wi < 2) wlGo(wi + 1); else endWelcome(true); });
  $('#wlSkip').addEventListener('click', () => endWelcome(false));
  const maybeWelcome = () => { if (!new URLSearchParams(location.search).has('script') && !wlSeen() && !S.profile.items.length && !S.messages.length) showWelcome(); };
  function openHC(tab) {
    $('#hc').hidden = false; document.body.classList.add('hc-open'); document.body.style.overflow = 'hidden';
    stopTeaser();
    showTab(tab || 'chat'); paintLang(); maybeWelcome();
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
    $('#rbBtn').textContent = has ? 'View plan' : 'Rate your service';
  }
  let stars = 0;
  const openOffer = () => { $('#offer').hidden = false; };
  const closeOffer = () => { $('#offer').hidden = true; };
  $('#rbBtn').addEventListener('click', () => { if (S.profile.items.some(i => i.id === 'ac')) openHC('plan'); else openOffer(); });
  $('#closeOffer').addEventListener('click', closeOffer); $('#offerNo').addEventListener('click', closeOffer);
  $('#offer').addEventListener('click', e => { if (e.target.id === 'offer') closeOffer(); });
  $$('#stars [data-star]').forEach(b => b.addEventListener('click', () => { stars = +b.dataset.star; $$('#stars [data-star]').forEach(x => x.classList.toggle('on', +x.dataset.star <= stars)); }));
  $('#offerYes').addEventListener('click', async () => {
    S.profile.items.push({ id: 'ac', last_serviced: ymNow(), room: null }); S.profile.city = S.profile.city || 'Pune';
    save(); closeOffer(); await refreshPlan(); refreshIntro(); openHC('plan'); toast('Done. Here is what is coming up in the next 3 months.');
  });

  // ------------------------------------------------------------ the teaser bubble beside the round button
  let tipTimers = [], tipShown = 0;
  const TIPS = ['Try HomeCue', 'Something wrong at home? Ask me', '\u0939\u093f\u0902\u0926\u0940 \u092e\u0947\u0902 \u092d\u0940 \u092a\u0942\u091b \u0938\u0915\u0924\u0947 \u0939\u0948\u0902', 'Plan your home care for the year', 'AC not cooling? Ask me', 'Never miss a home service',
    'Leaking tap? Tell me what you see', 'What does your home need next?', '\u092c\u094b\u0932\u0915\u0930 \u092d\u0940 \u092a\u0942\u091b \u0938\u0915\u0924\u0947 \u0939\u0948\u0902', 'Ask me, in English or Hindi'];
  const tipOrder = TIPS.map((t, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  function tipLine() {
    const n = dueNow();
    if (n && tipShown === 0) { tipShown++; return `${n} job${n > 1 ? 's' : ''} for your home. Take a look`; }
    return TIPS[tipOrder[(tipShown++) % TIPS.length]];
  }
  function showTip() { if (!$('#hc').hidden || sessionStorage.getItem('homecue.tipoff')) return; $('#tipText').textContent = tipLine(); $('#fabTip').hidden = false; tipTimers.push(setTimeout(() => { $('#fabTip').hidden = true; }, 3600)); }
  function startTeaser() { try { if (sessionStorage.getItem('homecue.tipoff')) return; } catch (e) { return; } tipTimers.push(setTimeout(function loop() { if (tipShown >= 16) return; showTip(); tipTimers.push(setTimeout(loop, 5000)); }, 2500)); }
  function stopTeaser() { tipTimers.forEach(clearTimeout); tipTimers = []; $('#fabTip').hidden = true; }
  $('#tipGo').addEventListener('click', () => openHC('chat'));
  $('#tipX').addEventListener('click', () => { stopTeaser(); try { sessionStorage.setItem('homecue.tipoff', '1'); } catch (e) { /* ignore */ } });

  fillCities(null); $('#acCity').innerHTML = $('#city').innerHTML;
  // ------------------------------------------------------------ Native and Account screens
  let nativeFacts = null;
  function showPane(name) {
    ['ucHome', 'nativeView', 'accountView'].forEach(id => { $('#' + id).hidden = id !== name; });
    $$('[data-pane]').forEach(b => b.classList.toggle('on', b.dataset.pane === name));
    window.scrollTo(0, 0); if (name === 'nativeView') renderNative(); if (name === 'accountView') renderAccount();
  }
  $$('[data-pane]').forEach(b => b.addEventListener('click', () => showPane(b.dataset.pane)));
  function renderNative() {
    if (!nativeFacts) return;
    const card = (m, pic) => `<a class="ncard" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer"><span class="nt"><svg class="pic"><use href="#${pic}"/></svg></span><span><b>${esc(m.listing_title.replace(/ \| Native.*$/, '').replace(/ — .*$/, ''))}</b><p>${esc(m.description)}</p><span class="go">See it on Urban Company &#8599;</span></span></a>`;
    $('#nativeRO').innerHTML = nativeFacts.models.map(m => card(m, 'p-ro')).join('');
    $('#nativeLocks').innerHTML = nativeFacts.smart_locks.map(m => card(m, 'p-lock')).join('');
  }
  function renderAccount() {
    $('#acCity').value = S.profile.city || ''; paintLang();
    const n = S.profile.items.length; $('#acHome').textContent = n ? `${n} item${n > 1 ? 's' : ''} saved` : 'Nothing added yet';
  }
  $('#acCity').addEventListener('change', async () => { S.profile.city = $('#acCity').value || null; save(); if (S.profile.items.length) await refreshPlan(); toast('City saved.'); });
  $('#acErase').addEventListener('click', () => { try { localStorage.removeItem(LS); } catch (e) { /* ignore */ } location.reload(); });

  // ------------------------------------------------------------ boot
  (async function boot() {
    S.messages.forEach(addMsgEl); refreshIntro(); updateBadge(); refreshBooking(); paintLang();
    startTeaser();
    if (location.hash === '#homecue') openHC('chat');
    try { const c = await api('/api/catalog'); if (c.items && c.items.length) catalog = c.items; if (c.cities) fillCities(c.cities); else fillCities(null); nativeFacts = c.native || null; $('#acCity').innerHTML = $('#city').innerHTML; renderAccount(); } catch (e) { /* keep built-in list */ }
    if (hasHome() && !S.plan) refreshPlan();
    // Local testing only (never runs on the live site): ?script=[{"profile":{...}},{"send":"..."},{"tab":"plan"}]
    if (['localhost', '127.0.0.1'].includes(location.hostname)) {
      const raw = new URLSearchParams(location.search).get('script');
      if (raw) {
        try {
          for (const step of JSON.parse(raw)) {
            if (step.profile) { S.profile = step.profile; fixProfile(); save(); await refreshPlan(); refreshIntro(); }
            if (step.send) { if ($('#hc').hidden) openHC('chat'); await send(step.send); }
            if (step.open) openHC(step.open);
            if (step.close) closeHC();
            if (step.tab) showTab(step.tab);
            if (step.sheet) openSheet();
            if (step.welcome) showWelcome();
            if (step.pane) showPane(step.pane);
            if (step.click) { const el = $(step.click); if (el) el.click(); }
            if (step.type) { const el = $(step.type[0]); if (el) el.value = step.type[1]; }
            if (step.mic) $('#mic').click();
            if (step.wait) await new Promise(r => setTimeout(r, step.wait));
          }
        } catch (e) { console.error(e); }
      }
    }
  })();
})();
