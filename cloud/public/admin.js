// FILEJET Admin — control center for every FILEJET device
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtB = n => { n = +n || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']; let i = 0; while (n >= 1024 && i < 5) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) : n) + ' ' + u[i]; };
const fmtN = n => (+n || 0).toLocaleString('en-US');
const fmtD = t => t ? new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtMs = ms => { ms = +ms || 0; const s = ms / 1000; if (s < 60) return s.toFixed(s < 10 ? 1 : 0) + 's'; const m = Math.floor(s / 60); if (m < 60) return m + 'm ' + Math.round(s % 60) + 's'; return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; };
const ago = t => { if (!t) return '—'; const d = (Date.now() - t) / 1000; if (d < 45) return 'Just Now'; if (d < 3600) return Math.round(d / 60) + ' Min Ago'; if (d < 86400) return Math.round(d / 3600) + ' Hr Ago'; if (d < 86400 * 30) return Math.round(d / 86400) + ' Days Ago'; return new Date(t).toLocaleDateString('en-GB'); };
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 + '%' : '—';
const speed = (bytes, ms) => ms > 0 ? fmtB(bytes / (ms / 1000)) + '/s' : '—';
const flag = cc => cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : '🌐';
const REGION = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const country = cc => cc ? (REGION ? (() => { try { return REGION.of(cc); } catch { return cc; } })() : cc) : 'Unknown';
const PLAT = { windows: 'Windows', android: 'Android', web: 'Browser' };
const plat = p => PLAT[p] || (p ? p[0].toUpperCase() + p.slice(1) : 'Unknown');
const METHOD = { lan: 'Wi-Fi (Local)', global: 'Global (Direct)', relay: 'Cloud Relay', offline: 'Offline Hotspot', ip: 'Connect By IP', p2p: 'Phone To Phone' };
const method = m => METHOD[m] || (m || 'Unknown');
const COLORS = ['#1F6FFF', '#4FB8FF', '#14A37F', '#F5A524', '#8B5CF6', '#E5484D', '#0B1A4A', '#A8C8FF'];
const devName = d => esc(d.label || d.name || d.dname || d.dlabel || (d.id || d.device || '').slice(0, 8));

// ------------------------------------------------------------ api
async function api(path, opt = {}) {
  const r = await fetch('/api/admin/' + path, { method: opt.method || (opt.body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-FJ': '1' }, body: opt.body ? JSON.stringify(opt.body) : undefined, credentials: 'same-origin' });
  let d = null; try { d = await r.json(); } catch {}
  if (r.status === 401 && !opt.auth) { showAuth(false); throw new Error('Please Sign In'); }
  if (!r.ok) throw new Error((d && d.error) || 'Request Failed (' + r.status + ')');
  return d;
}
function toast(t, bad) { const el = document.createElement('div'); el.className = 'toast' + (bad ? ' bad' : ''); el.textContent = t; $('#toasts').appendChild(el); setTimeout(() => el.remove(), 3600); }
const act = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast(e.message, true); throw e; } };

// ------------------------------------------------------------ auth
let SETUP_KEY = new URLSearchParams(location.hash.slice(1)).get('setup');
async function boot() {
  let st; try { st = await api('state', { auth: true }); } catch (e) { document.body.innerHTML = '<div class="empty">Could Not Reach The Server. Refresh To Try Again.</div>'; return; }
  if (st.authed) { $('#who').textContent = st.email || ''; startApp(); }
  else showAuth(st.setup, st.setupReady);
}
function showAuth(setup, ready) {
  $('#app').hidden = true; $('#auth').hidden = false;
  $('#authTitle').textContent = setup ? 'Create Admin Account' : 'Admin Sign In';
  $('#authLead').textContent = setup ? (SETUP_KEY ? 'Choose the email and password you will use to sign in. At least 10 characters.' : 'Open the setup link you were given to create the admin account.') : 'Sign in to the FILEJET control center.';
  $('#aPass2Wrap').hidden = !setup; $('#authBtn').textContent = setup ? 'Create Account' : 'Sign In';
  $('#aPass').autocomplete = setup ? 'new-password' : 'current-password';
  $('#authBtn').disabled = setup && (!SETUP_KEY || ready === false);
  $('#authForm').onsubmit = async e => {
    e.preventDefault(); $('#authErr').textContent = '';
    const email = $('#aEmail').value.trim(), password = $('#aPass').value;
    if (setup && password !== $('#aPass2').value) { $('#authErr').textContent = 'Passwords Do Not Match'; return; }
    $('#authBtn').disabled = true;
    try {
      await api(setup ? 'setup' : 'login', { body: setup ? { key: SETUP_KEY, email, password } : { email, password }, auth: true });
      history.replaceState(null, '', location.pathname); SETUP_KEY = null;
      $('#auth').hidden = true; $('#who').textContent = email; startApp();
    } catch (e2) { $('#authErr').textContent = e2.message; }
    $('#authBtn').disabled = false;
  };
}
$('#logout').onclick = async () => { try { await api('logout', { body: {} }); } catch {} location.reload(); };

// ------------------------------------------------------------ router
const PAGES = [
  ['Insights'],
  ['overview', '◎', 'Overview', 'Everything happening across FILEJET'],
  ['live', '●', 'Live Now', 'Devices online and transfers in real time'],
  ['geo', '🌍', 'Geography', 'Where FILEJET is used'],
  ['features', '✦', 'Feature Usage', 'Which parts of the app people use'],
  ['Operations'],
  ['devices', '▣', 'Devices', 'Every PC and phone running FILEJET'],
  ['transfers', '⇅', 'Transfers', 'Every transfer, by method and result'],
  ['relay', '☁', 'Cloud Relay', 'Transfers between different networks'],
  ['errors', '⚠', 'Errors', 'Crashes and problems reported by the app'],
  ['Users'],
  ['feedback', '✉', 'Feedback Inbox', 'Messages, bug reports and ratings from users'],
  ['announce', '📣', 'Announcements', 'Banners shown inside the app'],
  ['messages', '💬', 'Direct Messages', 'Messages sent to single devices'],
  ['Control'],
  ['control', '⚙', 'App Control', 'Feature switches, updates and maintenance'],
  ['versions', '⬆', 'Versions & Platforms', 'Release adoption, operating systems and models'],
  ['security', '🔒', 'Security', 'Password, sessions and the activity log'],
  ['data', '⛁', 'Data & Export', 'Downloads and clean-up']
];
let page = null, timer = null, badges = {};
function nav() {
  $('#nav').innerHTML = PAGES.map(p => p.length === 1 ? `<div class="nav-g">${p[0]}</div>` : `<a class="nav${page === p[0] ? ' on' : ''}" href="#${p[0]}"><i>${p[1]}</i><span>${p[2]}</span>${badges[p[0]] ? `<b>${badges[p[0]]}</b>` : ''}</a>`).join('');
}
function startApp() {
  $('#app').hidden = false;
  window.onhashchange = route; route();
  refreshBadges(); setInterval(refreshBadges, 60000);
  $('#menuBtn').onclick = () => $('.side').classList.toggle('open');
}
async function refreshBadges() {
  try { const o = await api('overview?days=1'); badges = { feedback: o.feedback.unread || 0, errors: o.errors.open || 0, live: o.devs.online || 0 }; nav(); } catch {}
}
function route() {
  const id = (location.hash.slice(1).split('?')[0]) || 'overview';
  const p = PAGES.find(x => x[0] === id) || PAGES[1];
  page = p[0]; clearInterval(timer); timer = null;
  $('#pageTitle').textContent = p[2]; $('#pageSub').textContent = p[3]; $('#topTools').innerHTML = '';
  $('.side').classList.remove('open'); nav();
  $('#view').innerHTML = '<div class="empty">Loading…</div>';
  (VIEWS[page] || VIEWS.overview)().catch(e => { $('#view').innerHTML = `<div class="card empty">${esc(e.message)}</div>`; });
}
const view = html => { const v = $('#view'); v.innerHTML = html; v.style.animation = 'none'; v.offsetHeight; v.style.animation = ''; return v; };
const tools = html => { $('#topTools').innerHTML = html; return $('#topTools'); };

// ------------------------------------------------------------ charts
function lineChart(series, opt = {}) {
  // series: [{name,color,points:[[label,value]]}]
  const W = 720, H = 220, P = { l: 46, r: 12, t: 12, b: 26 };
  const labels = series[0] ? series[0].points.map(p => p[0]) : [];
  const max = Math.max(1, ...series.flatMap(s => s.points.map(p => +p[1] || 0)));
  const nice = niceMax(max), n = Math.max(1, labels.length - 1);
  const x = i => P.l + (W - P.l - P.r) * (i / n), y = v => H - P.b - (H - P.t - P.b) * ((+v || 0) / nice);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = nice * k / 4, yy = y(v); g += `<line class="ax" x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}"/><text x="${P.l - 8}" y="${yy + 3}" text-anchor="end">${opt.fmt ? opt.fmt(v) : short(v)}</text>`; }
  const step = Math.ceil(labels.length / 8);
  labels.forEach((l, i) => { if ((i % step === 0 && labels.length - 1 - i >= step / 2) || i === labels.length - 1) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(String(l).slice(5))}</text>`; });
  series.forEach((s, si) => {
    const pts = s.points.map((p, i) => [x(i), y(p[1])]);
    if (!pts.length) return;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    if (si === 0 && opt.area !== false) g += `<defs><linearGradient id="ga${opt.id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".28"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${pts[pts.length - 1][0]} ${H - P.b} L${pts[0][0]} ${H - P.b} Z" fill="url(#ga${opt.id})"/>`;
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (pts.length < 40) pts.forEach((p, i) => { g += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${esc(s.points[i][0])}: ${opt.fmt ? opt.fmt(s.points[i][1]) : fmtN(s.points[i][1])}</title></circle>`; });
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${g}</svg>` + (series.length > 1 ? `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '');
}
function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v))); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p; return 10 * p; }
const short = v => v >= 1e9 ? (v / 1e9).toFixed(1).replace(/\.0$/, '') + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(Math.round(v * 10) / 10);
function fillDays(rows, days, key = 'n') {
  const m = new Map(rows.map(r => [r.day, r[key]])), out = [];
  for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); out.push([d, m.get(d) || 0]); }
  return out;
}
function donut(items, fmt = fmtN) {
  const tot = items.reduce((a, b) => a + (+b.v || 0), 0) || 1; let a0 = -Math.PI / 2, g = '';
  items.forEach((it, i) => {
    const a1 = a0 + (it.v / tot) * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0, R = 54, r = 34;
    if (it.v / tot >= 0.9999) { g += `<circle cx="64" cy="64" r="${(R + r) / 2}" fill="none" stroke="${COLORS[i % 8]}" stroke-width="${R - r}"/>`; }
    else if (it.v > 0) g += `<path d="M${64 + R * Math.cos(a0)} ${64 + R * Math.sin(a0)} A${R} ${R} 0 ${large} 1 ${64 + R * Math.cos(a1)} ${64 + R * Math.sin(a1)} L${64 + r * Math.cos(a1)} ${64 + r * Math.sin(a1)} A${r} ${r} 0 ${large} 0 ${64 + r * Math.cos(a0)} ${64 + r * Math.sin(a0)} Z" fill="${COLORS[i % 8]}"><title>${esc(it.k)}: ${fmt(it.v)}</title></path>`;
    a0 = a1;
  });
  return `<div class="donut-w"><svg viewBox="0 0 128 128" width="128" height="128">${g}</svg><div class="legend" style="display:grid;gap:7px">${items.map((it, i) => `<span><i style="background:${COLORS[i % 8]}"></i>${esc(it.k)} · <b>${fmt(it.v)}</b> <span class="muted">(${pct(it.v, tot)})</span></span>`).join('') || '<span class="muted">No Data Yet</span>'}</div></div>`;
}
function bars(items, fmt = fmtN) {
  const max = Math.max(1, ...items.map(i => +i.v || 0));
  return `<div class="bars">${items.map(i => `<div class="bar-r"><span class="ell">${i.k}</span><div class="bar-t"><i style="width:${(i.v / max * 100).toFixed(1)}%"></i></div><b>${fmt(i.v)}</b></div>`).join('') || '<div class="empty">No Data Yet</div>'}</div>`;
}
const kpi = (l, v, s, hot) => `<div class="card kpi${hot ? ' hot' : ''}"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s || '&nbsp;'}</div></div>`;
const delta = (a, b) => { if (!b) return a ? '<span class="up">New</span>' : ''; const d = (a - b) / b * 100; return `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}%</span> vs previous`; };
const statusDot = t => `<span class="dot ${Date.now() - t < 10 * 60e3 ? 'pulse' : 'off'}"></span>`;
const okPill = ok => ok ? '<span class="pill ok">Done</span>' : '<span class="pill bad">Failed</span>';
const rangeSeg = (cur, opts = [1, 7, 30, 90, 365]) => `<div class="seg" id="range">${opts.map(d => `<button data-d="${d}" class="${d === cur ? 'on' : ''}">${d === 1 ? '24 Hours' : d === 365 ? '1 Year' : d + ' Days'}</button>`).join('')}</div>`;

// ------------------------------------------------------------ views
let RANGE = 30;
const VIEWS = {
  async overview() {
    tools(rangeSeg(RANGE)).querySelectorAll('#range button').forEach(b => b.onclick = () => { RANGE = +b.dataset.d; route(); });
    const o = await api('overview?days=' + RANGE);
    const tr = o.tr || {}, ok = tr.ok || 0;
    view(`
    <div class="grid g4">
      ${kpi('Total Devices', fmtN(o.devs.total), `+${fmtN(o.devs.new)} new in range · ${fmtN(o.devs.online)} online now`, true)}
      ${kpi('Active Users', fmtN(o.act.dau), `Today · ${fmtN(o.act.wau)} this week · ${fmtN(o.act.mau)} this month`)}
      ${kpi('Transfers', fmtN(tr.n), delta(tr.n || 0, o.prevTr.n || 0))}
      ${kpi('Data Moved', fmtB(tr.bytes), delta(tr.bytes || 0, o.prevTr.bytes || 0))}
      ${kpi('Success Rate', pct(ok, tr.n), `${fmtN((tr.n || 0) - ok)} failed`)}
      ${kpi('Average Speed', speed(tr.okbytes, tr.ms), 'Across all completed transfers')}
      ${kpi('Files Sent', fmtN(tr.files), 'Biggest: ' + fmtB(tr.biggest))}
      ${kpi('Cloud Relay', fmtN(o.relay.n), fmtB(o.relay.bytes) + ' relayed · ' + fmtN(o.relay.live) + ' live')}
    </div>
    <div class="grid g3" style="margin-top:16px">
      <div class="card span2"><div class="card-h"><h2>Active Devices & New Installs</h2></div>${lineChart([{ name: 'Active Devices', color: '#1F6FFF', points: fillDays(o.actSeries, Math.min(RANGE, 365)) }, { name: 'New Installs', color: '#14A37F', points: fillDays(o.newSeries, Math.min(RANGE, 365)) }], { id: 'a' })}</div>
      <div class="card"><div class="card-h"><h2>Platforms</h2></div>${donut(o.plats.map(p => ({ k: plat(p.platform), v: p.n })))}
        <div style="margin-top:16px" class="grid g2">${kpi('Feedback', fmtN(o.feedback.unread), 'Unread · ' + (o.feedback.rating ? (+o.feedback.rating).toFixed(1) + ' ★ average' : 'No ratings yet'))}${kpi('Open Errors', fmtN(o.errors.open), fmtN(o.errors.recent) + ' reports in range')}</div></div>
      <div class="card span2"><div class="card-h"><h2>Transfers Per Day</h2></div>${lineChart([{ name: 'Transfers', color: '#1F6FFF', points: fillDays(o.series, Math.min(RANGE, 365)) }, { name: 'Failed', color: '#E5484D', points: fillDays(o.series, Math.min(RANGE, 365), 'fails') }], { id: 'b' })}</div>
      <div class="card"><div class="card-h"><h2>How People Send</h2></div>${donut(o.methods.map(m => ({ k: method(m.method), v: m.n })))}</div>
      <div class="card span2"><div class="card-h"><h2>Data Moved Per Day</h2></div>${lineChart([{ name: 'Data', color: '#4FB8FF', points: fillDays(o.series, Math.min(RANGE, 365), 'bytes') }], { id: 'c', fmt: fmtB })}</div>
      <div class="card"><div class="card-h"><h2>Speed By Method</h2></div>${bars(o.methods.filter(m => m.ms).map(m => ({ k: method(m.method), v: m.okbytes / (m.ms / 1000) })), v => fmtB(v) + '/s')}</div>
      <div class="card"><div class="card-h"><h2>Top Countries</h2><div class="r"><a href="#geo">View All</a></div></div>${bars(o.countries.map(c => ({ k: flag(c.country) + ' ' + esc(country(c.country)), v: c.n })))}</div>
      <div class="card"><div class="card-h"><h2>Versions In Use</h2><div class="r"><a href="#versions">Details</a></div></div>${bars(o.versions.map(v => ({ k: 'v' + esc(v.version || '?'), v: v.n })))}</div>
      <div class="card"><div class="card-h"><h2>File Sizes</h2></div>${bars(['< 1 MB', '1–10 MB', '10–100 MB', '100 MB–1 GB', '> 1 GB'].map(k => ({ k, v: (o.sizes.find(s => s.bucket === k) || {}).n || 0 })))}</div>
      <div class="card span2"><div class="card-h"><h2>Busiest Hours (UTC)</h2></div>${hours(o.hours)}</div>
      <div class="card"><div class="card-h"><h2>Success By Method</h2></div>${bars(o.methods.map(m => ({ k: method(m.method), v: m.n ? m.ok / m.n * 100 : 0 })), v => v.toFixed(1) + '%')}</div>
      <div class="card span3"><div class="card-h"><h2>Top Devices By Data</h2><div class="r"><a href="#devices">All Devices</a></div></div>${table(o.top, [['Device', d => `<b>${devName(d)}</b>`], ['Platform', d => plat(d.platform)], ['Country', d => flag(d.country) + ' ' + esc(d.country || '')], ['Transfers', d => fmtN(d.n), 1], ['Data', d => fmtB(d.bytes), 1]], d => openDevice(d.id))}</div>
    </div>`);
  },

  async live() {
    tools('<span class="pill ok"><span class="dot pulse"></span>Updates Every 5 Seconds</span>');
    const draw = async () => {
      const l = await api('live');
      if (page !== 'live') return;
      view(`<div class="grid g4">
        ${kpi('Online Now', fmtN(l.online.length), 'Seen in the last 10 minutes', true)}
        ${kpi('Live Relay Sessions', fmtN(l.relay.length), 'Cross-network transfers right now')}
        ${kpi('Transfers This Hour', fmtN(l.hour.transfers), fmtB(l.hour.bytes) + ' moved')}
        ${kpi('Installs This Hour', fmtN(l.hour.installs), 'New devices')}
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><div class="card-h"><h2>Online Devices</h2></div>${table(l.online, [['', d => statusDot(d.last_seen)], ['Device', d => `<b>${devName(d)}</b>`], ['Platform', d => plat(d.platform) + ' · v' + esc(d.version)], ['Where', d => flag(d.country) + ' ' + esc([d.city, d.country].filter(Boolean).join(', '))], ['Network', d => esc(d.net || '—')], ['Seen', d => ago(d.last_seen)]], d => openDevice(d.id), 'Nobody is online right now.')}</div>
        <div class="card"><div class="card-h"><h2>Live Relay Sessions</h2><div class="r"><a href="#relay">Cloud Relay</a></div></div>${table(l.relay, [['Code', r => `<span class="mono">${esc(r.code)}</span>`], ['Route', r => flag(r.guest_country) + ' → ' + flag(r.host_country)], ['Sender', r => esc(r.guest_name)], ['Running', r => fmtMs(Date.now() - r.started)]], null, 'No relay sessions running.')}</div>
        <div class="card"><div class="card-h"><h2>Latest Transfers</h2></div><div class="feed">${l.transfers.map(t => `<div><time>${ago(t.t)}</time>${okPill(t.ok)}<b class="ell">${devName(t)}</b><span class="muted">${method(t.method)} · ${t.dir === 'in' ? 'Received' : 'Sent'} ${fmtB(t.size)}</span></div>`).join('') || '<span class="muted">No transfers yet.</span>'}</div></div>
        <div class="card"><div class="card-h"><h2>Activity Stream</h2></div><div class="feed">${l.events.map(e => `<div><time>${ago(e.t)}</time><span class="pill gray">${esc(e.type)}</span><b class="ell">${esc(e.name || '')}</b><span class="muted ell">${esc(e.dname || e.device.slice(0, 8))}</span></div>`).join('') || '<span class="muted">No activity yet.</span>'}</div></div>
      </div>`);
      $$('#view tr.click').forEach(tr => tr.onclick = () => openDevice(tr.dataset.id));
    };
    await draw(); timer = setInterval(() => draw().catch(() => {}), 5000);
  },

  async geo() {
    const g = await api('geo');
    view(`<div class="grid g2">
      <div class="card span2"><div class="card-h"><h2>Countries</h2><span class="muted">${g.countries.length} countries</span></div>${table(g.countries, [['Country', c => flag(c.country) + ' <b>' + esc(country(c.country)) + '</b>'], ['Devices', c => fmtN(c.devices), 1], ['Active (30 Days)', c => fmtN(c.active), 1], ['Transfers', c => fmtN(c.transfers), 1], ['Data', c => fmtB(c.bytes), 1], ['Share', c => share(c.devices, g.countries)]], c => { DEV.f.country = c.country || ''; DEV.f.page = 0; location.hash = 'devices'; })}</div>
      <div class="card"><div class="card-h"><h2>Top Cities</h2></div>${bars(g.cities.map(c => ({ k: flag(c.country) + ' ' + esc(c.city), v: c.devices })))}</div>
      <div class="card"><div class="card-h"><h2>Languages</h2></div>${bars(g.langs.map(c => ({ k: esc(c.lang || 'Unknown'), v: c.n })))}</div>
      <div class="card span2"><div class="card-h"><h2>Time Zones</h2></div>${bars(g.tz.map(c => ({ k: esc(c.tz), v: c.n })))}</div>
    </div>`);
  },

  async features() {
    const e = await api('events');
    view(`<div class="grid g2">
      <div class="card"><div class="card-h"><h2>Most Used Features (30 Days)</h2></div>${bars(e.features.filter(f => f.type === 'feature').map(f => ({ k: esc(f.name), v: f.n })))}</div>
      <div class="card"><div class="card-h"><h2>Unique Devices Per Feature</h2></div>${bars(e.features.filter(f => f.type === 'feature').map(f => ({ k: esc(f.name), v: f.devices })))}</div>
      <div class="card span2"><div class="card-h"><h2>All Event Types</h2></div>${table(e.features, [['Type', f => `<span class="pill gray">${esc(f.type)}</span>`], ['Name', f => `<b>${esc(f.name)}</b>`], ['Count', f => fmtN(f.n), 1], ['Devices', f => fmtN(f.devices), 1]])}</div>
      <div class="card span2"><div class="card-h"><h2>Latest Events</h2></div>${table(e.rows, [['Time', r => fmtD(r.t)], ['Device', r => devName(r)], ['Type', r => esc(r.type)], ['Name', r => `<b>${esc(r.name)}</b>`], ['Details', r => `<span class="mono ell" style="display:block;max-width:340px">${esc(r.data)}</span>`], ['Version', r => esc(r.version)]], r => openDevice(r.device))}</div>
    </div>`);
  },

  async devices() { await DEV.render(); },

  async transfers() {
    const f = TRF.f;
    tools(`<a class="btn sm" href="/api/admin/export/transfers.csv">Export CSV</a>`);
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v != null)).toString();
    const d = await api('transfers?' + qs);
    const s = d.summary || {};
    view(`<div class="grid g4">${kpi('Transfers', fmtN(s.n), 'Matching filters', true)}${kpi('Data', fmtB(s.bytes), fmtN(s.files) + ' files')}${kpi('Success Rate', pct(s.ok, s.n), fmtN((s.n || 0) - (s.ok || 0)) + ' failed')}${kpi('Average Speed', speed(s.okbytes, s.okms), 'Completed transfers')}</div>
    <div class="card" style="margin-top:16px">
      <div class="filters">
        <select data-k="method"><option value="">All Methods</option>${Object.entries(METHOD).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <select data-k="ok"><option value="">Any Result</option><option value="1">Completed</option><option value="0">Failed</option></select>
        <select data-k="dir"><option value="">Sent & Received</option><option value="out">Sent</option><option value="in">Received</option></select>
        <select data-k="platform"><option value="">All Platforms</option><option value="windows">Windows</option><option value="android">Android</option></select>
        <select data-k="days"><option value="">All Time</option><option value="1">Last 24 Hours</option><option value="7">Last 7 Days</option><option value="30">Last 30 Days</option></select>
        <select data-k="min"><option value="">Any Size</option><option value="10">10 MB And Up</option><option value="100">100 MB And Up</option><option value="1024">1 GB And Up</option></select>
      </div>
      ${table(d.rows, [['Time', r => fmtD(r.t)], ['Device', r => `<b>${devName(r)}</b>`], ['Method', r => method(r.method)], ['Direction', r => r.dir === 'in' ? 'Received' : 'Sent'], ['Type', r => esc(r.kind || '—')], ['Files', r => fmtN(r.files), 1], ['Size', r => fmtB(r.size), 1], ['Time Taken', r => fmtMs(r.ms), 1], ['Speed', r => r.ok ? speed(r.size, r.ms) : '—', 1], ['Result', r => okPill(r.ok) + (r.error ? ` <span class="muted tiny">${esc(r.error)}</span>` : '')]], r => openDevice(r.device), 'No transfers match these filters.')}
      ${pager(d.page, d.rows.length === 50, p => { TRF.f.page = p; route(); })}
    </div>
    <div class="card" style="margin-top:16px"><div class="card-h"><h2>Top Failure Reasons</h2></div>${bars(d.errors.map(e => ({ k: esc(e.error || 'Unknown'), v: e.n })))}</div>`);
    $$('.filters select').forEach(sel => { sel.value = f[sel.dataset.k] ?? ''; sel.onchange = () => { f[sel.dataset.k] = sel.value; f.page = 0; route(); }; });
  },

  async relay() {
    const r = await api('relay');
    view(`<div class="grid g4">${kpi('Live Sessions', fmtN(r.live.length), 'Right now', true)}${kpi('Sessions (30 Days)', fmtN(r.totals.n), 'Cross-network transfers')}${kpi('Data Relayed', fmtB(r.totals.bytes), fmtN(r.totals.msgs) + ' packets')}${kpi('Average Session', fmtMs(r.totals.avgms), 'Connection time')}</div>
    <div class="grid g3" style="margin-top:16px">
      <div class="card span2"><div class="card-h"><h2>Relayed Data Per Day</h2></div>${lineChart([{ name: 'Data', color: '#1F6FFF', points: fillDays(r.daily, 30, 'bytes') }], { id: 'r', fmt: fmtB })}</div>
      <div class="card"><div class="card-h"><h2>Top Routes</h2></div>${bars(r.routes.map(x => ({ k: x.route.split(' → ').map(c => flag(c) + ' ' + esc(c)).join(' → '), v: x.n })))}</div>
      <div class="card span3"><div class="card-h"><h2>Live Now</h2></div>${table(r.live, [['Code', s => `<span class="mono">${esc(s.code)}</span>`], ['Sender', s => esc(s.guest_name)], ['Route', s => flag(s.guest_country) + ' ' + esc(s.guest_country) + ' → ' + flag(s.host_country) + ' ' + esc(s.host_country)], ['Started', s => ago(s.started)], ['', s => `<button class="btn sm danger" data-kick="${esc(s.code)}">Disconnect</button>`]], null, 'No relay sessions running.')}</div>
      <div class="card span3"><div class="card-h"><h2>History</h2></div>${table(r.recent, [['Started', s => fmtD(s.started)], ['Code', s => `<span class="mono">${esc(s.code)}</span>`], ['Sender', s => esc(s.guest_name)], ['Route', s => flag(s.guest_country) + ' → ' + flag(s.host_country)], ['Duration', s => s.ended ? fmtMs(s.ended - s.started) : '<span class="pill ok">Live</span>', 1], ['Data', s => fmtB(s.bytes), 1], ['Ended Because', s => esc(s.reason || '—')]])}</div>
    </div>`);
    $$('[data-kick]').forEach(b => b.onclick = async () => { if (!confirm('Disconnect every session on code ' + b.dataset.kick + '?')) return; await act(() => api('relay/kick/' + b.dataset.kick, { body: {} }), 'Disconnected'); route(); });
  },

  async errors() {
    const st = ERR.status;
    tools(`<div class="seg" id="es">${[['', 'All'], ['open', 'Open'], ['regressed', 'Regressed'], ['resolved', 'Resolved'], ['ignored', 'Ignored']].map(([k, v]) => `<button data-s="${k}" class="${st === k ? 'on' : ''}">${v}</button>`).join('')}</div><a class="btn sm" href="/api/admin/export/errors.csv">Export CSV</a>`)
      .querySelectorAll('#es button').forEach(b => b.onclick = () => { ERR.status = b.dataset.s; route(); });
    const rows = await api('errors' + (st ? '?status=' + st : ''));
    view(`<div class="card">${table(rows, [['Error', g => `<b class="ell" style="display:block;max-width:420px">${esc(g.message)}</b>`], ['Status', g => statusPill(g.status)], ['Reports', g => fmtN(g.count), 1], ['Devices', g => fmtN(g.devices), 1], ['Versions', g => esc(g.versions || '')], ['First Seen', g => ago(g.first)], ['Last Seen', g => ago(g.last)]], g => openError(g), 'No errors reported. 🎉')}</div>`);
  },

  async feedback() {
    const st = FB.status;
    tools(`<div class="seg" id="fs">${[['', 'All'], ['new', 'New'], ['open', 'Open'], ['answered', 'Answered'], ['closed', 'Closed']].map(([k, v]) => `<button data-s="${k}" class="${st === k ? 'on' : ''}">${v}</button>`).join('')}</div><a class="btn sm" href="/api/admin/export/feedback.csv">Export CSV</a>`)
      .querySelectorAll('#fs button').forEach(b => b.onclick = () => { FB.status = b.dataset.s; route(); });
    const d = await api('feedback' + (st ? '?status=' + st : ''));
    view(`<div class="grid g3">${kpi('Messages', fmtN(d.stats.n), 'All time', true)}${kpi('Unread', fmtN(d.stats.unread), 'Waiting for you')}${kpi('Average Rating', d.stats.rating ? (+d.stats.rating).toFixed(2) + ' ★' : '—', 'From in-app ratings')}</div>
    <div style="margin-top:16px">${d.rows.map(f => `<div class="msg" data-id="${f.id}">
      <div class="h">${statusPill(f.status)}<span class="pill gray">${esc(f.kind)}</span>${f.rating ? `<span class="stars">${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</span>` : ''}<a data-dev="${esc(f.device)}">${devName(f)}</a> · ${plat(f.platform)} v${esc(f.version)} · ${flag(f.country)} · ${fmtD(f.t)}${f.email ? ` · <a href="mailto:${esc(f.email)}">${esc(f.email)}</a>` : ''}</div>
      <div style="white-space:pre-wrap;font-weight:600">${esc(f.text)}</div>
      ${f.reply ? `<div class="reply"><b>Your Reply</b> · ${fmtD(f.reply_t)}${f.seen ? ' · <span class="pill ok">Delivered</span>' : ' · <span class="pill warn">Waiting For App</span>'}<div style="white-space:pre-wrap">${esc(f.reply)}</div></div>` : ''}
      <div class="filters" style="margin:10px 0 0"><textarea placeholder="Write a reply — it appears inside the user's FILEJET app" style="min-height:60px;flex:1"></textarea></div>
      <div class="filters" style="margin:8px 0 0"><button class="btn sm primary" data-reply>Send Reply</button><select data-st style="width:auto;height:31px"><option value="">Set Status…</option><option value="open">Open</option><option value="closed">Closed</option><option value="new">New</option></select><button class="btn sm danger" data-del>Delete</button></div>
    </div>`).join('') || '<div class="card empty">No feedback yet.</div>'}</div>`);
    $$('.msg').forEach(el => {
      const id = el.dataset.id;
      if (d.rows.find(r => r.id == id).status === 'new') api('feedback/' + id, { body: { status: 'open' } }).catch(() => {});
      $('[data-reply]', el).onclick = async () => { const t = $('textarea', el).value.trim(); if (!t) return toast('Write A Reply First', true); await act(() => api('feedback/' + id, { body: { reply: t } }), 'Reply Sent'); route(); };
      $('[data-st]', el).onchange = async e => { if (!e.target.value) return; await act(() => api('feedback/' + id, { body: { status: e.target.value } }), 'Status Updated'); route(); };
      $('[data-del]', el).onclick = async () => { if (!confirm('Delete this message?')) return; await act(() => api('feedback/' + id, { method: 'DELETE' }), 'Deleted'); route(); };
      const a = $('[data-dev]', el); if (a) a.onclick = () => openDevice(a.dataset.dev);
    });
  },

  async announce() {
    const rows = await api('announcements');
    tools('<button class="btn primary sm" id="newAnn">＋ New Announcement</button>').querySelector('#newAnn').onclick = () => annForm({});
    view(`<div class="card">${table(rows, [['Title', a => `<b>${esc(a.title)}</b><div class="muted tiny ell">${esc(a.text)}</div>`], ['Style', a => `<span class="pill ${a.level === 'critical' ? 'bad' : a.level === 'warning' ? 'warn' : a.level === 'success' ? 'ok' : ''}">${esc(a.level)}</span>`], ['Audience', a => esc([a.platform === 'all' ? 'Everyone' : plat(a.platform), a.min_v && 'v' + a.min_v + '+', a.max_v && '≤ v' + a.max_v, a.countries].filter(Boolean).join(' · '))], ['Status', a => a.active ? (a.ends && a.ends < Date.now() ? '<span class="pill gray">Ended</span>' : '<span class="pill ok">Showing</span>') : '<span class="pill gray">Paused</span>'], ['Views', a => fmtN(a.views), 1], ['Clicks', a => fmtN(a.clicks), 1], ['Created', a => ago(a.created)]], a => annForm(a), 'No announcements yet. Create one to show a banner inside every FILEJET app.')}</div>`);
  },

  async messages() {
    const rows = await api('messages');
    tools('<button class="btn primary sm" id="newMsg">＋ New Message</button>').querySelector('#newMsg').onclick = () => msgForm();
    view(`<div class="card">${table(rows, [['Sent', m => fmtD(m.t)], ['Device', m => `<b>${devName(m)}</b>`], ['Title', m => `<b>${esc(m.title)}</b><div class="muted tiny ell">${esc(m.text)}</div>`], ['Status', m => m.read ? '<span class="pill ok">Read</span>' : m.delivered ? '<span class="pill">Delivered</span>' : '<span class="pill warn">Waiting</span>']], m => openDevice(m.device), 'No direct messages yet. Open a device and choose Send Message.')}</div>`);
  },

  async control() {
    const { config: c } = await api('config');
    const flagRows = [['globalSend', 'Global Send', 'Send to any city or country with a 6-letter code'], ['relay', 'Cloud Relay', 'Lets devices on different networks connect when a direct link fails'], ['phoneToPhone', 'Phone To Phone', 'QR send and receive between phones'], ['offlineMode', 'Offline Mode', 'Phone hotspot transfers with no internet'], ['screenShare', 'Screen Share', 'See the PC screen on a phone'], ['remoteControl', 'Remote Control', 'Control the PC from a phone'], ['chat', 'Clipboard & Chat', 'Text, links and clipboard between devices'], ['feedback', 'In-App Feedback', 'Users can message you from Settings']];
    view(`<div class="grid g2">
      <div class="card"><div class="card-h"><h2>Feature Switches</h2></div><p class="muted" style="margin-top:-6px">Changes reach every app within a few minutes, the next time it checks in.</p>
        ${flagRows.map(([k, t, s]) => `<div class="set-row"><div class="t"><b>${t}</b><span>${s}</span></div><button class="sw${c.flags[k] ? ' on' : ''}" data-flag="${k}"></button></div>`).join('')}</div>
      <div class="card"><div class="card-h"><h2>Maintenance Mode</h2></div>
        <div class="set-row"><div class="t"><b>Maintenance Mode</b><span>Pauses Global Send and the relay, and shows your message. Local Wi-Fi keeps working.</span></div><button class="sw${c.maintenance ? ' on' : ''}" data-bool="maintenance"></button></div>
        <label>Maintenance Message<textarea data-k="maintenanceMessage">${esc(c.maintenanceMessage)}</textarea></label>
        <div class="card-h" style="margin-top:22px"><h2>Updates</h2></div>
        <div class="form"><div class="row"><label>Latest Version<input data-k="latestVersion" value="${esc(c.latestVersion)}"></label><label>Minimum Supported Version<input data-k="minVersion" value="${esc(c.minVersion)}" placeholder="0.0.0 = allow all"></label></div>
        <label>Message For Outdated Apps<textarea data-k="forceUpdateMessage">${esc(c.forceUpdateMessage)}</textarea></label>
        <label>Download Link<input data-k="downloadUrl" value="${esc(c.downloadUrl)}"></label></div></div>
      <div class="card"><div class="card-h"><h2>Relay & Connection</h2></div><div class="form">
        <div class="row"><label>Relay Size Limit (MB Per File)<input type="number" data-k="relayMaxMB" value="${c.relayMaxMB}"></label><label>Try Direct Link For (Seconds)<input type="number" data-k="relayFallbackSeconds" value="${c.relayFallbackSeconds}"></label></div>
        <label>App Check-In Interval (Minutes)<input type="number" data-k="heartbeatMinutes" value="${c.heartbeatMinutes}"></label></div></div>
      <div class="card"><div class="card-h"><h2>Privacy & Support</h2></div>
        <div class="set-row"><div class="t"><b>Usage Reports</b><span>Apps send anonymous usage counts. Users can still turn this off on their device.</span></div><button class="sw${c.telemetry ? ' on' : ''}" data-bool="telemetry"></button></div>
        <div class="form"><div class="row"><label>Keep Data For (Days)<input type="number" data-k="retentionDays" value="${c.retentionDays}"></label><label>Support Email<input data-k="supportEmail" value="${esc(c.supportEmail)}"></label></div></div></div>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn primary" id="saveCfg">Save Changes</button></div>`);
    $$('.sw').forEach(s => s.onclick = () => s.classList.toggle('on'));
    $('#saveCfg').onclick = async () => {
      const b = { flags: {} };
      $$('[data-flag]').forEach(s => b.flags[s.dataset.flag] = s.classList.contains('on'));
      $$('[data-bool]').forEach(s => b[s.dataset.bool] = s.classList.contains('on'));
      $$('[data-k]').forEach(i => b[i.dataset.k] = i.type === 'number' ? +i.value : i.value);
      await act(() => api('config', { body: b }), 'Saved — Apps Will Pick This Up Shortly');
    };
  },

  async versions() {
    const v = await api('versions');
    const byV = {}; v.versions.forEach(r => { const k = r.version || '?'; byV[k] = byV[k] || { version: k, windows: 0, android: 0, active: 0, devices: 0 }; byV[k][r.platform] = (byV[k][r.platform] || 0) + r.devices; byV[k].active += r.active; byV[k].devices += r.devices; });
    const list = Object.values(byV).sort((a, b) => cmpV(b.version, a.version));
    view(`<div class="grid g2">
      <div class="card span2"><div class="card-h"><h2>Release Adoption</h2><div class="r"><span class="muted">Latest: v${esc(v.config.latestVersion)} · Minimum: v${esc(v.config.minVersion)}</span><a class="btn sm" href="#control">Change</a></div></div>
        ${table(list, [['Version', r => `<b>v${esc(r.version)}</b> ${r.version === v.config.latestVersion ? '<span class="pill ok">Latest</span>' : cmpV(r.version, v.config.minVersion) < 0 ? '<span class="pill bad">Unsupported</span>' : ''}`], ['Windows', r => fmtN(r.windows), 1], ['Android', r => fmtN(r.android), 1], ['All Devices', r => fmtN(r.devices), 1], ['Active (30 Days)', r => fmtN(r.active), 1], ['Share', r => share(r.devices, list)]])}</div>
      <div class="card"><div class="card-h"><h2>Operating Systems</h2></div>${bars(v.os.map(o => ({ k: esc(o.os || 'Unknown'), v: o.n })))}</div>
      <div class="card"><div class="card-h"><h2>Phone & PC Models</h2></div>${bars(v.models.map(o => ({ k: esc(o.model), v: o.n })))}</div>
    </div>`);
  },

  async security() {
    const [ses, au] = await Promise.all([api('sessions'), api('audit')]);
    view(`<div class="grid g2">
      <div class="card"><div class="card-h"><h2>Change Password</h2></div><div class="form">
        <label>Current Password<input type="password" id="pCur" autocomplete="current-password"></label>
        <label>New Password<input type="password" id="pNew" autocomplete="new-password"></label>
        <label>Confirm New Password<input type="password" id="pNew2" autocomplete="new-password"></label>
        <button class="btn primary" id="pSave">Update Password</button></div></div>
      <div class="card"><div class="card-h"><h2>Signed-In Sessions</h2><div class="r"><button class="btn sm danger" id="revoke">Sign Out Others</button></div></div>
        ${table(ses, [['Session', s => `<span class="mono">${esc(s.id)}</span> ${s.current ? '<span class="pill ok">This Browser</span>' : ''}`], ['IP', s => `<span class="mono">${esc(s.ip)}</span>`], ['Browser', s => `<span class="ell tiny" style="display:block;max-width:200px">${esc(s.ua)}</span>`], ['Last Active', s => ago(s.last)]])}</div>
      <div class="card span2"><div class="card-h"><h2>Activity Log</h2><div class="r"><a class="btn sm" href="/api/admin/export/audit.csv">Export CSV</a></div></div>${table(au, [['Time', a => fmtD(a.t)], ['Action', a => `<b>${esc(a.action)}</b>`], ['Details', a => `<span class="ell" style="display:block;max-width:380px">${esc(a.detail)}</span>`], ['IP', a => `<span class="mono">${esc(a.ip)}</span>`]])}</div>
    </div>`);
    $('#pSave').onclick = async () => { if ($('#pNew').value !== $('#pNew2').value) return toast('Passwords Do Not Match', true); await act(() => api('password', { body: { current: $('#pCur').value, password: $('#pNew').value } }), 'Password Updated'); $$('input[type=password]').forEach(i => i.value = ''); };
    $('#revoke').onclick = async () => { await act(() => api('sessions/revoke-others', { body: {} }), 'Other Sessions Signed Out'); route(); };
  },

  async data() {
    view(`<div class="grid g2">
      <div class="card"><div class="card-h"><h2>Export To Excel / CSV</h2></div><div class="bars">${[['devices', 'Devices'], ['transfers', 'Transfers'], ['relay', 'Relay Sessions'], ['feedback', 'Feedback'], ['errors', 'Error Reports'], ['events', 'Feature Events'], ['audit', 'Admin Activity Log']].map(([k, v]) => `<div class="set-row"><div class="t"><b>${v}</b><span>Up to 50,000 latest rows</span></div><a class="btn sm" href="/api/admin/export/${k}.csv">Download</a></div>`).join('')}</div></div>
      <div class="card"><div class="card-h"><h2>Clean Up Old Data</h2></div><p class="muted">Delete events, transfers, error reports and relay history older than the number of days you choose. Devices, feedback and announcements are kept. Old data is also removed every night based on the retention setting in App Control.</p>
        <div class="filters"><input type="number" id="purgeDays" value="90" min="1" style="width:120px"><span class="muted">Days</span><button class="btn danger" id="purge">Delete Older Data</button></div></div>
    </div>`);
    $('#purge').onclick = async () => { const d = +$('#purgeDays').value; if (!confirm(`Delete activity older than ${d} days? This cannot be undone.`)) return; await act(() => api('purge', { body: { days: d } }), 'Old Data Deleted'); };
  }
};
const ERR = { status: '' }, FB = { status: '' }, TRF = { f: { page: 0 } };
const statusPill = s => `<span class="pill ${{ open: 'warn', new: 'warn', regressed: 'bad', resolved: 'ok', answered: 'ok', ignored: 'gray', closed: 'gray' }[s] || ''}">${esc((s || '').replace(/^./, c => c.toUpperCase()))}</span>`;
const share = (n, list) => { const t = list.reduce((a, r) => a + (+r.devices || 0), 0); return `<div class="bar-t" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:${t ? n / t * 100 : 0}%"></i></div> <span class="tiny muted">${pct(n, t)}</span>`; };
function cmpV(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; }
function hours(rows) { const m = new Map(rows.map(r => [r.h, r.n])), max = Math.max(1, ...rows.map(r => r.n)); return `<div class="hours">${Array.from({ length: 24 }, (_, h) => `<i style="height:${((m.get(h) || 0) / max * 100).toFixed(0)}%" title="${h}:00 — ${fmtN(m.get(h) || 0)} transfers"></i>`).join('')}</div><div class="hours-l">${Array.from({ length: 24 }, (_, h) => `<span>${h % 3 ? '' : h}</span>`).join('')}</div>`; }
let TBL = 0;
function table(rows, cols, onClick, empty = 'Nothing Here Yet.') {
  if (!rows || !rows.length) return `<div class="empty">${empty}</div>`;
  const id = 't' + (++TBL);
  setTimeout(() => { if (!onClick) return; $$(`#${id} tbody tr`).forEach((tr, i) => tr.onclick = e => { if (e.target.closest('button,a,input,select')) return; onClick(rows[i]); }); });
  return `<div class="tbl-wrap"><table id="${id}"><thead><tr>${cols.map(c => `<th class="${c[2] ? 'num' : ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${onClick ? 'click' : ''}" data-id="${esc(r.id || r.device || '')}">${cols.map(c => `<td class="${c[2] ? 'num' : ''}">${c[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function pager(p, more, go) { setTimeout(() => { const pr = $('#pgPrev'), nx = $('#pgNext'); if (pr) pr.onclick = () => go(p - 1); if (nx) nx.onclick = () => go(p + 1); }); return `<div class="pager"><button class="btn sm" id="pgPrev" ${p ? '' : 'disabled'}>‹ Previous</button><span class="muted">Page ${p + 1}</span><button class="btn sm" id="pgNext" ${more ? '' : 'disabled'}>Next ›</button></div>`; }

// ------------------------------------------------------------ devices
const DEV = {
  f: { q: '', platform: '', status: '', country: '', version: '', sort: 'last', page: 0 }, sel: new Set(),
  async render() {
    tools(`<a class="btn sm" href="/api/admin/export/devices.csv">Export CSV</a>`);
    const f = this.f;
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v != null)).toString();
    const d = await api('devices?' + qs);
    view(`<div class="card">
      <div class="filters">
        <input type="search" id="fQ" placeholder="Search name, label, model, city, ID…" value="${esc(f.q)}">
        <select id="fPlat"><option value="">All Platforms</option><option value="windows">Windows</option><option value="android">Android</option></select>
        <select id="fStatus"><option value="">Any Status</option><option value="online">Online Now</option><option value="active">Active Today</option><option value="new">New This Week</option><option value="inactive">Inactive 30+ Days</option><option value="starred">Starred</option><option value="blocked">Blocked</option><option value="optout">Usage Reports Off</option></select>
        <input id="fCountry" placeholder="Country (PK)" maxlength="2" style="width:120px" value="${esc(f.country)}">
        <input id="fVer" placeholder="Version" style="width:110px" value="${esc(f.version)}">
        <select id="fSort"><option value="last">Recently Seen</option><option value="first">Newest</option><option value="bytes">Most Data</option><option value="transfers">Most Transfers</option><option value="fails">Most Failures</option><option value="name">Name</option></select>
        <span class="muted" style="margin-left:auto"><b>${fmtN(d.total)}</b> Devices</span>
      </div>
      <div class="filters" id="bulk" ${this.sel.size ? '' : 'hidden'}><b id="bulkN"></b><button class="btn sm" data-b="message">Send Message</button><button class="btn sm" data-b="star">Star</button><button class="btn sm danger" data-b="block">Block</button><button class="btn sm" data-b="unblock">Unblock</button><button class="btn sm" data-b="clear">Clear Selection</button></div>
      ${table(d.rows, [['<input type="checkbox" id="selAll">', r => `<input type="checkbox" data-sel="${esc(r.id)}" ${this.sel.has(r.id) ? 'checked' : ''}>`], ['', r => statusDot(r.last_seen)], ['Device', r => `<b>${r.starred ? '★ ' : ''}${devName(r)}</b>${r.label && r.name ? `<div class="tiny muted">${esc(r.name)}</div>` : ''}`], ['Platform', r => `${plat(r.platform)} <span class="muted">v${esc(r.version)}</span>`], ['Model / OS', r => `<span class="ell tiny" style="display:block;max-width:180px">${esc(r.model || r.os || '—')}</span>`], ['Location', r => flag(r.country) + ' ' + esc([r.city, r.country].filter(Boolean).join(', ') || '—')], ['Transfers', r => fmtN(r.transfers), 1], ['Data', r => fmtB(r.bytes), 1], ['First Seen', r => ago(r.first_seen)], ['Last Seen', r => ago(r.last_seen)], ['', r => r.blocked ? '<span class="pill bad">Blocked</span>' : r.telemetry ? '' : '<span class="pill gray">Private</span>']], r => openDevice(r.id), 'No devices match.')}
      ${pager(f.page, d.rows.length === 50, p => { f.page = p; route(); })}
    </div>`);
    $('#fPlat').value = f.platform; $('#fStatus').value = f.status; $('#fSort').value = f.sort;
    const upd = () => { f.page = 0; route(); };
    let tt; $('#fQ').oninput = e => { clearTimeout(tt); tt = setTimeout(() => { f.q = e.target.value.trim(); upd(); }, 400); };
    $('#fPlat').onchange = e => { f.platform = e.target.value; upd(); };
    $('#fStatus').onchange = e => { f.status = e.target.value; upd(); };
    $('#fSort').onchange = e => { f.sort = e.target.value; upd(); };
    $('#fCountry').onchange = e => { f.country = e.target.value.trim().toUpperCase(); upd(); };
    $('#fVer').onchange = e => { f.version = e.target.value.trim().replace(/^v/, ''); upd(); };
    const paint = () => { $('#bulk').hidden = !this.sel.size; $('#bulkN').textContent = this.sel.size + ' Selected'; };
    $$('[data-sel]').forEach(c => c.onchange = () => { c.checked ? this.sel.add(c.dataset.sel) : this.sel.delete(c.dataset.sel); paint(); });
    const sa = $('#selAll'); if (sa) sa.onchange = () => { $$('[data-sel]').forEach(c => { c.checked = sa.checked; sa.checked ? this.sel.add(c.dataset.sel) : this.sel.delete(c.dataset.sel); }); paint(); };
    paint();
    $$('[data-b]').forEach(b => b.onclick = async () => {
      const a = b.dataset.b, ids = [...this.sel];
      if (a === 'clear') { this.sel.clear(); route(); return; }
      if (a === 'message') return msgForm(ids);
      let reason = '';
      if (a === 'block') { reason = prompt('Reason shown to the user (optional):', '') ?? null; if (reason === null) return; }
      await act(() => api('devices/bulk', { body: { ids, action: a, reason } }), 'Done For ' + ids.length + ' Devices'); this.sel.clear(); route();
    });
  }
};

async function openDevice(id) {
  if (!id) return;
  const d = await act(() => api('devices/' + encodeURIComponent(id)));
  const v = d.device;
  const days = new Set(d.days), cal = Array.from({ length: 90 }, (_, i) => new Date(Date.now() - (89 - i) * 864e5).toISOString().slice(0, 10));
  drawer(`
    <div style="display:flex;gap:14px;align-items:center;padding-right:44px">
      <div style="width:52px;height:52px;border-radius:15px;background:var(--grad);display:grid;place-items:center;color:#fff;font-size:22px">${v.platform === 'android' ? '📱' : '💻'}</div>
      <div style="min-width:0"><h1 class="ell">${v.starred ? '★ ' : ''}${devName(v)}</h1><div class="muted">${statusDot(v.last_seen)} ${Date.now() - v.last_seen < 10 * 60e3 ? 'Online Now' : 'Last Seen ' + ago(v.last_seen)} · ${plat(v.platform)} v${esc(v.version)}</div></div>
    </div>
    ${v.blocked ? `<div class="ann critical" style="margin-top:14px"><b>Blocked</b><span>${esc(v.block_reason || 'No reason given')}</span></div>` : ''}
    <div class="filters" style="margin-top:16px">
      <button class="btn sm primary" id="dMsg">Send Message</button>
      <button class="btn sm" id="dStar">${v.starred ? 'Remove Star' : 'Star'}</button>
      <button class="btn sm ${v.blocked ? '' : 'danger'}" id="dBlock">${v.blocked ? 'Unblock' : 'Block Device'}</button>
      <button class="btn sm danger" id="dErase">Erase Data</button>
    </div>
    <div class="grid g4" style="margin-top:6px">${kpi('Transfers', fmtN(v.transfers), fmtN(v.fails) + ' failed', true)}${kpi('Data', fmtB(v.bytes), fmtN(v.files) + ' files')}${kpi('App Opens', fmtN(v.sessions), 'Since ' + new Date(v.first_seen).toLocaleDateString('en-GB'))}${kpi('Active Days', fmtN(d.days.length), 'Last 90 days')}</div>
    <div class="tabs" id="dTabs">${['Info', 'Transfers', 'Activity', 'Errors', 'Feedback', 'Messages'].map((t, i) => `<button data-t="${i}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div>
    <div data-p="0">
      <div class="grid g2">
        <div class="card"><dl class="kv">
          <dt>Device Name</dt><dd>${esc(v.name || '—')}</dd><dt>Model</dt><dd>${esc(v.model || '—')}</dd><dt>System</dt><dd>${esc(v.os || '—')}</dd>
          <dt>App Version</dt><dd>v${esc(v.version)}</dd><dt>Language</dt><dd>${esc(v.lang || '—')}</dd><dt>Network</dt><dd>${esc(v.net || '—')}</dd>
          <dt>Location</dt><dd>${flag(v.country)} ${esc([v.city, v.region, country(v.country)].filter(Boolean).join(', '))}</dd><dt>Time Zone</dt><dd>${esc(v.tz || '—')}</dd>
          <dt>Usage Reports</dt><dd>${v.telemetry ? 'On' : 'Off (Private)'}</dd><dt>First Seen</dt><dd>${fmtD(v.first_seen)}</dd><dt>Last Seen</dt><dd>${fmtD(v.last_seen)}</dd>
          <dt>Device ID</dt><dd class="mono">${esc(v.id)}</dd></dl></div>
        <div class="card"><div class="form">
          <label>Your Label<input id="dLabel" value="${esc(v.label || '')}" placeholder="e.g. Office PC, Client — Ali"></label>
          <label>Private Note<textarea id="dNote" placeholder="Only you can see this">${esc(v.note || '')}</textarea></label>
          <button class="btn sm primary" id="dSave">Save</button></div>
          <h3 style="margin:18px 0 10px">Active Days (90)</h3><div class="cal">${cal.map(x => `<i class="${days.has(x) ? 'on' : ''}" title="${x}"></i>`).join('')}</div>
          <h3 style="margin:18px 0 10px">By Method</h3>${bars(d.methods.map(m => ({ k: method(m.method), v: m.n })))}
        </div>
      </div>
    </div>
    <div data-p="1" hidden><div class="card">${table(d.transfers, [['Time', r => fmtD(r.t)], ['Method', r => method(r.method)], ['Direction', r => r.dir === 'in' ? 'Received' : 'Sent'], ['Files', r => fmtN(r.files), 1], ['Size', r => fmtB(r.size), 1], ['Speed', r => r.ok ? speed(r.size, r.ms) : '—', 1], ['Result', r => okPill(r.ok) + (r.error ? ` <span class="tiny muted">${esc(r.error)}</span>` : '')]])}</div></div>
    <div data-p="2" hidden><div class="card"><div class="feed" style="max-height:none">${d.events.map(e => `<div><time>${fmtD(e.t)}</time><span class="pill gray">${esc(e.type)}</span><b>${esc(e.name)}</b><span class="mono muted ell">${esc(e.data)}</span></div>`).join('') || '<span class="muted">No activity recorded.</span>'}</div></div></div>
    <div data-p="3" hidden><div class="card">${table(d.errors, [['Time', r => fmtD(r.t)], ['Error', r => `<b>${esc(r.message)}</b>`], ['Where', r => esc(r.where_)], ['Version', r => esc(r.version)]], null, 'No errors from this device.')}</div></div>
    <div data-p="4" hidden>${d.feedback.map(f => `<div class="msg"><div class="h">${statusPill(f.status)} ${fmtD(f.t)}</div><div style="white-space:pre-wrap">${esc(f.text)}</div>${f.reply ? `<div class="reply"><b>Your Reply:</b> ${esc(f.reply)}</div>` : ''}</div>`).join('') || '<div class="card empty">No feedback from this device.</div>'}</div>
    <div data-p="5" hidden>${d.messages.map(m => `<div class="msg"><div class="h">${fmtD(m.t)} · ${m.read ? '<span class="pill ok">Read</span>' : m.delivered ? '<span class="pill">Delivered</span>' : '<span class="pill warn">Waiting</span>'}</div><b>${esc(m.title)}</b><div style="white-space:pre-wrap">${esc(m.text)}</div></div>`).join('') || '<div class="card empty">No messages sent to this device.</div>'}</div>
  `);
  $$('#dTabs button').forEach(b => b.onclick = () => { $$('#dTabs button').forEach(x => x.classList.toggle('on', x === b)); $$('[data-p]').forEach(p => p.hidden = p.dataset.p !== b.dataset.t); });
  const upd = async (body, msg) => { await act(() => api('devices/' + encodeURIComponent(id), { body }), msg); openDevice(id); if (page === 'devices') route(); };
  $('#dSave').onclick = () => upd({ label: $('#dLabel').value, note: $('#dNote').value }, 'Saved');
  $('#dStar').onclick = () => upd({ starred: !v.starred }, v.starred ? 'Star Removed' : 'Starred');
  $('#dBlock').onclick = () => { if (v.blocked) return upd({ blocked: false }, 'Unblocked'); const r = prompt('Reason shown to the user (optional):', 'This device has been blocked by the FILEJET team.'); if (r === null) return; upd({ blocked: true, reason: r }, 'Device Blocked'); };
  $('#dErase').onclick = async () => { if (!confirm('Erase every record for this device? This cannot be undone.')) return; await act(() => api('devices/' + encodeURIComponent(id), { method: 'DELETE' }), 'Data Erased'); closeDrawer(); route(); };
  $('#dMsg').onclick = () => msgForm([id]);
}

async function openError(g) {
  const occ = await act(() => api('errors/' + g.sig));
  drawer(`<h1 style="padding-right:44px">${esc(g.message)}</h1>
    <div class="filters" style="margin-top:12px">${statusPill(g.status)}<span class="muted">${fmtN(g.count)} reports · ${fmtN(g.devices)} devices · first ${fmtD(g.first)}</span></div>
    <div class="filters"><button class="btn sm primary" data-s="resolved">Mark Resolved</button><button class="btn sm" data-s="ignored">Ignore</button><button class="btn sm" data-s="open">Reopen</button></div>
    <label style="margin:8px 0 16px">Note<textarea id="eNote">${esc(g.note || '')}</textarea></label><button class="btn sm" id="eSave">Save Note</button>
    <h2 style="margin:20px 0 10px">Latest Reports</h2>
    ${occ.map(o => `<div class="msg"><div class="h">${fmtD(o.t)} · ${esc(o.dname || o.device.slice(0, 8))} · ${plat(o.platform)} v${esc(o.version)} · ${esc(o.where_)}</div>${o.stack ? `<pre>${esc(o.stack)}</pre>` : ''}</div>`).join('')}`);
  $$('#drawer [data-s]').forEach(b => b.onclick = async () => { await act(() => api('errors/' + g.sig, { body: { status: b.dataset.s } }), 'Updated'); closeDrawer(); route(); });
  $('#eSave').onclick = () => act(() => api('errors/' + g.sig, { body: { note: $('#eNote').value } }), 'Note Saved');
}

function annForm(a) {
  const dt = t => t ? new Date(t - new Date().getTimezoneOffset() * 60e3).toISOString().slice(0, 16) : '';
  drawer(`<h1>${a.id ? 'Edit Announcement' : 'New Announcement'}</h1><p class="muted">Shown as a banner at the top of the FILEJET app for the audience you choose.</p>
    <div class="form" style="margin-top:14px">
      <label>Title<input id="nT" value="${esc(a.title || '')}" placeholder="FILEJET 1.6 Is Here"></label>
      <label>Message<textarea id="nX" placeholder="What do you want people to know?">${esc(a.text || '')}</textarea></label>
      <div class="row"><label>Button Link<input id="nL" value="${esc(a.link || '')}" placeholder="https://…"></label><label>Button Text<input id="nLL" value="${esc(a.link_label || '')}" placeholder="Learn More"></label></div>
      <div class="row"><label>Style<select id="nLv"><option value="info">Info</option><option value="success">Success</option><option value="warning">Warning</option><option value="critical">Critical</option></select></label>
        <label>Platform<select id="nP"><option value="all">Everyone</option><option value="windows">Windows Only</option><option value="android">Android Only</option></select></label></div>
      <div class="row"><label>From Version<input id="nMin" value="${esc(a.min_v || '')}" placeholder="Any"></label><label>Up To Version<input id="nMax" value="${esc(a.max_v || '')}" placeholder="Any"></label></div>
      <label>Countries (Comma Separated)<input id="nC" value="${esc(a.countries || '')}" placeholder="Leave empty for all — e.g. PK, AE, US"></label>
      <div class="row"><label>Start<input type="datetime-local" id="nS" value="${dt(a.starts)}"></label><label>End<input type="datetime-local" id="nE" value="${dt(a.ends)}"></label></div>
      <div class="set-row"><div class="t"><b>Showing</b><span>Turn off to pause without deleting</span></div><button class="sw ${a.active === 0 ? '' : 'on'}" id="nA"></button></div>
      <div class="set-row"><div class="t"><b>Users Can Close It</b><span>Off keeps the banner until it ends</span></div><button class="sw ${a.dismissible === 0 ? '' : 'on'}" id="nD"></button></div>
      <h3>Preview</h3><div id="nPrev"></div>
      <div class="filters"><button class="btn primary" id="nSave">${a.id ? 'Save Changes' : 'Publish'}</button>${a.id ? '<button class="btn danger" id="nDel">Delete</button>' : ''}</div>
    </div>`);
  $('#nLv').value = a.level || 'info'; $('#nP').value = a.platform || 'all';
  $$('#drawer .sw').forEach(s => s.onclick = () => s.classList.toggle('on'));
  const prev = () => { $('#nPrev').innerHTML = `<div class="ann ${$('#nLv').value}"><div style="flex:1"><b>${esc($('#nT').value || 'Title')}</b><div>${esc($('#nX').value)}</div></div>${$('#nL').value ? `<span class="btn sm">${esc($('#nLL').value || 'Open')}</span>` : ''}</div>`; };
  $$('#drawer input,#drawer textarea,#drawer select').forEach(i => i.oninput = prev); prev();
  $('#nSave').onclick = async () => {
    const ts = v => v ? new Date(v).getTime() : null;
    await act(() => api('announcements', { body: { id: a.id, title: $('#nT').value, text: $('#nX').value, link: $('#nL').value, link_label: $('#nLL').value, level: $('#nLv').value, platform: $('#nP').value, min_v: $('#nMin').value, max_v: $('#nMax').value, countries: $('#nC').value, starts: ts($('#nS').value), ends: ts($('#nE').value), active: $('#nA').classList.contains('on'), dismissible: $('#nD').classList.contains('on') } }), a.id ? 'Saved' : 'Published');
    closeDrawer(); route();
  };
  if (a.id) $('#nDel').onclick = async () => { if (!confirm('Delete this announcement?')) return; await act(() => api('announcements/' + a.id, { method: 'DELETE' }), 'Deleted'); closeDrawer(); route(); };
}

function msgForm(ids) {
  drawer(`<h1>Send A Message</h1><p class="muted">${ids && ids.length ? `To ${ids.length} device${ids.length > 1 ? 's' : ''}. ` : ''}It pops up inside FILEJET the next time the app checks in.</p>
    <div class="form" style="margin-top:14px">${ids && ids.length ? '' : '<label>Device ID<input id="mId" placeholder="Paste a device ID"></label>'}
      <label>Title<input id="mT" value="Message From FILEJET"></label><label>Message<textarea id="mX"></textarea></label>
      <button class="btn primary" id="mSend">Send</button></div>`);
  $('#mSend').onclick = async () => {
    const list = ids && ids.length ? ids : [($('#mId').value || '').trim()];
    if (!$('#mX').value.trim()) return toast('Write A Message', true);
    if (list.length === 1) await act(() => api('devices/' + encodeURIComponent(list[0]) + '/message', { body: { title: $('#mT').value, text: $('#mX').value } }), 'Message Sent');
    else await act(() => api('devices/bulk', { body: { ids: list, action: 'message', title: $('#mT').value, text: $('#mX').value } }), 'Sent To ' + list.length + ' Devices');
    closeDrawer(); if (page === 'messages') route();
  };
}

function drawer(html) { $('#drawerBody').innerHTML = html; $('#drawer').hidden = false; $('.drawer-p').scrollTop = 0; }
function closeDrawer() { $('#drawer').hidden = true; }
$$('#drawer [data-close]').forEach(el => el.onclick = closeDrawer);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

boot();
