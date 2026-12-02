(() => {
  'use strict';
  const LS = 'homecue.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const TOOL_LABEL = { save_home_profile: 'Home profile', build_care_plan: 'Plan builder', diagnose_problem: 'Problem helper', find_service: 'Service matcher', create_reminders: 'Calendar file' };
  const URG = { now: 'Act now', soon: 'Soon', can_wait: 'Can wait' };
  const STATUS = { overdue: 'Due now', no_record: 'No record: worth doing', scheduled: 'Scheduled' };
  let catalog = [
    { id: 'ac', label: 'Air conditioner' }, { id: 'geyser', label: 'Geyser (water heater)' }, { id: 'ro', label: 'Water purifier (RO)' },
    { id: 'washing_machine', label: 'Washing machine' }, { id: 'refrigerator', label: 'Refrigerator' }, { id: 'chimney', label: 'Kitchen chimney' },
    { id: 'water_tank', label: 'Overhead water tank' }, { id: 'walls', label: 'Wall paint' }];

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
    updateBadge();
  }
  function updateBadge() {
    const items = S.plan ? S.plan.items : [];
    const due = items.filter(i => i.kind === 'pro' && (i.status === 'overdue' || i.status === 'no_record'));
    const n = due.length;
    const b = $('#planCount'); b.hidden = !n; b.textContent = n;
    const f = $('#fabBadge'); f.hidden = !n; f.textContent = n;
    const box = $('#yourHome');
    if (S.profile.items.length && items.length) {
      const next = items.filter(i => i.kind === 'pro')[0];
      $('#yhLine').textContent = (n ? `${n} job${n > 1 ? 's' : ''} worth doing now. ` : '') + (next ? `Next: ${next.title} (${next.month}).` : '');
      box.hidden = false;
    } else { box.hidden = true; }
  }
  function renderPlan() {
    const has = S.plan && S.profile.items.length >= 0 && S.plan.items;
    $('#planEmpty').hidden = !!(S.profile.items.length); $('#planBody').hidden = !S.profile.items.length || !has;
    if (!S.profile.items.length || !has) return;
    const sm = S.plan.summary;
    $('#planSummary').textContent = `${sm.pro_jobs} jobs for a professional and ${sm.diy} you can do yourself. ${sm.overdue_or_no_record ? sm.overdue_or_no_record + ' worth doing soon because there is no recent service on record.' : 'Nothing is overdue.'}`;
    $$('.segbtn').forEach(b => b.classList.toggle('on', b.dataset.filter === S.filter));
    const items = S.plan.items.filter(i => S.filter === 'all' || i.kind === S.filter);
    const groups = {}; items.forEach(i => { (groups[i.month] = groups[i.month] || []).push(i); });
    $('#planList').innerHTML = Object.keys(groups).map(m => `<div class="month"><h3>${esc(m)}</h3>${groups[m].map(taskCard).join('')}</div>`).join('') || '<p class="muted">Nothing in this view.</p>';
    $$('#planList [data-ics]').forEach(b => b.addEventListener('click', () => { const it = S.plan.items.find(x => x.id === b.dataset.ics); if (it) downloadICS([it], 'homecue-' + it.task_id + '.ics'); }));
  }
  function taskCard(i) {
    const svc = i.service ? `<a class="btn" href="${esc(i.service.url)}" target="_blank" rel="noopener noreferrer">Urban Company does this &#8599;</a>` : '';
    const note = i.service && i.service.note ? `<p class="why">${esc(i.service.note)}</p>` : '';
    return `<article class="task ${i.kind}"><div class="t1"><h4>${esc(i.title)}</h4><span class="badge ${i.kind}">${i.kind === 'pro' ? 'Professional' : 'Do it yourself'}</span></div>
      <div class="meta"><span>${esc(i.item)}</span><span class="badge ${esc(i.status)}">${esc(STATUS[i.status] || i.status)}</span></div>
      <p>${esc(i.detail)}</p><p class="why">Why: ${esc(i.basis)}</p>${note}
      <div class="actions">${svc}<button class="btn" data-ics="${esc(i.id)}">Add to calendar</button></div></article>`;
  }
  $$('.segbtn').forEach(b => b.addEventListener('click', () => { S.filter = b.dataset.filter; save(); renderPlan(); }));
  $('#icsAll').addEventListener('click', () => downloadICS(S.plan ? S.plan.items : [], 'homecue-reminders.ics'));

  // ------------------------------------------------------------ my home
  function renderHome() {
    const el = $('#homeList');
    if (!S.profile.items.length) { el.innerHTML = '<p class="muted">Nothing saved yet.</p>'; return; }
    const now = new Date(); const max = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    el.innerHTML = S.profile.items.map(i => `<div class="hitem"><b>${esc(labelOf(i.id))}</b>
      <label>Last serviced <input type="month" max="${max}" value="${esc(i.last_serviced || '')}" data-ls="${esc(i.id)}"></label>
      <button class="btn danger" data-rm="${esc(i.id)}" aria-label="Remove ${esc(labelOf(i.id))}">Remove</button></div>`).join('')
      + (S.profile.city ? `<p class="muted small">City: ${esc(S.profile.city)}${S.profile.home_type ? ' · ' + esc(S.profile.home_type) : ''}</p>` : '');
    $$('[data-ls]', el).forEach(inp => inp.addEventListener('change', async () => { const it = S.profile.items.find(x => x.id === inp.dataset.ls); if (it) { it.last_serviced = inp.value || null; save(); await refreshPlan(); toast('Plan updated.'); } }));
    $$('[data-rm]', el).forEach(b => b.addEventListener('click', async () => { S.profile.items = S.profile.items.filter(x => x.id !== b.dataset.rm); save(); await refreshPlan(); renderHome(); toast('Removed.'); }));
  }
  $('#resetAll').addEventListener('click', () => { if (confirm('Erase everything HomeCue saved in this browser?')) { localStorage.removeItem(LS); location.reload(); } });

  // ------------------------------------------------------------ setup sheet
  function openSheet() {
    const box = $('#itemChips'); const now = new Date(); const max = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    box.innerHTML = catalog.map(c => { const cur = S.profile.items.find(i => i.id === c.id);
      return `<div class="iitem ${cur ? 'on' : ''}" data-id="${c.id}"><button type="button" class="tg" aria-pressed="${!!cur}"><span>${esc(c.label)}</span><span class="tick">${cur ? '&#10003;' : ''}</span></button>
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
  $('#startProblem').addEventListener('click', () => { $('#msg').focus(); $('#msg').placeholder = 'e.g. my geyser is making noise'; });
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
    return '<div class="tools"><span>Agent used:</span>' + tools.map((t, i) => `${i ? '<span class="arrow">&rarr;</span>' : ''}<span class="tool ${t.forced ? 'safe' : ''}" title="${esc(t.note || '')}">${esc(t.forced ? 'Safety check' : (TOOL_LABEL[t.name] || t.name))}</span>`).join('') + '</div>';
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
  function botHTML(m) {
    const d = m.diag; const dUrl = d && d.service ? d.service.url : '';
    return md(m.content) + diagCard(d) + linkBtns(m.links, dUrl)
      + (m.plan ? '<button class="btn" data-go="plan">View my plan</button>' : '')
      + (m.ics ? '<button class="btn primary" data-ics-all>Save reminders to my calendar</button>' : '')
      + toolsRow(m.tools);
  }
  function addMsgEl(m) {
    const el = document.createElement('div'); el.className = 'msg ' + (m.role === 'user' ? 'user' : 'bot');
    if (m.role === 'user') el.textContent = m.content; else el.innerHTML = botHTML(m);
    log.appendChild(el);
    $$('[data-go]', el).forEach(b => b.addEventListener('click', () => showTab(b.dataset.go)));
    $$('[data-ics-all]', el).forEach(b => b.addEventListener('click', () => downloadICS(S.plan ? S.plan.items : [], 'homecue-reminders.ics')));
    el.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return el;
  }
  function pushBot(content, extra) { const m = Object.assign({ role: 'bot', content }, extra || {}); S.messages.push(m); save(); addMsgEl(m); refreshIntro(); }
  function refreshIntro() { $('#intro').hidden = S.messages.length > 0 || S.profile.items.length > 0; }

  let busy = false;
  async function send(text) {
    text = (text || '').trim(); if (!text || busy) return;
    busy = true; $('#send').disabled = true; $('#msg').value = '';
    const um = { role: 'user', content: text }; S.messages.push(um); addMsgEl(um); refreshIntro(); showTab('chat');
    const typing = document.createElement('div'); typing.className = 'msg bot'; typing.innerHTML = '<span class="typing" aria-label="HomeCue is thinking"><i></i><i></i><i></i></span>'; log.appendChild(typing); typing.scrollIntoView({ block: 'end', behavior: 'smooth' });
    try {
      const history = S.messages.slice(0, -1).slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
      const r = await api('/api/chat', { message: text, history, profile: S.profile });
      typing.remove();
      if (r.profile) S.profile = r.profile;
      const ui = r.ui || {};
      if (ui.plan) { S.plan = ui.plan; updateBadge(); }
      const bm = { role: 'bot', content: r.reply, tools: r.tools_used || [], diag: ui.diagnosis || null, links: ui.links || [], ics: !!ui.reminders, plan: !!ui.plan && !ui.diagnosis };
      S.messages.push(bm); save(); addMsgEl(bm);
      if (r.mode === 'fallback') toast('The AI is busy right now, so this answer came from the built-in guide.');
    } catch (e) {
      typing.remove();
      pushBot(e.name === 'AbortError' ? "That took too long. Please try again. Your plan and reminders still work." : (e.message || "I couldn't reach HomeCue's server. Please try again."));
    }
    busy = false; $('#send').disabled = false; $('#msg').focus({ preventScroll: true });
  }
  $('#composer').addEventListener('submit', e => { e.preventDefault(); send($('#msg').value); });
  $$('#chips .chip').forEach(c => c.addEventListener('click', () => send(c.dataset.q)));

  // ------------------------------------------------------------ opening and closing the HomeCue screen
  function openHC(tab) {
    $('#hc').hidden = false; document.body.style.overflow = 'hidden';
    $('#fabTip').hidden = true; try { localStorage.setItem('homecue.tip', '1'); } catch (e) { /* ignore */ }
    showTab(tab || 'chat');
    if (location.hash !== '#homecue') history.pushState({ hc: 1 }, '', '#homecue');
  }
  function closeHC(fromPop) {
    $('#hc').hidden = true; document.body.style.overflow = '';
    if (!fromPop && location.hash === '#homecue') history.back();
  }
  window.addEventListener('popstate', () => { if (location.hash !== '#homecue' && !$('#hc').hidden) closeHC(true); });
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open-hc]'); if (o) { e.preventDefault(); openHC(o.dataset.openHc); return; }
    const t = e.target.closest('[data-toast]'); if (t) toast(t.dataset.toast);
  });
  $('#hcBack').addEventListener('click', () => closeHC());
  $('#searchBar').addEventListener('click', () => { openHC('chat'); $('#msg').placeholder = 'What do you need help with at home?'; setTimeout(() => $('#msg').focus(), 250); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').hidden && !$('#hc').hidden) closeHC(); });

  // ------------------------------------------------------------ boot
  (async function boot() {
    S.messages.forEach(addMsgEl); refreshIntro(); updateBadge();
    try { if (!localStorage.getItem('homecue.tip')) setTimeout(() => { if ($('#hc').hidden) $('#fabTip').hidden = false; }, 1200); } catch (e) { /* ignore */ }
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
