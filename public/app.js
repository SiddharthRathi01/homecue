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
  let S = { profile: { items: [], city: null, home_type: null }, messages: [], plan: null, filter: 'all' };
  try { const raw = JSON.parse(localStorage.getItem(LS) || 'null'); if (raw && raw.profile) S = Object.assign(S, raw); } catch (e) { /* start fresh */ }
  const save = () => { try { localStorage.setItem(LS, JSON.stringify({ profile: S.profile, messages: S.messages.slice(-30), plan: S.plan, filter: S.filter })); } catch (e) { /* storage full or blocked */ } };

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
    try { S.plan = await api('/api/plan', { profile: S.profile }); save(); } catch (e) { toast('Could not update the plan. Please check your connection.'); }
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
  function homeStatus(id) {
    const its = (S.plan ? S.plan.items : []).filter(i => i.item_id === id && i.kind === 'pro');
    if (!its.length) return '';
    const urgent = its.find(i => i.status === 'overdue' || i.status === 'no_record');
    if (urgent) return `<span class="ht-st ${urgent.status === 'overdue' ? 'now' : 'warn'}">${urgent.status === 'overdue' ? 'Due now' : 'Worth doing now'}</span>`;
    return `<span class="ht-st">Next service ${esc(its[0].month)}</span>`;
  }
  function renderHome() {
    const el = $('#homeList'); const max = ymNow();
    el.innerHTML = S.profile.items.map(i => `<div class="ht"><button class="rm" data-rm="${esc(i.id)}" aria-label="Remove ${esc(labelOf(i.id))}">&times;</button>
      <span class="ht-ic">${icon(i.id)}</span><b>${esc(labelOf(i.id))}</b>${homeStatus(i.id)}
      <label>Last serviced<input type="month" max="${max}" value="${esc(i.last_serviced || '')}" data-ls="${esc(i.id)}"></label></div>`).join('')
      + `<button class="ht add" type="button" data-open-setup><span class="plus">+</span>Add or change what your home has</button>`;
    $('#homeMeta').textContent = (S.profile.city ? 'City: ' + S.profile.city : '') + (S.profile.home_type ? ' · ' + S.profile.home_type : '');
    $$('[data-ls]', el).forEach(inp => inp.addEventListener('change', async () => { const it = S.profile.items.find(x => x.id === inp.dataset.ls); if (it) { it.last_serviced = inp.value || null; save(); await refreshPlan(); renderHome(); toast('Plan updated.'); } }));
    $$('[data-rm]', el).forEach(b => b.addEventListener('click', async () => { S.profile.items = S.profile.items.filter(x => x.id !== b.dataset.rm); save(); await refreshPlan(); renderHome(); toast('Removed.'); }));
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
  function toolsRow(tools) {
    if (!tools || !tools.length) return '';
    return '<div class="tools"><span>Checked with:</span>' + tools.map((t, i) => `${i ? '<span class="arrow">&rarr;</span>' : ''}<span class="tool ${t.forced ? 'safe' : ''}" title="${esc(t.note || '')}"><svg class="ico"><use href="#i-check"/></svg>${esc(t.forced ? 'Safety check' : (TOOL_LABEL[t.name] || t.name))}</span>`).join('') + '</div>';
  }
  function diagCard(d) {
    if (!d || !d.matched) return '';
    const safety = d.safety_issue || d.recommendation === 'safety_first';
    const svc = d.service && d.recommendation !== 'safety_first' ? `<a class="svc" href="${esc(d.service.url)}" target="_blank" rel="noopener noreferrer">${d.recommendation === 'try_first_no_booking_needed_yet' ? 'If it continues: ' : ''}${esc(d.service.name)} on Urban Company &#8599;</a>${d.service.note ? `<p class="svc-note">${esc(d.service.note)}</p>` : ''}` : '';
    const extra = d.service_note ? `<p class="svc-note">${esc(d.service_note)}</p>` : '';
    const nobook = d.recommendation === 'try_first_no_booking_needed_yet' ? '<p class="svc-note">No booking needed yet. Try the steps first.</p>' : '';
    return `<div class="diag ${safety ? 'safety' : ''}"><div><span class="badge ${esc(d.urgency)}">${esc(URG[d.urgency] || d.urgency)}</span> <h3>${esc(d.problem)}</h3></div>
      <div><p class="lbl">Likely causes</p><p>${esc(d.likely_causes.join(', '))}</p></div>
      <div><p class="lbl">${safety ? 'Do this now' : 'Safe things to try first'}</p><ul>${d.safe_things_to_try_first.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><p class="lbl">When to call a professional</p><p>${esc(d.call_a_professional_when)}</p></div>${nobook}${svc}${extra}</div>`;
  }
  function linkBtns(links, skipUrl) {
    return (links || []).filter(l => l.url !== skipUrl && UC.test(l.url)).map(l => `<a class="svc" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)} on Urban Company &#8599;</a>${l.note ? `<p class="svc-note">${esc(l.note)}</p>` : ''}`).join('');
  }
  function cardsHTML(m) {
    const d = m.diag; const dUrl = d && d.service ? d.service.url : '';
    return diagCard(d) + linkBtns(m.links, dUrl)
      + (m.plan ? '<button class="btn" data-go="plan">View my plan</button>' : '')
      + (m.ics ? '<button class="btn primary" data-ics-all>Save reminders to my calendar</button>' : '');
  }
  function botHTML(m) { return '<div class="slot">' + (m.content ? md(m.content) : '') + '</div><div class="cards">' + cardsHTML(m) + '</div>' + toolsRow(m.tools); }
  function wire(el) {
    $$('[data-go]', el).forEach(b => b.addEventListener('click', () => showTab(b.dataset.go)));
    $$('[data-ics-all]', el).forEach(b => b.addEventListener('click', () => downloadICS(S.plan ? S.plan.items : [], 'homecue-reminders.ics')));
  }
  function addMsgEl(m) {
    const el = document.createElement('div'); el.className = 'msg ' + (m.role === 'user' ? 'user' : 'bot');
    if (m.role === 'user') el.textContent = m.content; else el.innerHTML = botHTML(m);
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
  const msgFromUI = (ui, tools, content) => ({ role: 'bot', content, tools: tools || [], diag: (ui && ui.diagnosis) || null, links: (ui && ui.links) || [], ics: !!(ui && ui.reminders), plan: !!(ui && ui.plan) && !(ui && ui.diagnosis) });
  async function send(text) {
    text = (text || '').trim(); if (!text || busy) return;
    busy = true; $('#send').disabled = true; $('#msg').value = '';
    const um = { role: 'user', content: text }; S.messages.push(um); addMsgEl(um); refreshIntro(); showTab('chat');
    const pend = document.createElement('div'); pend.className = 'msg bot';
    pend.innerHTML = '<div class="slot"><span class="typing" aria-label="HomeCue is thinking"><i></i><i></i><i></i></span></div><div class="cards"></div>';
    log.appendChild(pend); pend.scrollIntoView({ block: 'end', behavior: 'smooth' });
    let early = false;
    try {
      const history = S.messages.slice(0, -1).slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
      // 1) the instant half: the fixed-rule tools run in code and the card appears straight away
      const quick = api('/api/lookup', { message: text, profile: S.profile }).then(q => {
        if (q && q.route) { early = true; const m = msgFromUI(q.ui, q.tools_used, ''); $('.cards', pend).innerHTML = cardsHTML(m); wire(pend); pend.scrollIntoView({ block: 'end', behavior: 'smooth' }); }
      }).catch(() => {});
      // 2) the AI half: it explains the result in a sentence or two
      const r = await api('/api/chat', { message: text, history, profile: S.profile });
      await quick;
      if (r.profile) S.profile = r.profile;
      const ui = r.ui || {};
      if (ui.plan) { S.plan = ui.plan; updateBadge(); }
      const bm = msgFromUI(ui, r.tools_used, r.reply);
      S.messages.push(bm); save();
      $('.slot', pend).innerHTML = md(r.reply);
      if (!early) { $('.cards', pend).innerHTML = cardsHTML(bm); wire(pend); }
      pend.insertAdjacentHTML('beforeend', toolsRow(bm.tools));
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

  // ------------------------------------------------------------ opening and closing the HomeCue screen
  function openHC(tab) {
    $('#hc').hidden = false; document.body.classList.add('hc-open'); document.body.style.overflow = 'hidden';
    $('#fabTip').hidden = true; try { localStorage.setItem('homecue.tip', '1'); } catch (e) { /* ignore */ }
    showTab(tab || 'chat');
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

  // ------------------------------------------------------------ boot
  (async function boot() {
    S.messages.forEach(addMsgEl); refreshIntro(); updateBadge(); refreshBooking();
    try { if (!localStorage.getItem('homecue.tip')) setTimeout(() => { if ($('#hc').hidden) { $('#fabTip').hidden = false; setTimeout(() => { $('#fabTip').hidden = true; }, 7000); } }, 1200); } catch (e) { /* ignore */ }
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
            if (step.wait) await new Promise(r => setTimeout(r, step.wait));
          }
        } catch (e) { console.error(e); }
      }
    }
  })();
})();
