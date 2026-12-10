// FILEJET — app logic (desktop + phone/browser client share this file)
import { createHero } from './logo3d.js';
import { sfx } from './sfx.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = { get(k, d) { try { const v = localStorage.getItem('filejet.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('filejet.' + k, JSON.stringify(v)); } catch {} } };
const rid = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

// ---------------- icons (hand-drawn line set) ----------------
const P = {
  beam: '<circle cx="12" cy="12" r="6.5"/><path d="M5 19 19 5M14 5h5v5"/>',
  devices: '<rect x="2" y="4" width="13" height="10" rx="2"/><path d="M5 18h7"/><rect x="16" y="8" width="6" height="12" rx="1.6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1"/>',
  ip: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9v6M12 15V9h2.2a1.8 1.8 0 0 1 0 3.6H12"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  browser: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  clip: '<rect x="7" y="3" width="10" height="4" rx="1.5"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  windows: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  monitor: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 20.5h8M12 16.5v4"/><path d="m10 8 4 2-4 2z"/>',
  mouse: '<rect x="6" y="2.5" width="12" height="19" rx="6"/><path d="M12 6.5v3.5"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M8 16h8M10 13h4"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24">${P[n] || P.file}</svg>`;
function paintIcons(root = document) { for (const el of $$('i[data-i]', root)) { const t = document.createElement('template'); t.innerHTML = icon(el.dataset.i); const s = t.content.firstChild; if (el.className) s.classList.add(...el.className.split(' ').filter(Boolean)); el.replaceWith(s); } }

// ---------------- format helpers ----------------
function fmtB(n) { n = +n || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1024 && i < 4) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) : n) + ' ' + u[i]; }
const fmtS = b => fmtB(b) + '/s';
function fmtT(s) { if (!isFinite(s) || s < 0) return '—'; s = Math.round(s); if (s < 60) return s + 's'; const m = Math.floor(s / 60); if (m < 60) return m + 'm ' + (s % 60) + 's'; return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }
function fmtAgo(t) { const d = (Date.now() - t) / 1000; if (d < 60) return 'Just Now'; if (d < 3600) return Math.floor(d / 60) + ' Min Ago'; if (d < 86400) return Math.floor(d / 3600) + ' Hr Ago'; return new Date(t).toLocaleDateString(); }
function ftype(name) {
  const e = (String(name).split('.').pop() || '').toLowerCase();
  const g = /^(jpe?g|png|gif|webp|heic|bmp|svg|raw|tiff?)$/.test(e) ? 'img' : /^(mp4|mkv|mov|avi|webm|3gp|flv|wmv)$/.test(e) ? 'vid' : /^(mp3|wav|aac|flac|m4a|ogg|opus)$/.test(e) ? 'aud'
    : /^(pdf|docx?|xlsx?|pptx?|txt|csv|rtf|odt|md)$/.test(e) ? 'doc' : /^(zip|rar|7z|tar|gz|iso)$/.test(e) ? 'zip' : /^(apk|exe|msi|dmg|appimage|bat)$/.test(e) ? 'app' : 'oth';
  return { g, label: (e && e.length <= 4 ? e : 'FILE').toUpperCase() };
}
const ftBadge = name => { const f = ftype(name); return `<div class="ftype"><span>${esc(f.label)}</span></div>`; };
const linkify = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a data-url="$1">$1</a>');

// ---------------- role ----------------
const isDesktop = !!(window.beam && window.beam.desktop);
const Cap = window.Capacitor;
const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const FS = isNative ? Cap.Plugins.Filesystem : null;
document.body.classList.add(isDesktop ? 'role-desktop' : 'role-client');

// ---------------- UI primitives ----------------
function toast(title, text = '', kind = 'info', ic) {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = `<div class="ti">${icon(ic || (kind === 'ok' ? 'check' : kind === 'err' ? 'alert' : 'send'))}</div><div><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
  $('#toasts').prepend(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 4000);
  while ($('#toasts').children.length > 4) $('#toasts').lastChild.remove();
}
function modal(html, { onMount, dismiss = true } = {}) {
  const m = $('#modal'), b = $('#modalBody');
  b.innerHTML = html; paintIcons(b); m.hidden = false;
  const close = () => { m.hidden = true; b.innerHTML = ''; m.onclick = null; };
  m.onclick = e => { if (dismiss && e.target === m) close(); };
  $$('[data-close]', b).forEach(x => x.onclick = close);
  onMount && onMount(b, close);
  return close;
}
function confetti() {
  const cv = $('#confetti'), x = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  const cols = ['#1F6FFF', '#4FB8FF', '#A8C8FF', '#0B1530'];
  const ps = Array.from({ length: 110 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 3, c: cols[Math.random() * 4 | 0], a: Math.random() * 6, va: (Math.random() - .5) * .4, l: 1 }));
  let f = 0;
  (function tick() {
    x.clearRect(0, 0, cv.width, cv.height); f++;
    for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += 0.45; p.vx *= 0.99; p.a += p.va; p.l -= 0.012; x.save(); x.globalAlpha = Math.max(0, p.l); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); }
    if (f < 110) requestAnimationFrame(tick); else x.clearRect(0, 0, cv.width, cv.height);
  })();
  setTimeout(() => x.clearRect(0, 0, cv.width, cv.height), 3500); // never leave a frozen burst on screen
}
function openUrl(u) { if (isDesktop) beam.invoke('open:url', u); else window.open(u, '_blank'); }
document.addEventListener('click', e => { const a = e.target.closest('[data-url]'); if (a) { e.preventDefault(); openUrl(a.dataset.url); } });

// ---------------- navigation ----------------
let view = 'home';
function go(v) {
  if (!$('#v-' + v)) return;
  view = v;
  $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  $$('[data-go]').forEach(a => a.classList.toggle('on', a.dataset.go === v && (a.classList.contains('nav') || a.classList.contains('tab'))));
  if (v === 'chat') { unreadChat = 0; badges(); setTimeout(() => { const l = $('#chatList'); l.scrollTop = l.scrollHeight; }, 50); }
  if (v === 'global') G.ensure();
  sfx.tap();
}
document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(a.dataset.go); } });

// ---------------- transfers store ----------------
const T = new Map();
let unreadChat = 0, filter = 'all', speedHist = Array(60).fill(0), topSpeed = LS.get('top', 0), todayBytes = 0, filesCount = LS.get('files', 0);
function upsertT(t) {
  const prev = T.get(t.id);
  const now = performance.now();
  const cur = Object.assign(prev || { speed: 0, _d: 0, _t: now, created: Date.now() }, t);
  if (prev) {
    const dt = (now - cur._t) / 1000;
    if (dt > 0.25) { const inst = Math.max(0, (cur.done - cur._d) / dt); cur.speed = cur.speed ? cur.speed * 0.6 + inst * 0.4 : inst; cur._d = cur.done; cur._t = now; }
  } else { cur._d = cur.done || 0; }
  if (cur.state !== 'active') cur.speed = 0;
  T.set(cur.id, cur);
  if (!prev || prev._state !== cur.state) {
    if (cur.state === 'done' && (!prev || prev._state !== 'done')) {
      filesCount++; LS.set('files', filesCount); todayBytes += cur.size || 0;
      sfx.chime(); hero && hero.pulse();
      if (![...T.values()].some(x => x.state === 'active')) { if (cur.size > 0) confetti(); }
    }
    if (cur.state === 'active' && !prev) sfx.whoosh();
    if (cur.state === 'failed') { sfx.error(); toast('Transfer Failed', `${cur.name}${cur.error ? ' — ' + cur.error : ''}`, 'err'); }
    cur._state = cur.state;
    if (cur.state === 'done' || cur.state === 'failed') CL.track(cur);
  }
  scheduleRender();
  return cur;
}
let rq = 0;
function scheduleRender() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; renderT(); }); }
function tRow(t) {
  const pct = t.size ? Math.min(100, (t.done / t.size) * 100) : (t.state === 'done' ? 100 : 0);
  const eta = t.speed > 0 ? (t.size - t.done) / t.speed : Infinity;
  const st = t.state === 'active' ? `<span>${fmtS(t.speed)}</span><span>${fmtT(eta)} Left</span>` : `<span class="state ${t.state}">${({ done: 'Completed', failed: 'Failed', cancelled: 'Cancelled', paused: 'Interrupted', queued: 'Queued', waiting: 'Waiting' })[t.state] || t.state}</span>`;
  const act = [];
  if (t.state === 'active' && t.cancel !== false) act.push(`<button class="mini" data-cancel="${esc(t.id)}" title="Cancel">${icon('stop')}</button>`);
  if (t.state === 'done' && t.path && isDesktop) act.push(`<button class="mini" data-show="${esc(t.path)}" title="Show In Folder">${icon('folder')}</button>`);
  if (t.state === 'done' && t.nativePath) act.push(`<button class="mini" data-nopen="${esc(t.id)}" title="Saved">${icon('check')}</button>`);
  return `<div class="tr ${t.state}" data-id="${esc(t.id)}">${ftBadge(t.name)}<div class="tr-main"><div class="tr-top"><span class="tr-name">${esc(t.name)}</span><span class="tr-dir ${t.dir}">${t.dir === 'in' ? 'From ' : 'To '}${esc(t.peer || '')}</span></div>
    <div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="tr-sub"><span>${fmtB(t.done)} / ${fmtB(t.size)}</span>${st}</div></div><div class="tr-act"><span class="stub ${t.state}">${t.state === 'done' ? icon('check') : t.state === 'failed' || t.state === 'cancelled' ? icon('x') : pct.toFixed(0) + '<small>%</small>'}</span>${act.join('')}</div></div>`;
}
function renderT() {
  const all = [...T.values()].sort((a, b) => (b.state === 'active') - (a.state === 'active') || b.created - a.created);
  const list = all.filter(t => filter === 'all' || t.dir === filter);
  morph($('#tList'), list.slice(0, 200), 'Nothing transferring right now. Drop something to send it.');
  if (isDesktop) morph($('#miniList'), all.slice(0, 4), 'No transfers yet — drop files above to send them.');
  const g = all.filter(t => t.global);
  morph($('#gList'), g.slice(0, 50), 'Nothing sent globally yet.');
  P2P.render();
  if (!isDesktop) morph($('#cIncoming'), all.filter(t => t.dir === 'in').slice(0, 30), 'Files your PC sends will land here automatically.');
  const active = all.filter(t => t.state === 'active');
  const speed = active.reduce((s, t) => s + (t.speed || 0), 0);
  $('#ssSpeed').textContent = fmtS(speed);
  $('#ssActive').textContent = active.length;
  $('#ssDone').textContent = all.filter(t => t.state === 'done').length;
  if (isDesktop) { $('#hsSpeed').textContent = speed ? fmtS(speed) : '—'; $('#hsFiles').textContent = filesCount; }
  hero && hero.setActive(active.length > 0);
  badges();
}
function morph(box, items, emptyText) {
  if (!box) return;
  if (!items.length) { if (!box.querySelector('.empty-s')) box.innerHTML = `<div class="empty-s">${icon('bolt')}${esc(emptyText)}</div>`; return; }
  const empty = box.querySelector('.empty-s'); if (empty) empty.remove();
  const want = new Set(items.map(t => t.id));
  for (const el of [...box.children]) if (!want.has(el.dataset.id)) el.remove();
  items.forEach((t, i) => {
    let el = [...box.children].find(c => c.dataset.id === t.id);
    const html = tRow(t);
    if (!el) { const tp = document.createElement('template'); tp.innerHTML = html; el = tp.content.firstChild; }
    else if (el._h !== html) {
      if (el.className !== `tr ${t.state}`) el.className = `tr ${t.state}`;
      const bar = el.querySelector('.bar i'); const tp = document.createElement('template'); tp.innerHTML = html; const nu = tp.content.firstChild;
      bar.style.width = nu.querySelector('.bar i').style.width;
      el.querySelector('.tr-sub').innerHTML = nu.querySelector('.tr-sub').innerHTML;
      el.querySelector('.tr-act').innerHTML = nu.querySelector('.tr-act').innerHTML;
    }
    el._h = html;
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
  });
}
function badges() {
  const act = [...T.values()].filter(t => t.state === 'active').length;
  for (const id of ['#badgeTransfers', '#badgeTransfersC']) { const b = $(id); if (b) b.textContent = act || ''; }
  for (const id of ['#badgeChat', '#badgeChatC']) { const b = $(id); if (b) b.textContent = unreadChat || ''; }
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cancel]'); if (c) { const t = T.get(c.dataset.cancel); if (t && t.onCancel) t.onCancel(); else if (isDesktop) beam.invoke('transfer:cancel', c.dataset.cancel); }
  const s = e.target.closest('[data-show]'); if (s && isDesktop) beam.invoke('show:path', s.dataset.show);
});
$$('#tFilter button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#tFilter button').forEach(x => x.classList.toggle('on', x === b)); renderT(); });

// speed chart (1 sample/sec)
setInterval(() => {
  const sp = [...T.values()].filter(t => t.state === 'active').reduce((s, t) => s + (t.speed || 0), 0);
  // decay speeds of stalled transfers
  for (const t of T.values()) if (t.state === 'active' && performance.now() - t._t > 1500) { t.speed *= 0.5; }
  speedHist.push(sp); speedHist.shift();
  if (sp > topSpeed) { topSpeed = sp; LS.set('top', topSpeed); }
  drawChart();
  if (isDesktop) { $('#statToday').textContent = fmtB(todayBytes); $('#statTop').textContent = topSpeed ? fmtS(topSpeed) : '—'; $('#statMeter').style.width = Math.min(100, todayBytes / (1 << 30) * 100) + '%'; }
  if ([...T.values()].some(t => t.state === 'active')) scheduleRender();
}, 1000);
function drawChart() {
  const cv = $('#speedChart'); if (!cv || !cv.offsetWidth) return;
  const dpr = devicePixelRatio || 1, w = cv.offsetWidth, h = cv.offsetHeight; cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'); x.scale(dpr, dpr);
  const mx = Math.max(...speedHist, 1);
  const pts = speedHist.map((v, i) => [i / (speedHist.length - 1) * w, h - 4 - (v / mx) * (h - 12)]);
  const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#1F6FFF'); g.addColorStop(1, '#4FB8FF');
  x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const [px, py] = pts[i - 1], [cx, cy] = pts[i]; x.quadraticCurveTo(px, py, (px + cx) / 2, (py + cy) / 2); }
  x.lineTo(w, pts[pts.length - 1][1]);
  x.strokeStyle = g; x.lineWidth = 2.5; x.stroke();
  x.lineTo(w, h); x.lineTo(0, h); x.closePath();
  const fg = x.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, 'rgba(31,111,255,.22)'); fg.addColorStop(1, 'rgba(31,111,255,0)');
  x.fillStyle = fg; x.fill();
}

// ---------------- chat (shared rendering) ----------------
const chat = [];
function addMsg(m) {
  if (chat.some(c => c.key && c.key === m.key)) return;
  chat.push(m); if (chat.length > 400) chat.shift();
  const list = $('#chatList'); const empty = list.querySelector('.empty-s'); if (empty) empty.remove();
  const el = document.createElement('div');
  el.className = 'msg' + (m.me ? ' me' : '');
  el.innerHTML = `${linkify(m.text)}<small>${m.me ? 'You' : esc(m.fromName || 'Device')} · ${new Date(m.time || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>`;
  el.onclick = e => { if (e.target.closest('a')) return; copyText(m.text); el.classList.add('copied'); setTimeout(() => el.classList.remove('copied'), 1200); };
  list.appendChild(el); list.scrollTop = list.scrollHeight;
  if (!m.me) { sfx.pop(); if (view !== 'chat') { unreadChat++; badges(); toast('New Message', `${m.fromName}: ${m.text.slice(0, 80)}`, 'info', 'chat'); } }
}
async function copyText(t) { try { if (isDesktop) await beam.invoke('clip:write', t); else await navigator.clipboard.writeText(t); } catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } }
async function readClip() { try { return isDesktop ? await beam.invoke('clip:read') : await navigator.clipboard.readText(); } catch { return ''; } }
$('#chatPaste').onclick = async () => { const t = await readClip(); if (t) { $('#chatText').value = t; $('#chatText').focus(); } else toast('Clipboard Empty', 'Nothing to paste right now.'); };
function textSheet(onSend) {
  modal(`<div class="sheet-h"><b>Send Text</b><button class="mini" data-close>${icon('x')}</button></div>
  <textarea id="tsText" placeholder="Type or paste text, a link, an OTP…"></textarea>
  <div class="acts"><button class="btn" id="tsPaste">${icon('clip')}Paste</button><button class="btn primary" id="tsSend">${icon('send')}<span>Send Now</span></button></div>`, {
    onMount(b, close) {
      setTimeout(() => $('#tsText', b).focus(), 100);
      $('#tsPaste', b).onclick = async () => { $('#tsText', b).value = await readClip(); };
      $('#tsSend', b).onclick = () => { const t = $('#tsText', b).value.trim(); if (!t) return; onSend(t); close(); };
    }
  });
}

// =====================================================================
// GLOBAL BEAM — WebRTC peer-to-peer through any router (PeerJS signalling)
// =====================================================================
const G = {
  peer: null, code: LS.get('gcode', null), started: false, out: null, sinks: new Map(),
  alpha: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  newCode() { this.code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => this.alpha[b % 32]).join(''); LS.set('gcode', this.code); },
  ensure() { if (!this.started) this.start(); },
  ls: [],
  emit(...a) { this.ls.forEach(f => { try { f(...a); } catch (e) { console.warn(e); } }); },
  state(el, cls, text) { const s = $(el); s.className = 'g-state ' + cls; s.innerHTML = `<span class="dot"></span>${esc(text)}`; this.emit('state', el, cls, text); },
  start() {
    if (!window.Peer) { this.state('#gRecvState', 'bad', 'Global Engine Unavailable'); return; }
    this.started = true;
    if (!this.code) this.newCode();
    $('#gMyCode').textContent = this.code;
    this.state('#gRecvState', 'wait', 'Connecting To Global Network…');
    try { this.peer && this.peer.destroy(); } catch {}
    this.emit('code', this.code);
    const peer = this.peer = new Peer('filejet-' + this.code.toLowerCase(), { debug: 0, ...(window.FILEJET_PEER || {}), config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } });
    RL.listen(this.code);
    peer.on('open', () => { this.backoff = 0; if (!this.linkedIn) this.state('#gRecvState', 'ok', 'Ready — Waiting For Sender'); });
    peer.on('connection', conn => this.wire(conn, 'in'));
    peer.on('disconnected', () => { if (!RL.listening) this.state('#gRecvState', 'wait', 'Reconnecting…'); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch {} }, Math.max(3000, this.backoff || 0)); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') { this.newCode(); this.start(); return; }
      if (e.type === 'peer-unavailable') { const f = this.pendingFallback; this.pendingFallback = null; if (f && RL.enabled()) { f(); return; } this.state('#gSendState', 'bad', 'Code Not Found — Is The Receiver Open?'); sfx.error(); return; }
      if (!RL.listening) this.state('#gRecvState', 'bad', navigator.onLine === false ? 'No Internet — Use Wi-Fi Or Offline Mode' : 'Offline — Retrying…');
      this.backoff = Math.min(60000, (this.backoff || 4000) * 2);
      setTimeout(() => { if (peer === this.peer && (peer.destroyed || peer.disconnected)) this.start(); }, this.backoff);
    });
  },
  connect(code) {
    this.ensure();
    code = code.toUpperCase();
    if (code === this.code) { toast('That\'s Your Own Code', 'Enter the receiver\'s code instead.', 'err'); return; }
    if (CL.blocked) { this.state('#gSendState', 'bad', 'Global Send Is Blocked On This Device'); return; }
    if (CL.cfg.maintenance || CL.cfg.flags.globalSend === false) { this.state('#gSendState', 'bad', 'Global Send Is Paused — Try Again Later'); return; }
    if (navigator.onLine === false) { this.state('#gSendState', 'bad', 'No Internet — Use Wi-Fi Or Offline Mode'); return; }
    CL.feature('globalSend');
    this.state('#gSendState', 'wait', 'Connecting To ' + code + '…');
    const att = { done: false, pj: null, rc: null };
    this.attempt = att;
    const win = conn => { if (att.done) return false; att.done = true; this.pendingFallback = null; for (const c of [att.pj, att.rc]) if (c && c !== conn) { c._dead = true; try { c.close(); } catch {} } return true; };
    const viaRelay = () => {
      if (att.done || att.rc || !RL.enabled() || this.attempt !== att) return;
      this.state('#gSendState', 'wait', 'Connecting Through FILEJET Cloud…');
      const rc = att.rc = RL.join(code);
      rc.on('open', () => { if (!win(rc)) { rc._dead = true; rc.close(); } });
      rc.on('error', m => { if (!att.done && this.attempt === att) { this.state('#gSendState', 'bad', (m && m.message) || 'Could Not Reach ' + code + ' — Try Again'); sfx.error(); } });
      this.wire(rc, 'out', code);
    };
    const direct = () => {
      if (att.done || this.attempt !== att) return;
      const pj = att.pj = this.peer.connect('filejet-' + code.toLowerCase(), { reliable: true, serialization: 'raw', metadata: { name: myName() } });
      pj.on('open', () => { if (!win(pj)) { pj._dead = true; pj.close(); } });
      this.pendingFallback = viaRelay;
      this.wire(pj, 'out', code);
      setTimeout(viaRelay, Math.max(2, +CL.cfg.relayFallbackSeconds || 8) * 1000);
    };
    if (this.peer && this.peer.open) direct(); else if (this.peer) this.peer.once('open', direct);
    setTimeout(() => { if (!att.done && !(this.peer && this.peer.open)) viaRelay(); }, 3500);
    setTimeout(() => { if (!att.done && this.attempt === att) this.state('#gSendState', 'bad', 'Could Not Reach ' + code + ' — Is The Receiver Open?'); }, 40000);
  },
  wire(conn, dir, code) {
    let peerName = (conn.metadata && conn.metadata.name) || code || 'Peer';
    let cur = null;
    const via = () => conn.relay ? ' · Cloud Relay' : '';
    conn.on('open', () => {
      if (conn._dead) return;
      if (dir === 'in') this.linkedIn = (this.linkedIn || 0) + 1;
      const dc = conn.dataChannel; dc.binaryType = 'arraybuffer'; dc.bufferedAmountLowThreshold = 1 << 20;
      dc.send(JSON.stringify({ t: 'hello', name: myName() }));
      if (dir === 'out') {
        this.out = conn; sfx.link();
        this.state('#gSendState', 'ok', 'Linked With ' + peerName + via());
        $('#gDrop').hidden = false; $('#gPeerName').textContent = 'Sending to ' + peerName;
      } else { this.state('#gRecvState', 'ok', 'Linked With ' + peerName + via()); sfx.link(); CL.feature(conn.relay ? 'relayReceive' : 'globalReceive'); if (!P2P.open) toast('Global Link', peerName + ' connected to you.', 'ok', 'globe'); }
      this.emit('link', dir, peerName, conn);
    });
    conn.on('data', async data => {
      if (typeof data === 'string') {
        let m; try { m = JSON.parse(data); } catch { return; }
        if (m.t === 'hello') { peerName = m.name || peerName; conn._peerName = peerName; this.emit('link', dir, peerName, conn); if (conn._dead) return; if (dir === 'out') { this.state('#gSendState', 'ok', 'Linked With ' + peerName + via()); $('#gPeerName').textContent = 'Sending to ' + peerName; } else this.state('#gRecvState', 'ok', 'Linked With ' + peerName + via()); }
        else if (m.t === 'meta') { cur = await this.openSink(m, peerName, conn); }
        else if (m.t === 'end') { const s = cur; cur = null; if (s) { await s.finish(); try { conn.dataChannel.send(JSON.stringify({ t: 'ack', fid: m.fid })); } catch {} } }
        else if (m.t === 'ack') { const w = this.acks && this.acks.get(m.fid); if (w) w(); }
        else if (m.t === 'text') addMsg({ text: m.text, fromName: peerName, time: Date.now() });
        return;
      }
      if (cur) cur.push(data);
    });
    conn.on('close', () => {
      if (conn._dead) return;
      if (dir === 'in' && conn._counted !== false) { this.linkedIn = Math.max(0, (this.linkedIn || 1) - 1); conn._counted = false; }
      this.emit('unlink', dir, peerName, conn);
      if (dir === 'out') { this.out = null; $('#gDrop').hidden = true; this.state('#gSendState', 'bad', 'Disconnected'); }
      else this.state('#gRecvState', 'ok', 'Ready — Waiting For Sender');
      for (const t of T.values()) if (t.global && t.state === 'active' && t.gconn === conn) upsertT({ id: t.id, state: 'failed', error: 'Link Lost' });
    });
    conn.on('error', () => { if (dir === 'out' && !conn._dead && this.out === conn) this.state('#gSendState', 'bad', 'Connection Error'); });
  },
  async openSink(m, peerName, conn) {
    const t = upsertT({ id: 'g' + m.fid, dir: 'in', name: m.name, size: m.size, done: 0, state: 'active', peer: peerName + (P2P.open ? '' : conn && conn.relay ? ' (Cloud)' : ' (Global)'), global: true, relay: !!(conn && conn.relay), p2p: P2P.open, cancel: false });
    let queue = Promise.resolve(), buf = [], bufLen = 0, written = 0;
    const FLUSH = 4 << 20;
    let sink;
    if (isDesktop) {
      const id = await beam.invoke('gfile:open', { name: m.name, size: m.size, peer: peerName, rel: m.rel });
      sink = {
        write: (u8, off) => beam.invoke('gfile:write', { id, data: u8, offset: off }),
        close: async ok => { const p = await beam.invoke('gfile:close', { id, ok }); upsertT({ id: t.id, path: p }); }
      };
    } else if (isNative) {
      const path = await nativeUniquePath(m.name);
      const dir = saveBase.directory;
      await FS.writeFile({ path, data: '', directory: dir, recursive: true });
      sink = { write: async u8 => FS.appendFile({ path, data: await b64(u8), directory: dir }), close: async () => upsertT({ id: t.id, nativePath: path }) };
    } else {
      const parts = [];
      sink = { write: async u8 => parts.push(u8), close: async ok => { if (ok) saveBlob(new Blob(parts), m.name); } };
    }
    const flush = () => {
      if (!bufLen) return queue;
      const u8 = new Uint8Array(bufLen); let o = 0; for (const b of buf) { u8.set(new Uint8Array(b), o); o += b.byteLength; }
      const off = written; written += bufLen; buf = []; bufLen = 0;
      queue = queue.then(() => sink.write(u8, off));
      return queue;
    };
    let got = 0, last = 0;
    return {
      push(ab) { buf.push(ab); bufLen += ab.byteLength; got += ab.byteLength; if (bufLen >= FLUSH) flush(); const n = performance.now(); if (n - last > 150) { last = n; upsertT({ id: t.id, done: got }); } },
      async finish() { flush(); await queue; await sink.close(true); upsertT({ id: t.id, done: m.size, state: 'done' }); }
    };
  },
  async sendFiles(files) {
    const conn = this.out; if (!conn || !conn.open) { toast('Not Linked', 'Connect to a receiver code first.', 'err'); return; }
    const dc = conn.dataChannel;
    this.acks = this.acks || new Map();
    for (const f of files) {
      const fid = rid(8);
      const t = upsertT({ id: 'g' + fid, dir: 'out', name: f.name, size: f.size, done: 0, state: 'active', peer: conn._peerName || 'Receiver', global: true, gconn: conn, relay: !!conn.relay, p2p: P2P.open });
      const lim = (+CL.cfg.relayMaxMB || 4096) * 1048576;
      if (conn.relay && f.size > lim) { upsertT({ id: t.id, state: 'failed', error: 'Too Big For Cloud Relay (Max ' + fmtB(lim) + ')' }); continue; }
      let stop = false; t.onCancel = () => { stop = true; };
      dc.send(JSON.stringify({ t: 'meta', fid, name: f.name, size: f.size, rel: f.webkitRelativePath || '' }));
      const READ = 2 << 20, PIECE = conn.relay ? 256 << 10 : 64 << 10;
      let off = 0, last = 0;
      try {
        while (off < f.size && !stop) {
          const ab = await f.slice(off, off + READ).arrayBuffer();
          for (let p = 0; p < ab.byteLength; p += PIECE) {
            if (dc.bufferedAmount > (12 << 20)) await new Promise(r => { dc.onbufferedamountlow = () => { dc.onbufferedamountlow = null; r(); }; });
            if (dc.readyState !== 'open') throw new Error('Link Lost');
            dc.send(ab.slice(p, p + PIECE));
          }
          off += ab.byteLength;
          const n = performance.now(); if (n - last > 150) { last = n; upsertT({ id: t.id, done: off - dc.bufferedAmount }); }
        }
        if (stop) { upsertT({ id: t.id, state: 'cancelled' }); try { conn.close(); } catch {} return; }
        const acked = new Promise(r => this.acks.set(fid, r));
        dc.send(JSON.stringify({ t: 'end', fid }));
        await acked;
        upsertT({ id: t.id, done: f.size, state: 'done' });
      } catch (e) { upsertT({ id: t.id, state: 'failed', error: e.message }); return; }
    }
  }
};
function b64(u8) { return new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(new Blob([u8])); }); }
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000); }

// =====================================================================
// PHONE TO PHONE — Receive shows a QR, Send scans it (runs on the Global engine)
// =====================================================================
const P2P = {
  open: false, mode: null, since: 0, linked: null,
  url(code) { return 'https://filejet.nexorallc.co/get#g=' + code; },
  show(mode) {
    CL.feature(mode === 'recv' ? 'phoneToPhoneReceive' : 'phoneToPhoneSend');
    this.mode = mode; this.open = true; this.since = Date.now(); this.linked = null;
    $('#p2pTitle').textContent = mode === 'recv' ? 'Receive' : 'Send';
    $('#p2pRecv').hidden = mode !== 'recv'; $('#p2pSend').hidden = mode !== 'send';
    $('#p2pList').innerHTML = ''; $('#p2p').hidden = false; sfx.pop();
    G.ensure();
    if (mode === 'recv') { this.drawCode(G.code); this.mirror($('#gRecvState')); }
  },
  hide() { this.open = false; this.linked = null; $('#p2p').hidden = true; statusPill(); if (this.mode === 'send' && G.out) { try { G.out.close(); } catch {} } this.mode = null; },
  drawCode(code) { if (!code) return; $('#p2pCode').textContent = code; drawQR($('#p2pQR'), this.url(code)); },
  mirror(el) { if (!el) return; const s = $('#p2pState'); s.className = el.className; s.innerHTML = el.innerHTML; },
  sendTo(code) {
    this.show('send');
    $('#p2pPeer').textContent = 'Connecting…'; $('#p2pPeerSub').textContent = 'Code ' + code;
    $$('#p2pSend .p2p-acts .btn').forEach(b => b.disabled = true);
    G.connect(code);
  },
  render() {
    if (!this.open) return;
    const list = [...T.values()].filter(t => t.global && t.created >= this.since - 500).sort((a, b) => b.created - a.created);
    if (list.length) morph($('#p2pList'), list.slice(0, 40), ''); else $('#p2pList').innerHTML = '';
    const act = list.some(t => t.state === 'active'), done = list.length && list.every(t => t.state === 'done');
    if (this.linked && list.length) {
      const s = $('#p2pState');
      if (act) { s.className = 'g-state wait'; s.innerHTML = `<span class="dot"></span>${this.mode === 'send' ? 'Sending' : 'Receiving'} ${list.filter(t => t.state === 'active').length} File(s)…`; }
      else if (done) { s.className = 'g-state ok'; s.innerHTML = `<span class="dot"></span>${list.length} File${list.length > 1 ? 's' : ''} ${this.mode === 'send' ? 'Sent' : 'Received'}`; }
    }
  }
};
G.ls.push((ev, a, b) => {
  if (ev === 'link' || ev === 'unlink') setTimeout(statusPill, 0);
  if (ev === 'code' && $('#gQR')) drawQR($('#gQR'), P2P.url(a));
  if (ev === 'code' && P2P.open && P2P.mode === 'recv') P2P.drawCode(a);
  if (ev === 'state' && P2P.open && !P2P.linked) { if ((P2P.mode === 'recv' && a === '#gRecvState') || (P2P.mode === 'send' && a === '#gSendState')) P2P.mirror($(a)); }
  if (ev === 'state' && P2P.open && P2P.mode === 'send' && a === '#gSendState' && b === 'bad') { $('#p2pPeer').textContent = 'Could Not Connect'; }
  if (ev === 'link' && P2P.open) {
    const dir = a, name = b;
    if ((P2P.mode === 'send' && dir === 'out') || (P2P.mode === 'recv' && dir === 'in')) {
      P2P.linked = name;
      const s = $('#p2pState'); s.className = 'g-state ok'; s.innerHTML = `<span class="dot"></span>Linked With ${esc(name)}`;
      if (P2P.mode === 'send') { $('#p2pPeer').textContent = name; $('#p2pPeerSub').textContent = 'Connected · Choose what to send'; $$('#p2pSend .p2p-acts .btn').forEach(x => x.disabled = false); }
      else { $('#p2pRecv .p2p-tip').innerHTML = `<b>${esc(name)}</b> is connected. Files will arrive here.`; }
    }
  }
  if (ev === 'unlink' && P2P.open && P2P.linked) {
    if ((P2P.mode === 'send' && a === 'out') || (P2P.mode === 'recv' && a === 'in')) {
      P2P.linked = null;
      if (P2P.mode === 'send') { $('#p2pPeerSub').textContent = 'Disconnected'; $$('#p2pSend .p2p-acts .btn').forEach(x => x.disabled = true); }
      else { $('#p2pRecv .p2p-tip').innerHTML = 'On the other phone, open FILEJET and tap <b>Send</b>.'; P2P.mirror($('#gRecvState')); }
    }
  }
});
function parseP2P(s) {
  s = String(s || '').trim();
  let m = s.match(/[#&?]g=([A-Za-z0-9]{6})\b/) || s.match(/^FILEJET:([A-Za-z0-9]{6})$/i) || s.match(/^([A-HJ-NP-Za-hj-np-z2-9]{6})$/);
  return m ? m[1].toUpperCase() : null;
}
function p2pTypeCode() {
  closeScanner();
  modal(`<div class="sheet-h"><b>Enter Their Code</b><button class="mini" data-close>${icon('x')}</button></div>
    <p class="lead">Type the 6-letter code shown under the QR on the other phone.</p>
    <input id="p2pCodeIn" class="mono" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC234" style="text-align:center;font-size:24px;letter-spacing:.2em;height:56px;margin:12px 0">
    <div class="acts"><button class="btn" data-close>Cancel</button><button class="btn primary" id="p2pCodeGo">${icon('send')}<span>Connect</span></button></div>`, {
    onMount(b, close) {
      const inp = $('#p2pCodeIn', b); setTimeout(() => inp.focus(), 100);
      inp.oninput = () => { inp.value = inp.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6); };
      const go = () => { const c = parseP2P(inp.value); if (!c) { toast('Enter The Full Code', 'Codes have 6 letters and numbers.', 'err'); return; } close(); P2P.sendTo(c); };
      $('#p2pCodeGo', b).onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
    }
  });
}
(function p2pUI() {
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  on('#pRecv', () => P2P.show('recv'));
  on('#pSend', () => openScanner('p2p'));
  on('#p2pClose', () => P2P.hide());
  on('#scanType', p2pTypeCode);
  on('#p2pFiles', () => $('#p2pIn').click());
  on('#p2pMedia', () => $('#p2pMediaIn').click());
  ['#p2pIn', '#p2pMediaIn'].forEach(id => { const el = $(id); if (el) el.onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) G.sendFiles(f); }; });
})();

// =====================================================================
// AUTOMATIC UPDATES — Windows: electron-updater · Android: download the new APK
// =====================================================================
const UPD = {
  cur: null, latest: null, apk: null, state: 'idle', busy: false,
  get auto() { return LS.get('autoUpd', true); },
  set auto(v) { LS.set('autoUpd', !!v); },
  newer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; },
  ui(title, text, btn, kind) {
    $('#updTitle').textContent = title; $('#updText').textContent = text;
    const b = $('#updBtn'); b.querySelector('span').textContent = btn || 'Check Now'; b.dataset.act = kind || 'check'; b.disabled = kind === 'busy';
  },
  async init() {
    if (!isDesktop && !isNative) return;
    $('#updCard').hidden = false;
    const sw = $('#updAuto'); const paint = () => sw.classList.toggle('on', this.auto); paint();
    sw.onclick = () => { this.auto = !this.auto; paint(); sfx.tick(); if (this.auto) this.check(false); };
    $('#updBtn').onclick = () => { const a = $('#updBtn').dataset.act; if (a === 'install') this.install(); else if (a === 'download') this.download(); else if (a === 'site') openUrl('https://filejet.nexorallc.co/download.html'); else this.check(true); };
    if (isNative) { try { this.cur = (await Cap.Plugins.App.getInfo()).version; } catch {} }
    if (this.cur && !isDesktop) $('#aboutVer').textContent = 'v' + this.cur;
    this.ui('FILEJET ' + (this.cur || ''), 'Checking for updates…', 'Check Now', 'busy');
    setTimeout(() => this.check(false), 6000);
    setInterval(() => this.check(false), 6 * 3600e3);
  },
  async check(manual) {
    if (this.busy || this.state === 'ready' || this.state === 'downloading') return;
    this.busy = true;
    try {
      if (isDesktop) {
        const r = await beam.invoke('update:check', { download: this.auto });
        this.cur = r.current;
        if (r.state === 'dev') this.ui('FILEJET ' + r.current, 'Development build — updates are off.', 'Check Now', 'check');
        else if (r.state === 'store') this.ui('FILEJET ' + r.current, 'Updates Are Delivered By The Microsoft Store.', 'Check Now', 'check');
        else if (r.state === 'portable') {
          if (r.version && this.newer(r.version, r.current)) { this.ui('FILEJET ' + r.version + ' Is Available', 'This portable copy updates by download.', 'Download', 'site'); if (manual || !this.notified) { this.notified = true; toast('Update Available', 'FILEJET ' + r.version + ' is out. Get it from the website.', 'info', 'download'); } }
          else this.ui('FILEJET Is Up To Date', 'Version ' + r.current, 'Check Now', 'check');
        } else if (r.state === 'error') this.ui('Could Not Check', r.message || 'Try again later.', 'Check Now', 'check');
        else this.ui('Checking…', 'Looking for a new version.', 'Check Now', 'busy');
      } else if (isNative) {
        const res = await fetch('https://api.github.com/repos/maxroorr/filejet/releases/latest', { cache: 'no-store' });
        if (!res.ok) throw new Error('GitHub ' + res.status);
        const j = await res.json(); const v = String(j.tag_name || '').replace(/^v/, '');
        const a = (j.assets || []).find(x => /\.apk$/i.test(x.name));
        this.latest = v; this.apk = a && a.browser_download_url;
        if (this.cur && v && this.apk && this.newer(v, this.cur)) {
          this.ui('FILEJET ' + v + ' Is Available', 'You have ' + this.cur + '.', 'Update Now', 'download');
          if (this.auto) this.download(); else if (manual) toast('Update Available', 'FILEJET ' + v + ' is ready to download.', 'info', 'download');
        } else this.ui('FILEJET Is Up To Date', 'Version ' + (this.cur || '—'), 'Check Now', 'check');
      }
    } catch (e) { this.ui('Could Not Check', 'No internet, or GitHub is busy. Try again later.', 'Check Now', 'check'); if (manual) toast('Could Not Check For Updates', e.message, 'err'); }
    finally { this.busy = false; }
  },
  onDesktop(d) {
    if (d.state === 'available') { this.state = 'available'; if (this.auto) this.ui('Downloading FILEJET ' + d.version, 'Starting…', 'Downloading', 'busy'); else this.ui('FILEJET ' + d.version + ' Is Available', 'You have ' + (this.cur || '') + '.', 'Download', 'download'); this.ver = d.version; }
    else if (d.state === 'downloading') { this.state = 'downloading'; this.ui('Downloading FILEJET ' + (this.ver || ''), d.percent + '% downloaded', 'Downloading', 'busy'); }
    else if (d.state === 'ready') { this.state = 'ready'; this.ver = d.version; this.ui('FILEJET ' + d.version + ' Is Ready', 'Installs when you close FILEJET, or restart now.', 'Restart Now', 'install'); this.prompt(); }
    else if (d.state === 'none') { this.state = 'idle'; this.ui('FILEJET Is Up To Date', 'Version ' + (d.current || this.cur || ''), 'Check Now', 'check'); }
    else if (d.state === 'error') { this.state = 'idle'; this.ui('Could Not Update', d.message || 'Try again later.', 'Check Now', 'check'); }
  },
  prompt() {
    sfx.link();
    modal(`<div class="knock-art">${icon('download')}</div><h3 class="c">FILEJET ${esc(this.ver || this.latest || '')} Is Ready</h3>
      <p class="lead">${isDesktop ? 'Restart now to finish updating. Nothing you are sending will be lost if you wait — it also installs when you close FILEJET.' : 'Tap Install to update FILEJET. Your files and settings stay as they are.'}</p>
      <div class="acts"><button class="btn" data-close>Later</button><button class="btn primary" id="updGo">${icon('check')}<span>${isDesktop ? 'Restart Now' : 'Install'}</span></button></div>`, {
      onMount(b, close) { $('#updGo', b).onclick = () => { close(); UPD.install(); }; }
    });
  },
  async download() {
    if (isDesktop) { this.ui('Downloading…', 'Starting…', 'Downloading', 'busy'); try { await beam.invoke('update:download'); } catch (e) { this.ui('Could Not Download', e.message, 'Check Now', 'check'); } return; }
    if (!isNative || !this.apk || this.state === 'downloading') return;
    this.state = 'downloading'; this.ui('Downloading FILEJET ' + this.latest, 'This takes a few seconds.', 'Downloading', 'busy');
    try {
      const FSP = Cap.Plugins.Filesystem;
      const r = await FSP.downloadFile({ url: this.apk, path: 'filejet-update.apk', directory: 'CACHE', recursive: true });
      this.file = r.path || (await FSP.getUri({ path: 'filejet-update.apk', directory: 'CACHE' })).uri;
      this.state = 'ready'; this.ver = this.latest;
      this.ui('FILEJET ' + this.latest + ' Is Ready', 'Tap Install to update.', 'Install', 'install'); this.prompt();
    } catch (e) { this.state = 'idle'; this.ui('Could Not Download', 'Check your internet and try again.', 'Update Now', 'download'); }
  },
  async install() {
    if (isDesktop) { await beam.invoke('update:install'); return; }
    const P = this.plug || (this.plug = (Cap.registerPlugin ? Cap.registerPlugin('ApkInstaller') : Cap.Plugins.ApkInstaller)); if (!P || !this.file) return;
    try { await P.install({ path: this.file }); }
    catch (e) {
      if (String(e.message || e).includes('NEEDS_PERMISSION')) {
        modal(`<div class="knock-art">${icon('download')}</div><h3 class="c">Allow FILEJET To Install Updates</h3><p class="lead">Android asks once. Turn on <b>Allow From This Source</b> for FILEJET, then come back and tap Install again.</p>
          <div class="acts"><button class="btn" data-close>Later</button><button class="btn primary" id="updPerm">${icon('gear')}<span>Open Settings</span></button></div>`, { onMount(b, close) { $('#updPerm', b).onclick = () => { close(); P.openSettings(); }; } });
      } else toast('Could Not Install', String(e.message || e), 'err');
    }
  }
};

// global view wiring
(function globalUI() {
  const ins = $$('#gCodeIn input');
  ins.forEach((inp, i) => {
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(-1); if (inp.value && ins[i + 1]) ins[i + 1].focus(); sfx.tick(); });
    inp.addEventListener('keydown', e => { if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus(); if (e.key === 'Enter') $('#gConnect').click(); });
    inp.addEventListener('paste', e => { const t = (e.clipboardData.getData('text') || '').replace(/[^a-z0-9]/gi, '').toUpperCase(); if (t.length >= 6) { e.preventDefault(); ins.forEach((x, k) => x.value = t[k] || ''); ins[5].focus(); } });
  });
  $('#gConnect').onclick = () => { const c = ins.map(i => i.value).join(''); if (c.length !== 6) { toast('Enter The Full Code', 'Global codes have 6 characters.', 'err'); return; } G.connect(c); };
  $('#gCopy').onclick = () => { copyText(G.code); toast('Code Copied', G.code + ' — share it with the sender.', 'ok', 'copy'); };
  $('#gNew').onclick = () => { G.newCode(); G.start(); sfx.pop(); };
  const gd = $('#gDrop');
  gd.onclick = () => $('#gFileIn').click();
  $('#gFileIn').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) G.sendFiles(f); };
  gd.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); gd.classList.add('over'); });
  gd.addEventListener('dragleave', () => gd.classList.remove('over'));
  gd.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); gd.classList.remove('over'); document.body.classList.remove('dragging'); const f = [...e.dataTransfer.files].filter(x => x.size || x.type); if (f.length) G.sendFiles(f); });
})();

function myName() { return isDesktop ? (D.settings && D.settings.deviceName) || 'PC' : C.name; }

// =====================================================================
// DESKTOP
// =====================================================================
const D = { settings: null, port: 0, ips: [], ipIdx: 0, devices: [], links: [], nearby: [], history: [], target: null };
async function desktopInit() {
  const init = await beam.invoke('init');
  Object.assign(D, init); D.history = init.history;
  $('#verTag').textContent = 'v' + init.version; $('#aboutVer').textContent = 'v' + init.version;
  sfx.enabled = D.settings.sounds;
  $('#engineText').textContent = `Transfer Engine Online · Port ${D.port}`; $('#titlebar .tb-status').classList.add('on-dot');
  todayBytes = D.history.filter(h => new Date(h.time).toDateString() === new Date().toDateString()).reduce((s, h) => s + (h.size || 0), 0);
  renderPair(); renderDevices(); renderHistory(); renderSettings(); renderTargets();
  beam.on((ch, data) => {
    if (ch === 'transfer') upsertT(data);
    else if (ch === 'update') UPD.onDesktop(data);
    else if (ch === 'devices') { D.devices = data; renderDevices(); renderTargets(); pickerRefresh(); }
    else if (ch === 'nearby') { D.nearby = data; renderDevices(); }
    else if (ch === 'history') { D.history = data; renderHistory(); }
    else if (ch === 'message') addMsg({ text: data.text, fromName: data.fromName, time: data.time, key: 'm' + data.seq });
    else if (ch === 'toast') { toast(data.title, data.text, 'ok', 'link'); sfx.link(); }
    else if (ch === 'knock') knockPrompt(data);
    else if (ch === 'signal') hostSignal(data);
    else if (ch === 'send-request') sendPicker(data);
    else if (ch === 'knock-cancel') { const k = $('#modalBody [data-kid="' + data + '"]'); if (k) $('#modal').hidden = true; }
    else if (ch === 'win') {}
  });
  $$('[data-win]').forEach(b => b.onclick = () => beam.invoke('win', b.dataset.win));
  $('#titlebar .tb-drag').ondblclick = () => beam.invoke('win', 'max');
  $('#pinNew').onclick = $('#sPinNew').onclick = async () => { D.settings = await beam.invoke('settings:set', { pin: 'new' }); renderPair(); renderSettings(); sfx.pop(); toast('New PIN Created', 'Old pairings by IP will need the new PIN.', 'ok'); };
  $('#ipSwitch').onclick = async () => { D.ips = await beam.invoke('ips'); D.ipIdx = (D.ipIdx + 1) % Math.max(1, D.ips.length); renderPair(); sfx.tick(); };
  setInterval(async () => { const ips = await beam.invoke('ips'); if (JSON.stringify(ips) !== JSON.stringify(D.ips)) { D.ips = ips; D.ipIdx = 0; renderPair(); } }, 8000);
  // sending
  $('#btnFiles').onclick = async () => { const p = await beam.invoke('pick:files'); if (p.length) sendPaths(p); };
  $('#btnFolder').onclick = async () => { const p = await beam.invoke('pick:folder'); if (p.length) sendPaths(p); };
  $('#btnText').onclick = () => { if (!D.target) return needTarget(); textSheet(t => sendTextTo(D.target, t)); };
  let dragDepth = 0;
  document.addEventListener('dragenter', e => { if (view === 'home' && e.dataTransfer.types.includes('Files')) { dragDepth++; document.body.classList.add('dragging'); } });
  document.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => {
    e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging');
    if (view === 'global') { const f = [...e.dataTransfer.files]; if (f.length && G.out) G.sendFiles(f); return; }
    const paths = [...e.dataTransfer.files].map(f => beam.pathOf(f)).filter(Boolean);
    if (paths.length) { if (view !== 'home') go('home'); sendPaths(paths); }
  });
  // IP connect
  $('#ipForm').onsubmit = async e => {
    CL.feature('connectByIp');
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const link = await beam.invoke('link:test', { host: $('#ipHost').value.trim(), port: +$('#ipPort').value || 47800, key: $('#ipPin').value.trim() });
      D.links = [link, ...D.links.filter(l => l.id !== link.id)]; renderDevices(); renderTargets();
      D.target = 'link:' + link.id; renderTargets();
      toast('PC Linked', `${link.name} is ready. Drop files to beam.`, 'ok', 'link'); sfx.link(); $('#ipPin').value = '';
    } catch (err) { sfx.error(); toast('Could Not Connect', cleanErr(err), 'err'); }
    btn.disabled = false;
  };
  // chat
  $('#chatForm').onsubmit = e => { e.preventDefault(); const t = $('#chatText').value.trim(); if (!t) return; const to = $('#chatTo').value; if (!to) return needTarget(); sendTextTo(to, t); $('#chatText').value = ''; };
  // history
  $('#hSearch').oninput = renderHistory;
  $('#hClear').onclick = async () => { D.history = await beam.invoke('history:clear'); renderHistory(); };
  $('#hList').onclick = e => { const o = e.target.closest('[data-open]'); if (o) beam.invoke('open:path', o.dataset.open); };
  // settings
  $('#sName').onchange = async e => { D.settings = await beam.invoke('settings:set', { deviceName: e.target.value.trim() || 'My PC' }); renderPair(); };
  $('#sPort').onchange = async e => { const p = +e.target.value; if (p > 1023 && p < 65535) { D.settings = await beam.invoke('settings:set', { port: p }); toast('Port Saved', 'Restart FILEJET to apply.', 'ok'); } };
  $('#sDirBtn').onclick = async () => { const d = await beam.invoke('pick:savedir'); if (d) { D.settings = await beam.invoke('settings:set', { saveDir: d }); renderSettings(); } };
  $('#sDirOpen').onclick = () => beam.invoke('open:savedir');
  $$('.switch[data-set]').forEach(sw => sw.onclick = async () => { const k = sw.dataset.set; D.settings = await beam.invoke('settings:set', { [k]: !D.settings[k] }); sfx.enabled = D.settings.sounds; renderSettings(); sfx.tick(); });
  $('#sTrusted').onclick = async e => { const b = e.target.closest('[data-untrust]'); if (!b) return; const tr = { ...D.settings.trusted }; delete tr[b.dataset.untrust]; D.settings = await beam.invoke('settings:set', { trusted: tr }); renderSettings(); };
  beam.invoke('pending-send').then(p => { if (p && p.length) sendPicker(p); });
  $('#shareStop').onclick = () => { for (const id of [...SS.sessions.keys()]) endShare(id, true); };
  $('#nearbyList').onclick = async e => {
    const b = e.target.closest('[data-knock]'); if (!b) return;
    const n = D.nearby.find(x => x.id === b.dataset.knock); if (!n) return;
    const close = modal(`<div class="knock-art">${icon('hand')}</div><h3 class="c">Waiting For Approval</h3><p class="lead">Accept the request on <b>${esc(n.name)}</b> to link the two PCs.</p><div class="acts"><button class="btn" data-close>Cancel</button></div>`);
    try {
      const l = await beam.invoke('link:knock', n);
      const link = await beam.invoke('link:test', l);
      close(); D.links = [link, ...D.links.filter(x => x.id !== link.id)]; D.target = 'link:' + link.id; renderDevices(); renderTargets();
      toast('PC Linked', link.name + ' accepted. Ready to beam.', 'ok', 'link'); sfx.link();
    } catch (err) { close(); toast('Not Linked', cleanErr(err), 'err'); sfx.error(); }
  };
  $('#remoteList').onclick = async e => {
    const r = e.target.closest('[data-unlink]'); if (r) { D.links = await beam.invoke('link:remove', r.dataset.unlink); renderDevices(); renderTargets(); return; }
    const s = e.target.closest('[data-pick]'); if (s) { D.target = s.dataset.pick; renderTargets(); go('home'); }
  };
  $('#linkedList').onclick = e => { const s = e.target.closest('[data-pick]'); if (s) { D.target = s.dataset.pick; renderTargets(); go('home'); } };
  $('#targets').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { D.target = b.dataset.t; renderTargets(); sfx.tick(); } };
}
const cleanErr = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
function needTarget() { toast('Pick Where To Send', 'Pair a phone or link a PC first.', 'err'); sfx.error(); }
function targetList() {
  const t = [];
  const online = D.devices.filter(d => d.online);
  if (online.length > 1) t.push({ key: 'dev:*', name: 'All Phones', ic: 'devices' });
  for (const d of online) t.push({ key: 'dev:' + d.id, name: d.name, ic: d.platform === 'android' || d.platform === 'ios' ? 'phone' : 'browser' });
  for (const l of D.links) t.push({ key: 'link:' + l.id, name: l.name, ic: 'windows', sub: l.host });
  return t;
}
function renderTargets() {
  const t = targetList();
  if (D.target && !t.some(x => x.key === D.target)) D.target = null;
  if (!D.target && t.length) D.target = t.find(x => x.key !== 'dev:*')?.key || t[0].key;
  $('#targets').innerHTML = t.length ? t.map(x => `<button class="tgt ${x.key === D.target ? 'on' : ''}" data-t="${esc(x.key)}"><span class="av">${icon(x.ic)}</span>${esc(x.name)}</button>`).join('')
    : `<span class="tgt off"><span class="av">${icon('qr')}</span>Scan The QR With Your Phone To Start</span>`;
  const sel = $('#chatTo'); const cur = sel.value;
  sel.innerHTML = t.length ? t.map(x => `<option value="${esc(x.key)}">To ${esc(x.name)}</option>`).join('') : '<option value="">No Device Linked</option>';
  if (t.some(x => x.key === cur)) sel.value = cur; else if (D.target) sel.value = D.target;
  $('#hsDevices').textContent = D.devices.filter(d => d.online).length + D.links.length;
  $('#badgeDevices').textContent = D.devices.filter(d => d.online).length + D.nearby.length || '';
}
window.filejetSend = paths => sendPaths(paths); // used by automation/demo recording
async function sendPaths(paths) {
  if (!D.target) return needTarget();
  sfx.whoosh(); hero && hero.pulse();
  if (D.target.startsWith('link:')) {
    const link = D.links.find(l => 'link:' + l.id === D.target);
    beam.invoke('link:send', { link, paths }).catch(e => toast('Send Failed', cleanErr(e), 'err'));
    toast('Sending…', `Sending to ${link.name}`, 'info', 'send');
  } else {
    const to = D.target.slice(4);
    const offers = await beam.invoke('offer', { to, paths });
    const name = to === '*' ? 'All Phones' : (D.devices.find(d => d.id === to) || {}).name;
    toast(`${offers.length} File${offers.length === 1 ? '' : 's'} Sent`, `${name} is pulling them now.`, 'ok', 'send');
  }
}
async function sendTextTo(target, text) {
  if (target.startsWith('link:')) {
    const link = D.links.find(l => 'link:' + l.id === target);
    try { await beam.invoke('link:text', { link, text }); } catch (e) { return toast('Not Sent', cleanErr(e), 'err'); }
  } else await beam.invoke('text:send', { to: target.slice(4), text });
  addMsg({ text, me: true, time: Date.now() }); sfx.pop();
}
function knockPrompt(k) {
  sfx.knock();
  modal(`<div data-kid="${esc(k.kid)}"><div class="knock-art">${icon(k.device.platform === 'windows' ? 'laptop' : 'phone')}</div><h3 class="c">${esc(k.device.name)} Wants To Connect</h3>
    <p class="lead">From ${esc(k.device.ip)} on your network. Allow it to send and receive files?</p>
    <label class="check"><input type="checkbox" id="kTrust" checked> Trust This Device</label>
    <div class="acts"><button class="btn" id="kNo">Decline</button><button class="btn primary" id="kYes">${icon('check')}<span>Allow</span></button></div></div>`, {
    dismiss: false,
    onMount(b, close) {
      $('#kYes', b).onclick = () => { beam.invoke('knock:answer', { kid: k.kid, ok: true, trust: $('#kTrust', b).checked }); close(); sfx.link(); };
      $('#kNo', b).onclick = () => { beam.invoke('knock:answer', { kid: k.kid, ok: false }); close(); };
    }
  });
}
function pairUrl() { const ip = (D.ips[D.ipIdx] || D.ips[0] || { ip: '127.0.0.1' }).ip; return { ip, url: `http://${ip}:${D.port}/#k=${D.settings.pin}&n=${encodeURIComponent(D.settings.deviceName)}` }; }
function renderPair() {
  const { ip, url } = pairUrl();
  $('#pairAddr').textContent = `${ip}:${D.port}`;
  $('#pairPin').textContent = D.settings.pin;
  drawQR($('#pairQR'), url);
}
function drawQR(cv, text) {
  const qr = qrcode(0, 'H'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), S = 10, pad = 0, size = n * S + pad * 2;
  cv.width = cv.height = size; const x = cv.getContext('2d'); x.clearRect(0, 0, size, size);
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const mid = n / 2, hole = n * 0.13;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.isDark(r, c) || finder(r, c)) continue;
    if (Math.abs(r - mid + .5) < hole && Math.abs(c - mid + .5) < hole) continue;
    const t = (r + c) / (2 * n);
    x.fillStyle = '#0B1530';
    x.beginPath(); x.roundRect(pad + c * S + 1, pad + r * S + 1, S - 2, S - 2, 3.2); x.fill();
  }
  const eye = (r, c, col) => {
    const X = pad + c * S, Y = pad + r * S;
    x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, 7 * S, 7 * S, 18); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(X + S, Y + S, 5 * S, 5 * S, 12); x.fill();
    x.fillStyle = '#0B1530'; x.beginPath(); x.roundRect(X + 2 * S, Y + 2 * S, 3 * S, 3 * S, 8); x.fill();
  };
  eye(0, 0, '#1F6FFF'); eye(0, n - 7, '#1F6FFF'); eye(n - 7, 0, '#1F6FFF');
}
function devRow(icn, name, sub, online, actions) { return `<div class="dv"><div class="av">${icon(icn)}<span class="live ${online ? '' : 'off'}"></span></div><div class="meta"><b>${esc(name)}</b><span>${esc(sub)}</span></div>${actions || ''}</div>`; }
function renderDevices() {
  $('#nearbyList').innerHTML = D.nearby.length ? D.nearby.map(n => devRow('laptop', n.name, `${n.host}:${n.port}`, true, `<button class="btn" data-knock="${esc(n.id)}">${icon('link')}Link</button>`)).join('')
    : `<div class="empty-s">${icon('radar')}Open FILEJET on another PC on this Wi-Fi and it will appear here.</div>`;
  const devs = [...D.devices].sort((a, b) => b.online - a.online || b.lastSeen - a.lastSeen);
  $('#linkedList').innerHTML = devs.length ? devs.map(d => devRow(d.platform === 'android' || d.platform === 'ios' ? 'phone' : 'browser', d.name, `${d.ip} · ${d.online ? 'Online' : 'Seen ' + fmtAgo(d.lastSeen)}`, d.online, d.online ? `<button class="btn" data-pick="dev:${esc(d.id)}">${icon('send')}Send</button>` : '')).join('')
    : `<div class="empty-s">${icon('qr')}Scan the pairing QR on the Send page with your phone.</div>`;
  $('#remoteList').innerHTML = D.links.map(l => devRow('windows', l.name, `${l.host}:${l.port} · Linked PC`, true, `<button class="btn" data-pick="link:${esc(l.id)}">${icon('send')}Send</button><button class="mini" data-unlink="${esc(l.id)}" title="Remove">${icon('trash')}</button>`)).join('');
  renderTargets();
}
function renderHistory() {
  const q = ($('#hSearch').value || '').toLowerCase();
  const list = D.history.filter(h => !q || h.name.toLowerCase().includes(q) || String(h.peer).toLowerCase().includes(q)).slice(0, 300);
  $('#hList').innerHTML = list.length ? list.map(h => `<div class="hr">${ftBadge(h.name)}<div><b>${esc(h.name)}</b><span>${h.dir === 'in' ? 'Received From' : 'Sent To'} ${esc(h.peer)}</span></div><span>${fmtB(h.size)}</span><span>${fmtAgo(h.time)}${h.ms ? ' · ' + fmtS(h.size / Math.max(h.ms / 1000, 0.05)) : ''}</span>
    <div class="row-btns">${h.path ? `<button class="mini" data-open="${esc(h.path)}" title="Open">${icon('eye')}</button><button class="mini" data-show="${esc(h.path)}" title="Show In Folder">${icon('folder')}</button>` : ''}</div></div>`).join('')
    : `<div class="empty-s">${icon('clock')}Your transfer history will show up here.</div>`;
}
function renderSettings() {
  const s = D.settings;
  $('#sName').value = s.deviceName; $('#sDir').value = s.saveDir; $('#sPort').value = s.port; $('#sPin').textContent = s.pin;
  $$('.switch[data-set]').forEach(sw => sw.classList.toggle('on', !!s[sw.dataset.set]));
  const tr = Object.entries(s.trusted || {});
  $('#sTrusted').innerHTML = tr.length ? tr.map(([id, v]) => `<span class="chip">${esc(v.name)}<button data-untrust="${esc(id)}" title="Remove">${icon('x')}</button></span>`).join('') : '<span class="muted small">No trusted devices yet.</span>';
}

// =====================================================================
// CLIENT (Android app / phone browser)
// =====================================================================
const C = {
  id: LS.get('dev', null) || (() => { const v = rid(10); LS.set('dev', v); return v; })(),
  name: LS.get('name', null) || (isNative ? 'Android Phone' : /iphone|ipad/i.test(navigator.userAgent) ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android Phone' : 'Web Browser'),
  conn: null, seq: 0, alive: false, autoSave: LS.get('autoSave', true), recent: LS.get('recent', null), polling: 0
};
function platformName() { return isNative ? 'android' : /iphone|ipad/i.test(navigator.userAgent) ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'browser'; }
function base(c = C.conn) { return `http://${c.host}:${c.port}`; }
async function api(path, body, { conn = C.conn, timeout = 15000, method } = {}) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(base(conn) + path, { method: method || (body ? 'POST' : 'GET'), signal: ctl.signal, headers: Object.assign({ 'x-beam-key': conn.key || '', 'x-beam-dev': C.id }, body ? { 'content-type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  } catch (e) { if (e.name === 'AbortError') throw new Error('Timed Out'); throw e; }
  finally { clearTimeout(tm); }
}
async function clientConnect(host, port, key, name) {
  const conn = { host, port: +port || 47800, key, name: name || host };
  const r = await api('/api/hello', { name: C.name, platform: platformName() }, { conn, timeout: 7000 });
  conn.name = r.host.name; conn.id = r.host.id; conn.boot = r.boot;
  C.conn = conn; C.alive = true;
  C.seq = LS.get('seq.' + conn.id + '.' + r.boot, 0);
  C.recent = conn; LS.set('recent', conn);
  setClientUI(); sfx.link(); toast('Connected', 'Linked with ' + conn.name, 'ok', 'link');
  pollLoop(++C.polling);
  return conn;
}
function clientBye(conn = C.conn) {
  if (!conn) return;
  const u = `${base(conn)}/api/bye?k=${encodeURIComponent(conn.key || '')}&dev=${encodeURIComponent(C.id)}`;
  try { if (navigator.sendBeacon && navigator.sendBeacon(u)) return; } catch {}
  fetch(u, { method: 'POST', keepalive: true }).catch(() => {});
}
function clientDisconnect() { clientBye(); C.conn = null; C.alive = false; C.polling++; setClientUI(); }
addEventListener('pagehide', () => clientBye());
function statusPill() {
  const pill = $('#abStatus'); if (!pill) return;
  const on = !!C.conn, p2p = typeof P2P !== 'undefined' && P2P.linked;
  pill.classList.toggle('ok', (on && C.alive) || !!p2p);
  pill.querySelector('.t').textContent = on ? (C.alive ? C.conn.name : 'Reconnecting…') : p2p ? 'Linked With ' + p2p : 'Not Connected';
}
function setClientUI() {
  const on = !!C.conn;
  $('#cDisconnected').hidden = on; $('#cConnected').hidden = !on;
  statusPill();
  if (on) { $('#cHostName').textContent = C.conn.name; $('#cHostAddr').textContent = `${C.conn.host}:${C.conn.port}`; }
  $('#cRecentName').textContent = C.recent ? C.recent.name : 'No Recent PC';
  $('#cSaveHint').textContent = isNative ? 'Saved To ' + (saveBase ? saveBase.label : 'Documents/FILEJET') : '';
}
async function pollLoop(gen) {
  let fails = 0;
  while (C.conn && gen === C.polling) {
    try {
      const r = await api('/api/events?since=' + C.seq, null, { timeout: 35000 });
      if (gen !== C.polling) return;
      if (!C.alive) { C.alive = true; setClientUI(); }
      fails = 0;
      for (const m of r.messages) addMsg({ text: m.text, fromName: m.fromName, time: m.time, key: 'm' + m.seq });
      for (const o of r.offers) receiveOffer(o);
      for (const g of (r.signals || [])) clientSignal(g);
      if (r.boot && r.boot !== C.conn.boot) { C.conn.boot = r.boot; C.seq = 0; api('/api/hello', { name: C.name, platform: platformName() }).catch(() => {}); continue; } // PC restarted
      C.seq = Math.max(C.seq, r.seq || 0); LS.set('seq.' + C.conn.id + '.' + C.conn.boot, C.seq);
    } catch (e) {
      if (gen !== C.polling) return;
      fails++; if (C.alive) { C.alive = false; setClientUI(); }
      if (/PIN/i.test(e.message)) { toast('PIN Changed', 'Scan the new QR code on your PC.', 'err'); clientDisconnect(); return; }
      await sleep(Math.min(8000, 1000 * fails));
      if (fails > 2) { try { await api('/api/hello', { name: C.name, platform: platformName() }, { timeout: 5000 }); } catch {} }
    }
  }
}
// --- receive from PC ---
const offerQueue = [], waitingOffers = []; let offerBusy = 0;
function receiveOffer(o) {
  if (T.has('o' + o.id)) return;
  upsertT({ id: 'o' + o.id, dir: 'in', name: o.name, size: o.size, done: 0, state: C.autoSave ? 'queued' : 'waiting', peer: C.conn.name, cancel: false });
  if (!C.autoSave) { waitingOffers.push(o); toast('File Waiting', o.name + ' — turn on Auto-Save to download.', 'info', 'download'); return; }
  offerQueue.push(o); pumpOffers();
}
async function pumpOffers() {
  while (offerQueue.length && offerBusy < 2) {
    offerBusy++;
    const o = offerQueue.shift();
    downloadOffer(o).catch(e => upsertT({ id: 'o' + o.id, state: 'failed', error: e.message })).finally(() => { offerBusy--; pumpOffers(); });
  }
}
// Where received files are saved on Android. Android doesn't create a missing folder during a
// download (ENOENT), so create it first and confirm it's writable; fall back to safe locations.
let saveBase = null;
async function ensureSaveDir() {
  if (saveBase) return saveBase;
  const tries = [
    { directory: 'DOCUMENTS', folder: 'FILEJET', label: 'Documents/FILEJET' },
    { directory: 'EXTERNAL_STORAGE', folder: 'Download/FILEJET', label: 'Download/FILEJET' },
    { directory: 'EXTERNAL', folder: 'FILEJET', label: 'Android/data/co.nexorallc.filejet/files/FILEJET' }
  ];
  for (const b of tries) {
    try {
      try { await FS.mkdir({ path: b.folder, directory: b.directory, recursive: true }); } catch (e) { if (!/exist/i.test(e.message || '')) throw e; }
      const probe = `${b.folder}/.filejet-probe`;
      await FS.writeFile({ path: probe, data: 'ok', directory: b.directory, encoding: 'utf8' });
      await FS.deleteFile({ path: probe, directory: b.directory }).catch(() => {});
      saveBase = b;
      const h = $('#cSaveHint'); if (h) h.textContent = 'Saved To ' + b.label;
      const d = $('#sDirC'); if (d) d.value = b.label;
      return b;
    } catch (e) { console.warn('save dir unavailable', b.label, e && e.message); }
  }
  throw new Error('No Writable Folder On This Phone');
}
async function nativeUniquePath(name) {
  const base = await ensureSaveDir();
  name = String(name).replace(/[\\/:*?"<>|]/g, '_');
  const dot = name.lastIndexOf('.'); const b = dot > 0 ? name.slice(0, dot) : name, e = dot > 0 ? name.slice(dot) : '';
  for (let i = 0; i < 500; i++) {
    const p = `${base.folder}/${i ? `${b} (${i})${e}` : name}`;
    try { await FS.stat({ path: p, directory: base.directory }); } catch { return p; }
  }
  return `${base.folder}/${Date.now()}-${name}`;
}
let fsProgressHooked = false; const dlMap = new Map();
async function downloadOffer(o) {
  const url = `${base()}/api/file?id=${encodeURIComponent(o.id)}&k=${encodeURIComponent(C.conn.key)}&dev=${C.id}`;
  const tid = 'o' + o.id;
  upsertT({ id: tid, state: 'active' });
  if (isNative) {
    if (!fsProgressHooked) { fsProgressHooked = true; FS.addListener('progress', p => { const id = dlMap.get(p.url); if (id) upsertT({ id, done: p.bytes }); }); }
    const path = await nativeUniquePath(o.name);
    dlMap.set(url, tid);
    await FS.downloadFile({ url, path, directory: saveBase.directory, progress: true, recursive: true });
    dlMap.delete(url);
    upsertT({ id: tid, done: o.size, state: 'done', nativePath: path });
  } else {
    const a = document.createElement('a'); a.href = url; a.download = o.name; document.body.appendChild(a); a.click(); a.remove();
    upsertT({ id: tid, done: o.size, state: 'done', peer: C.conn.name + ' · Browser Download' });
  }
  api('/api/file/ack', { id: o.id }).catch(() => {});
}
// --- send to PC (parallel chunked upload) ---
function xhrPut(url, blob, onProg, holder) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); holder.x = x;
    x.open('PUT', url); x.setRequestHeader('x-beam-key', C.conn.key); x.setRequestHeader('x-beam-dev', C.id);
    x.upload.onprogress = e => onProg(e.loaded);
    x.onload = () => x.status < 400 ? res() : rej(new Error('Upload Error ' + x.status));
    x.onerror = () => rej(new Error('Network Error')); x.onabort = () => rej(new Error('Cancelled'));
    x.send(blob);
  });
}
async function clientSend(files) {
  if (!C.conn) { toast('Not Connected', 'Scan your PC\'s QR code first.', 'err'); return; }
  sfx.whoosh(); hero && hero.pulse(); go('transfers');
  const q = [...files];
  const one = async f => {
    const t = upsertT({ id: 'u' + rid(8), dir: 'out', name: f.name, size: f.size, done: 0, state: 'active', peer: C.conn.name });
    let stopped = false; const xs = [];
    let upId = null;
    t.onCancel = () => { stopped = true; xs.forEach(h => h.x && h.x.abort()); if (upId) api('/api/upload/cancel', { id: upId }).catch(() => {}); };
    try {
      const init = await api('/api/upload/init', { name: f.name, size: f.size, rel: f.webkitRelativePath || '' });
      upId = init.id;
      const CH = 4 << 20; const offs = []; for (let o = 0; o < f.size; o += CH) offs.push(o);
      let doneBytes = 0; const inflight = new Map(); let last = 0;
      const prog = () => { const n = performance.now(); if (n - last > 120) { last = n; let s = doneBytes; inflight.forEach(v => s += v); upsertT({ id: t.id, done: Math.min(f.size, s) }); } };
      await Promise.all(Array.from({ length: Math.min(4, offs.length || 1) }, async (_, lane) => {
        const h = {}; xs.push(h);
        while (offs.length && !stopped) {
          const o = offs.shift(); const blob = f.slice(o, o + CH);
          await xhrPut(`${base()}/api/upload/chunk?id=${init.id}&offset=${o}`, blob, l => { inflight.set(lane, l); prog(); }, h);
          inflight.delete(lane); doneBytes += blob.size; prog();
        }
      }));
      if (stopped) throw new Error('Cancelled');
      await api('/api/upload/done', { id: init.id });
      upsertT({ id: t.id, done: f.size, state: 'done' });
      hist({ dir: 'out', name: f.name, size: f.size, peer: C.conn.name });
    } catch (e) { upsertT({ id: t.id, state: stopped ? 'cancelled' : 'failed', error: e.message }); }
  };
  await Promise.all(Array.from({ length: Math.min(2, q.length) }, async () => { while (q.length) await one(q.shift()); }));
}
// Android: phone → PC runs in a native foreground service — reads the file once, 4 parallel
// connections, keeps going with the screen off (wake lock + Wi-Fi lock).
const NS = {
  P: null,
  ok() { if (!isNative) return false; try { this.P = this.P || (Cap.registerPlugin ? Cap.registerPlugin('NativeSend') : Cap.Plugins.NativeSend); return !!this.P; } catch { return false; } },
  init() {
    if (!this.ok()) return;
    this.P.addListener('progress', e => {
      const t = T.get(e.id); if (!t) return;
      if (e.state === 'done') { upsertT({ id: e.id, done: t.size, state: 'done' }); hist({ dir: 'out', name: t.name, size: t.size, peer: t.peer }); }
      else if (e.state === 'active') upsertT({ id: e.id, done: Math.min(t.size, e.done) });
      else upsertT({ id: e.id, state: e.state, error: e.error });
    });
  },
  async pickAndSend(media) {
    if (!C.conn) { toast('Not Connected', 'Scan your PC\'s QR code first.', 'err'); return; }
    let r; try { r = await this.P.pick({ media }); } catch (e) { toast('Could Not Open Files', cleanErr(e), 'err'); return; }
    const files = (r && r.files) || []; if (!files.length) return;
    CL.feature('nativeSend');
    sfx.whoosh(); hero && hero.pulse(); go('transfers');
    const list = files.map(f => {
      const id = 'n' + rid(8);
      const t = upsertT({ id, dir: 'out', name: f.name, size: Math.max(0, f.size), done: 0, state: 'active', peer: C.conn.name });
      t.onCancel = () => this.P.cancel({ id }).catch(() => {});
      return { id, uri: f.uri, name: f.name, size: f.size };
    });
    try { await this.P.send({ base: base(), key: C.conn.key || '', dev: C.id, files: list }); }
    catch (e) { list.forEach(f => upsertT({ id: f.id, state: 'failed', error: cleanErr(e) })); }
  }
};
function hist(h) { const l = LS.get('hist', []); l.unshift({ ...h, time: Date.now() }); LS.set('hist', l.slice(0, 300)); }

// --- QR scanner ---
let scanStream = null, scanRaf = 0;
async function openScanner(mode) {
  const ov = $('#scanner'); ov.hidden = false;
  const p2p = mode === 'p2p';
  $('#scanTitle').textContent = p2p ? 'Scan Their QR' : 'Scan QR Code';
  $('#scanHint').textContent = p2p ? 'On the other phone, tap Receive and point here at its QR' : 'Point at the QR code on your PC';
  $('#scanType').hidden = !p2p;
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (e) { ov.hidden = true; if (p2p) { toast('Camera Blocked', 'Allow camera access, or type the code instead.', 'err'); p2pTypeCode(); } else toast('Camera Blocked', 'Allow camera access, or use Radar / Enter IP instead.', 'err'); return; }
  const v = $('#scanVideo'); v.srcObject = scanStream; await v.play().catch(() => {});
  const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
  const loop = () => {
    scanRaf = requestAnimationFrame(loop);
    if (v.readyState < 2) return;
    const w = 480, h = Math.round(v.videoHeight / v.videoWidth * w) || 360; cv.width = w; cv.height = h;
    x.drawImage(v, 0, 0, w, h);
    const code = jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
    if (code && code.data) { const p = parsePair(code.data); if (p) { sfx.scan(); closeScanner(); connectFromPair(p); return; } const g = parseP2P(code.data); if (g && g !== G.code) { sfx.scan(); closeScanner(); P2P.sendTo(g); } }
  };
  loop();
}
function closeScanner() { cancelAnimationFrame(scanRaf); if (scanStream) scanStream.getTracks().forEach(t => t.stop()); scanStream = null; $('#scanner').hidden = true; }
function parsePair(s) {
  try {
    const u = new URL(s);
    const h = new URLSearchParams(u.hash.slice(1));
    if (!h.get('k')) return null;
    return { host: u.hostname, port: +u.port || 47800, key: h.get('k'), name: h.get('n') || u.hostname };
  } catch { return null; }
}
async function connectFromPair(p) {
  const close = modal(`<div class="knock-art">${icon('link')}</div><h3 class="c">Connecting To ${esc(p.name)}</h3><p class="lead">${esc(p.host)}:${p.port}</p>`, { dismiss: false });
  try { await clientConnect(p.host, p.port, p.key, p.name); close(); go('home'); }
  catch (e) { close(); sfx.error(); toast('Could Not Connect', e.message + ' — make sure both are on the same Wi-Fi.', 'err'); }
}
// --- radar ---
async function localSubnets() {
  const subs = new Set();
  if (C.recent) subs.add(C.recent.host.split('.').slice(0, 3).join('.'));
  if (!isNative && /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname)) subs.add(location.hostname.split('.').slice(0, 3).join('.'));
  try {
    const pc = new RTCPeerConnection({ iceServers: [] }); pc.createDataChannel('x');
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise(r => { pc.onicecandidate = e => { if (!e.candidate) r(); else { const m = /(\d+\.\d+\.\d+)\.\d+/.exec(e.candidate.candidate); if (m && !m[1].startsWith('127')) subs.add(m[1]); } }; setTimeout(r, 1200); });
    pc.close();
  } catch {}
  ['192.168.1', '192.168.0', '192.168.100', '192.168.18', '192.168.10', '192.168.2', '10.0.0', '192.168.8', '192.168.43', '172.20.10', '10.0.1', '192.168.31'].forEach(s => subs.add(s));
  return [...subs];
}
async function openRadar() {
  CL.feature('radar');
  const ov = $('#radar'); ov.hidden = false; $('#radarBlips').innerHTML = ''; $('#radarList').innerHTML = ''; $('#radarText').textContent = 'Scanning your Wi-Fi for FILEJET PCs…';
  let open = true; const found = new Map();
  $$('[data-close]', ov).forEach(b => b.onclick = () => { open = false; ov.hidden = true; });
  ov.onclick = e => { if (e.target === ov) { open = false; ov.hidden = true; } };
  const subs = await localSubnets();
  const ips = []; for (const s of subs) for (let i = 1; i < 255; i++) ips.push(`${s}.${i}`);
  let idx = 0;
  const probe = async () => {
    while (open && idx < ips.length) {
      const ip = ips[idx++];
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 900);
      try {
        const r = await fetch(`http://${ip}:47800/api/info`, { signal: ctl.signal });
        const j = await r.json();
        if (j.app === 'FILEJET' && !found.has(j.id)) { found.set(j.id, { ...j, host: ip }); addBlip({ ...j, host: ip }, found.size); }
      } catch {} finally { clearTimeout(tm); }
    }
  };
  await Promise.all(Array.from({ length: 48 }, probe));
  if (open) $('#radarText').textContent = found.size ? `Found ${found.size} PC${found.size > 1 ? 's' : ''}. Tap one to connect.` : 'No PCs found. Make sure FILEJET is open on your PC and both are on the same Wi-Fi — or scan the QR.';
}
function addBlip(d, n) {
  sfx.pop();
  const a = (n * 137) % 360 * Math.PI / 180, r = 70 + (n % 2) * 30;
  const b = document.createElement('div'); b.className = 'blip'; b.style.left = (120 + Math.cos(a) * r) + 'px'; b.style.top = (120 + Math.sin(a) * r) + 'px'; b.innerHTML = icon('laptop');
  $('#radarBlips').appendChild(b);
  const row = document.createElement('div'); row.innerHTML = devRow('laptop', d.name, `${d.host}:${d.port}`, true, `<button class="btn primary">${icon('link')}<span>Connect</span></button>`);
  const el = row.firstChild; $('#radarList').appendChild(el);
  const doKnock = async () => {
    $('#radar').hidden = true;
    const close = modal(`<div class="knock-art">${icon('hand')}</div><h3 class="c">Approve On Your PC</h3><p class="lead">Tap <b>Allow</b> on <b>${esc(d.name)}</b> to finish linking.</p>`, { dismiss: false });
    try {
      const r = await fetch(`http://${d.host}:${d.port}/api/knock`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: C.id, name: C.name, platform: platformName() }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Declined');
      await clientConnect(d.host, d.port, j.key, d.name); close(); go('home');
    } catch (e) { close(); sfx.error(); toast('Not Connected', e.message, 'err'); }
  };
  el.querySelector('.btn').onclick = doKnock; b.onclick = doKnock;
}
function ipSheet() {
  CL.feature('connectByIp');
  modal(`<div class="sheet-h"><b>Connect By IP</b><button class="mini" data-close>${icon('x')}</button></div>
    <p class="muted" style="margin:0 0 14px;line-height:1.5">Works on the same Wi-Fi with the PC's local IP — and from another city or country with its public IP (port forwarded) or a VPN IP. No router access? Use Global Code.</p>
    <label class="field"><span>IP Address Or Host</span><input id="iHost" placeholder="192.168.1.5" autocomplete="off" value="${esc(C.recent ? C.recent.host : '')}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="field"><span>Port</span><input id="iPort" value="47800" inputmode="numeric"></label><label class="field"><span>PIN</span><input id="iPin" inputmode="numeric" maxlength="6" placeholder="6 Digits"></label></div>
    <div class="acts"><button class="btn primary" id="iGo">${icon('link')}<span>Connect</span></button></div>`, {
    onMount(b, close) {
      $('#iGo', b).onclick = async () => {
        const btn = $('#iGo', b); btn.disabled = true;
        try { await clientConnect($('#iHost', b).value.trim(), $('#iPort', b).value, $('#iPin', b).value.trim()); close(); }
        catch (e) { sfx.error(); toast('Could Not Connect', e.message, 'err'); btn.disabled = false; }
      };
    }
  });
}
function clientInit() {
  $('#cScan').onclick = () => openScanner('pc'); $('#scanClose').onclick = closeScanner;
  $('#cRadar').onclick = openRadar; $('#cIp').onclick = ipSheet; $('#cGlobal').onclick = $('#cOpenGlobal').onclick = () => go('global');
  $('#cRecent').onclick = () => { if (C.recent) connectFromPair(C.recent); else toast('No Recent PC', 'Connect once and it will be remembered.'); };
  $('#cDisconnect').onclick = () => { clientDisconnect(); sfx.tap(); };
  $('#abStatus').onclick = () => go('home');
  $('#cSendFiles').onclick = () => NS.ok() ? NS.pickAndSend(false) : $('#fileIn').click();
  $('#cSendMedia').onclick = () => NS.ok() ? NS.pickAndSend(true) : $('#mediaIn').click();
  NS.init();
  for (const id of ['#fileIn', '#mediaIn']) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) clientSend(f); };
  $('#cSendText').onclick = () => textSheet(t => clientText(t));
  $('#cScreen').onclick = () => requestScreen(false);
  $('#cControl').onclick = () => requestScreen(true);
  viewerInit();
  $('#chatForm').onsubmit = e => { e.preventDefault(); const t = $('#chatText').value.trim(); if (!t) return; clientText(t); $('#chatText').value = ''; };
  // settings
  $('#sName').value = C.name; $('#sName').onchange = e => { C.name = e.target.value.trim() || C.name; LS.set('name', C.name); if (C.conn) api('/api/hello', { name: C.name, platform: platformName() }).catch(() => {}); };
  const sw = { sounds: () => sfx.enabled, autoSave: () => C.autoSave };
  $$('.switch[data-set]').forEach(s => { const k = s.dataset.set; if (!sw[k]) return; s.classList.toggle('on', sw[k]()); s.onclick = () => { if (k === 'sounds') { sfx.enabled = !sfx.enabled; LS.set('sounds', sfx.enabled); } else { C.autoSave = !C.autoSave; LS.set('autoSave', C.autoSave); if (C.autoSave && waitingOffers.length) { offerQueue.push(...waitingOffers.splice(0)); pumpOffers(); } } s.classList.toggle('on', sw[k]()); sfx.tick(); }; });
  if (!isNative) $('#sDirC').value = 'Your Browser\'s Downloads Folder';
  setClientUI();
  // connect only when the page was opened from the PC's QR; otherwise the user picks (Scan, Radar, IP or Recent)
  const p = !isNative && location.protocol.startsWith('http') && location.hash.includes('k=') ? parsePair(location.href) : null;
  if (p) { history.replaceState(null, '', location.pathname); connectFromPair(p); }
  if (!isNative) addEventListener('hashchange', () => { if (!location.hash.includes('k=')) return; const q = parsePair(location.href); history.replaceState(null, '', location.pathname); if (q) connectFromPair(q); });
  if (isNative) (FS.requestPermissions ? FS.requestPermissions().catch(() => {}) : Promise.resolve()).then(() => ensureSaveDir().catch(() => {}));
  // Android back button
  if (isNative && Cap.Plugins.App) Cap.Plugins.App.addListener('backButton', () => { if (!$('#scanner').hidden) closeScanner(); else if (!$('#modal').hidden) $('#modal').hidden = true; else if (!$('#radar').hidden) $('#radar').hidden = true; else if (view !== 'home') go('home'); else Cap.Plugins.App.minimizeApp && Cap.Plugins.App.minimizeApp(); });
}
async function clientText(t) {
  CL.feature('chat');
  if (G.out && view === 'global') { G.out.dataChannel.send(JSON.stringify({ t: 'text', text: t })); addMsg({ text: t, me: true }); return; }
  if (!C.conn) return toast('Not Connected', 'Connect to your PC first.', 'err');
  try { await api('/api/text', { text: t }); addMsg({ text: t, me: true, time: Date.now() }); sfx.pop(); } catch (e) { toast('Not Sent', e.message, 'err'); }
}


// =====================================================================
// SCREEN SHARE + REMOTE CONTROL (WebRTC on your own network, signalled through FILEJET)
// =====================================================================
const SS = { sessions: new Map() }; // desktop host: deviceId -> { pc, stream, dc, name, control }
function shareBanner() {
  const n = SS.sessions.size, bar = $('#shareBar');
  if (!bar) return;
  bar.hidden = !n;
  if (n) { const names = [...SS.sessions.values()].map(s => s.name); const ctl = [...SS.sessions.values()].some(s => s.control); $('#shareText').textContent = `Sharing Screen With ${names.join(', ')}${ctl ? ' · Remote Control On' : ''}`; }
}
function hostSignal(g) {
  const m = g.msg || {};
  if (m.type === 'screen-request') return screenPrompt(g);
  const s = SS.sessions.get(g.from); if (!s || (m.req && s.req && m.req !== s.req)) return;
  if (m.type === 'answer') s.pc.setRemoteDescription(m.sdp).then(tuneSender.bind(null, s.pc)).catch(e => console.warn(e));
  else if (m.type === 'ice' && m.c) s.pc.addIceCandidate(m.c).catch(() => {});
  else if (m.type === 'screen-stop') endShare(g.from, false);
}
async function tuneSender(pc) { try { const sd = pc.getSenders().find(x => x.track && x.track.kind === 'video'); const p = sd.getParameters(); p.encodings = p.encodings && p.encodings.length ? p.encodings : [{}]; p.encodings[0].maxBitrate = 8000000; p.encodings[0].maxFramerate = 30; p.degradationPreference = 'maintain-resolution'; await sd.setParameters(p); } catch {} }
function screenPrompt(g) {
  CL.feature(g.msg && g.msg.control ? 'remoteControlRequest' : 'screenShareRequest');
  const wantsCtl = !!(g.msg && g.msg.control) && D.settings.allowControl;
  sfx.knock();
  modal(`<div class="knock-art">${icon(wantsCtl ? 'mouse' : 'monitor')}</div><h3 class="c">${esc(g.fromName)} Wants ${wantsCtl ? 'To Control Your PC' : 'To View Your Screen'}</h3>
    <p class="lead">${wantsCtl ? 'They will see your screen and can use your mouse and keyboard. You can stop at any time.' : 'They will see your screen live. They cannot click or type.'}</p>
    <div class="acts"><button class="btn" id="sNo">Decline</button>${wantsCtl ? `<button class="btn" id="sView">View Only</button>` : ''}<button class="btn primary" id="sYes">${icon('check')}<span>${wantsCtl ? 'Allow Control' : 'Allow'}</span></button></div>`, {
    dismiss: false,
    onMount(b, close) {
      $('#sNo', b).onclick = () => { close(); beam.invoke('signal:send', { to: g.from, msg: { type: 'screen-denied', req: g.msg.req } }); };
      const v = $('#sView', b); if (v) v.onclick = () => { close(); startShare(g.from, g.fromName, false, g.msg.req); };
      $('#sYes', b).onclick = () => { close(); startShare(g.from, g.fromName, wantsCtl, g.msg.req); };
    }
  });
}
async function startShare(devId, name, control, req) {
  endShare(devId, false, true);
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 } }, audio: false }); }
  catch (e) { toast('Screen Share Failed', 'Windows did not allow screen capture.', 'err'); beam.invoke('signal:send', { to: devId, msg: { type: 'screen-denied', reason: 'Capture Failed', req } }); return; }
  const pc = new RTCPeerConnection({ iceServers: [] });
  const s = { pc, stream, name, control, dc: null, req };
  SS.sessions.set(devId, s);
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  if (control) {
    const dc = pc.createDataChannel('control', { ordered: true }); s.dc = dc;
    dc.onmessage = e => { try { beam.invoke('input', JSON.parse(e.data)); } catch {} };
    await beam.invoke('control:set', true);
  }
  pc.onicecandidate = e => { if (e.candidate) beam.invoke('signal:send', { to: devId, msg: { type: 'ice', c: e.candidate.toJSON(), req } }); };
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'failed' || st === 'closed') endShare(devId, false);
    if (st === 'disconnected') setTimeout(() => { if (pc.connectionState !== 'connected') endShare(devId, false); }, 5000);
  };
  stream.getVideoTracks()[0].onended = () => endShare(devId, true);
  await pc.setLocalDescription(await pc.createOffer());
  beam.invoke('signal:send', { to: devId, msg: { type: 'offer', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp }, control, req } });
  shareBanner(); sfx.link();
  toast('Screen Sharing Started', `${name} can now see your screen${control ? ' and control it' : ''}.`, 'ok', 'monitor');
}
function endShare(devId, tell, quiet) {
  const s = SS.sessions.get(devId); if (!s) return;
  SS.sessions.delete(devId);
  try { s.pc.close(); } catch {}
  s.stream.getTracks().forEach(t => t.stop());
  if (tell) beam.invoke('signal:send', { to: devId, msg: { type: 'screen-stop', req: s.req } });
  beam.invoke('control:set', [...SS.sessions.values()].some(x => x.control));
  shareBanner();
  if (!quiet) toast('Screen Sharing Stopped', `${s.name} is no longer viewing your screen.`, 'info', 'monitor');
}

// ----- viewer (phone app or any browser) -----
const V = { pc: null, dc: null, control: false, granted: false, wantCtl: false, pending: [], req: null };
function viewerShow(on) { $('#viewer').hidden = !on; if (!on) { try { document.fullscreenElement && document.exitFullscreen(); } catch {} } }
function viewerWait(title, text) { $('#vWait').hidden = false; $('#vWaitTitle').textContent = title; $('#vWaitText').textContent = text; }
function viewerMode() {
  const on = V.control && V.granted;
  $('#viewer').classList.toggle('ctl', on);
  $('#vCtl').hidden = !V.granted; $('#vCtl').classList.toggle('on', on);
  $('#vKbd').hidden = !on; $('#vKeys').hidden = !on;
  const m = $('#vMode'); m.textContent = on ? 'Remote Control' : 'View Only'; m.classList.toggle('on', on);
}
async function requestScreen(control) {
  CL.feature(control ? 'remoteControl' : 'screenShare');
  if (!C.conn) { toast('Not Connected', 'Connect to your PC first.', 'err'); return; }
  viewerClose(false);
  V.wantCtl = control; V.control = control; V.granted = false; V.req = Math.random().toString(36).slice(2, 10);
  $('#vName').textContent = C.conn.name; $('#vVideo').srcObject = null;
  viewerShow(true); viewerMode(); viewerWait('Waiting For Approval', `Tap Allow on ${C.conn.name} to start.`);
  try { await api('/api/signal', { msg: { type: 'screen-request', control, req: V.req } }); }
  catch (e) { viewerShow(false); toast('Could Not Ask Your PC', e.message, 'err'); }
}
function clientSignal(m) {
  if (!m || !m.type) return;
  if (!V.req || m.req !== V.req) return; // old or unrelated session (for example after reopening the app)
  if (m.type === 'offer') return viewerAnswer(m);
  if (m.type === 'ice' && m.c) { if (V.pc && V.pc.remoteDescription) V.pc.addIceCandidate(m.c).catch(() => {}); else V.pending.push(m.c); return; }
  if (m.type === 'screen-denied') { viewerClose(false); toast('Request Declined', m.reason ? m.reason : 'Your PC declined the request.', 'err', 'monitor'); return; }
  if (m.type === 'screen-stop') { viewerClose(false); toast('Screen Sharing Ended', 'Your PC stopped sharing.', 'info', 'monitor'); }
}
async function viewerAnswer(m) {
  if (V.pc) try { V.pc.close(); } catch {}
  const pc = V.pc = new RTCPeerConnection({ iceServers: [] });
  V.granted = !!m.control; V.control = V.granted && V.wantCtl;
  V.hasVideo = false;
  pc.ontrack = e => { const v = $('#vVideo'); v.srcObject = e.streams[0] || new MediaStream([e.track]); v.play().catch(() => {}); v.onplaying = () => { V.hasVideo = true; $('#vWait').hidden = true; }; sfx.link(); };
  pc.ondatachannel = e => { V.dc = e.channel; };
  pc.onicecandidate = e => { if (e.candidate) api('/api/signal', { msg: { type: 'ice', c: e.candidate.toJSON(), req: V.req } }).catch(() => {}); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { viewerClose(false); toast('Connection Lost', 'Screen sharing stopped.', 'err', 'monitor'); } };
  await pc.setRemoteDescription(m.sdp);
  for (const c of V.pending.splice(0)) pc.addIceCandidate(c).catch(() => {});
  await pc.setLocalDescription(await pc.createAnswer());
  await api('/api/signal', { msg: { type: 'answer', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp }, req: V.req } });
  $('#viewer').hidden = false; if (!V.hasVideo) viewerWait('Connecting…', 'Starting the live screen.'); viewerMode();
}
function viewerClose(tell) {
  if (tell && C.conn) api('/api/signal', { msg: { type: 'screen-stop', req: V.req } }).catch(() => {});
  if (V.pc) try { V.pc.close(); } catch {}
  V.pc = null; V.dc = null; V.granted = false; V.pending = []; V.req = null;
  $('#vVideo').srcObject = null; viewerShow(false);
}
function ctlSend(o) { if (V.control && V.granted && V.dc && V.dc.readyState === 'open') V.dc.send(JSON.stringify(o)); }
function viewerInit() {
  const v = $('#vVideo'), ov = $('#viewer');
  $('#vClose').onclick = () => viewerClose(true);
  $('#vFull').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : ov.requestFullscreen(); } catch {} };
  $('#vCtl').onclick = () => { V.control = !V.control; viewerMode(); sfx.tick(); };
  $('#vKbd').onclick = () => { const i = $('#vInput'); i.value = ''; i.focus(); };
  $('#vKeys').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { ctlSend({ t: 'key', k: b.dataset.k.split('+') }); sfx.tick(); } };
  const inp = $('#vInput');
  inp.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertText' && e.data) ctlSend({ t: 'text', s: e.data });
    else if (e.inputType === 'deleteContentBackward') ctlSend({ t: 'key', k: ['backspace'] });
    else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') ctlSend({ t: 'key', k: ['enter'] });
    else return;
    e.preventDefault();
  });
  inp.addEventListener('keydown', e => { const map = { Enter: 'enter', Backspace: 'backspace', Tab: 'tab', Escape: 'esc', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Delete: 'del' }; if (map[e.key]) { e.preventDefault(); ctlSend({ t: 'key', k: [map[e.key]] }); } });
  // map a point on the (letter-boxed) video to 0..1 screen coordinates
  const norm = (cx, cy) => {
    const r = v.getBoundingClientRect(), vw = v.videoWidth || 16, vh = v.videoHeight || 9;
    const s = Math.min(r.width / vw, r.height / vh), w = vw * s, h = vh * s, ox = r.left + (r.width - w) / 2, oy = r.top + (r.height - h) / 2;
    return { x: (cx - ox) / w, y: (cy - oy) / h, inside: cx >= ox && cx <= ox + w && cy >= oy && cy <= oy + h };
  };
  const pts = new Map(); let g = null, lastMove = 0;
  v.addEventListener('contextmenu', e => e.preventDefault());
  v.addEventListener('pointerdown', e => {
    if (!(V.control && V.granted)) return;
    e.preventDefault(); v.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = norm(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') { ctlSend({ t: 'down', x: p.x, y: p.y, b: e.button === 2 ? 'r' : e.button === 1 ? 'm' : 'l' }); return; }
    if (pts.size === 2) { if (g && g.lp) clearTimeout(g.lp); g = { scroll: true, y: avgY() , x: avgX() }; return; }
    g = { sx: e.clientX, sy: e.clientY, p, drag: false, done: false };
    g.lp = setTimeout(() => { if (g && !g.drag && !g.scroll) { ctlSend({ t: 'click', x: p.x, y: p.y, b: 'r' }); g.done = true; if (navigator.vibrate) navigator.vibrate(30); } }, 550);
  });
  const avgY = () => [...pts.values()].reduce((a, b) => a + b.y, 0) / pts.size;
  const avgX = () => [...pts.values()].reduce((a, b) => a + b.x, 0) / pts.size;
  v.addEventListener('pointermove', e => {
    if (!(V.control && V.granted)) return;
    const p = norm(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') { const n = performance.now(); if (n - lastMove > 16 && p.inside) { lastMove = n; ctlSend({ t: 'move', x: p.x, y: p.y }); } return; }
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g) return;
    if (g.scroll) { const y = avgY(), x = avgX(); const dy = y - g.y, dx = x - g.x; if (Math.abs(dy) > 4 || Math.abs(dx) > 4) { ctlSend({ t: 'wheel', dy: -dy * 6, dx: dx * 6 }); g.y = y; g.x = x; } return; }
    if (g.done) return;
    if (!g.drag && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 10) { g.drag = true; clearTimeout(g.lp); ctlSend({ t: 'down', x: g.p.x, y: g.p.y }); }
    if (g.drag) { const n = performance.now(); if (n - lastMove > 16) { lastMove = n; ctlSend({ t: 'move', x: p.x, y: p.y }); } }
  });
  const up = e => {
    if (!(V.control && V.granted)) return;
    const p = norm(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') { ctlSend({ t: 'up', x: p.x, y: p.y, b: e.button === 2 ? 'r' : e.button === 1 ? 'm' : 'l' }); return; }
    pts.delete(e.pointerId);
    if (!g) return;
    clearTimeout(g.lp);
    if (g.scroll) { if (!pts.size) g = null; return; }
    if (g.drag) ctlSend({ t: 'up', x: p.x, y: p.y });
    else if (!g.done) ctlSend({ t: 'click', x: g.p.x, y: g.p.y });
    g = null;
  };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  v.addEventListener('wheel', e => { if (V.control && V.granted) { e.preventDefault(); ctlSend({ t: 'wheel', dy: e.deltaY, dx: e.deltaX }); } }, { passive: false });
}

// ----- Explorer right-click "Send With FILEJET" (desktop) -----
let pickerPaths = null;
function pickerTargets() {
  const t = targetList();
  return t.length ? `<p class="muted" style="margin:14px 0 6px;font-weight:700">Send To</p><div class="targets" id="pkT">${t.map(x => `<button class="tgt ${x.key === D.target ? 'on' : ''}" data-t="${esc(x.key)}"><span class="av">${icon(x.ic)}</span>${esc(x.name)}</button>`).join('')}</div>`
    : `<p class="lead" style="margin-top:14px">Waiting for a phone or PC… Scan the QR on the Send page with your phone and it will appear here.</p>`;
}
function pickerRefresh() {
  const box = $('#pkBox'); if (!box || !pickerPaths) return;
  box.innerHTML = pickerTargets();
  const go = $('#pkGo'); if (go) go.disabled = !targetList().length;
}
function sendPicker(paths) {
  if (!paths || !paths.length) return;
  pickerPaths = paths;
  const names = paths.map(p => p.split(/[\\/]/).pop());
  modal(`<div class="sheet-h"><b>Send With FILEJET</b><button class="mini" data-close>${icon('x')}</button></div>
    <div class="pick-files">${names.map(n => esc(n)).join('<br>')}</div>
    <div id="pkBox">${pickerTargets()}</div>
    <div class="acts"><button class="btn" data-close>Cancel</button><button class="btn primary" id="pkGo" ${targetList().length ? '' : 'disabled'}>${icon('send')}<span>Send ${paths.length > 1 ? paths.length + ' Items' : 'Now'}</span></button></div>`, {
    onMount(b, close) {
      $('#pkBox', b).onclick = e => { const x = e.target.closest('[data-t]'); if (!x) return; D.target = x.dataset.t; renderTargets(); pickerRefresh(); sfx.tick(); };
      $('#pkGo', b).onclick = () => { const p = pickerPaths; pickerPaths = null; close(); go('home'); sendPaths(p); };
      $$('[data-close]', b).forEach(x => x.addEventListener('click', () => { pickerPaths = null; }));
    }
  });
}

// =====================================================================
// FILEJET CLOUD — Cloud Relay (any two networks), check-ins, announcements,
// messages from the FILEJET team, feedback and anonymous usage counts.
// File names and file contents are never sent; Cloud Relay only passes bytes through.
// =====================================================================
const CLOUD = 'https://filejet-admin.nexorallc.co';
const CL = {
  on: isDesktop || isNative,
  cfg: Object.assign({ flags: {}, relayFallbackSeconds: 8, relayMaxMB: 4096, heartbeatMinutes: 360 }, LS.get('ccfg', {})),
  q: LS.get('cq', []), blocked: LS.get('cblocked', false), outdated: false, timer: 0, agg: new Map(), errs: 0,
  get id() { let v = LS.get('cid', null); if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join(''); LS.set('cid', v); } return v; },
  get share() { return LS.get('telemetry', true) !== false; },
  set share(v) { LS.set('telemetry', !!v); },
  version() { return (isDesktop ? D.version : UPD.cur) || ''; },
  async post(path, body) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
    try { const r = await fetch(CLOUD + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal }); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || 'HTTP ' + r.status); e.status = r.status; throw e; } return j; }
    finally { clearTimeout(tm); }
  },
  async sys() {
    if (isDesktop) { try { return await beam.invoke('sysinfo'); } catch { return {}; } }
    const ua = navigator.userAgent, m = ua.match(/Android ([\d.]+);\s*([^;)]+?)(?:\s+Build|\))/);
    const c = navigator.connection || {};
    return { os: m ? 'Android ' + m[1] : 'Android', model: m ? m[2].trim() : '', net: navigator.onLine === false ? 'offline' : c.type || c.effectiveType || '' };
  },
  async hello(start) {
    if (!this.on || navigator.onLine === false) return;
    const s = await this.sys(), share = this.share;
    try {
      const r = await this.post('/v1/hello', { id: this.id, platform: isDesktop ? 'windows' : 'android', version: this.version(), telemetry: share, start: !!start,
        name: share ? myName() : '', os: share ? s.os : '', model: share ? s.model : '', net: share ? s.net : '', lang: share ? navigator.language : '' });
      this.apply(r); this.flush();
    } catch (e) { console.warn('cloud hello', e.message); }
  },
  apply(r) {
    this.cfg = Object.assign({}, this.cfg, r.config || {}); LS.set('ccfg', this.cfg);
    this.blocked = !!r.blocked; LS.set('cblocked', this.blocked); this.blockReason = r.blockReason || '';
    this.outdated = !!r.outdated;
    const f = this.cfg.flags || {};
    for (const k of ['globalSend', 'relay', 'phoneToPhone', 'offlineMode', 'screenShare', 'remoteControl', 'chat', 'feedback']) document.body.classList.toggle('no-' + k, f[k] === false);
    document.body.classList.toggle('cloud-blocked', this.blocked);
    this.banners(r.announcements || []);
    for (const m of r.messages || []) this.inbox.push({ kind: 'msg', ...m });
    for (const m of r.replies || []) this.inbox.push({ kind: 'reply', ...m });
    if (this.outdated && !this.toldOutdated) { this.toldOutdated = true; this.inbox.unshift({ kind: 'outdated' }); }
    this.showInbox();
    if (this.blocked) RL.stop(); else if (G.started && !RL.ws) RL.listen(G.code);
  },
  inbox: [], inboxOpen: false,
  showInbox() {
    if (this.inboxOpen || !this.inbox.length || !$('#modal').hidden) { if (this.inbox.length && !this.inboxOpen) setTimeout(() => this.showInbox(), 4000); return; }
    const m = this.inbox.shift(); this.inboxOpen = true;
    const done = () => { this.inboxOpen = false; setTimeout(() => this.showInbox(), 400); };
    let html;
    if (m.kind === 'outdated') html = `<div class="sheet-h"><b>Please Update FILEJET</b></div><p class="lead">${esc(this.cfg.forceUpdateMessage || 'This version is no longer supported.')}</p><div class="acts"><button class="btn" data-close>Later</button><button class="btn primary" id="clAct">${icon('download')}<span>Get The Update</span></button></div>`;
    else if (m.kind === 'reply') html = `<div class="sheet-h"><b>Reply From The FILEJET Team</b><button class="mini" data-close>${icon('x')}</button></div><p class="muted small">You wrote: “${esc(String(m.text).slice(0, 160))}${String(m.text).length > 160 ? '…' : ''}”</p><div class="cl-reply">${linkify(m.reply)}</div><div class="acts"><button class="btn primary" data-close>Got It</button></div>`;
    else html = `<div class="sheet-h"><b>${esc(m.title || 'Message From FILEJET')}</b><button class="mini" data-close>${icon('x')}</button></div><div class="cl-reply">${linkify(m.text)}</div><div class="acts"><button class="btn primary" data-close>OK</button></div>`;
    modal(html, { onMount: (b, close) => {
      const obs = new MutationObserver(() => { if ($('#modal').hidden) { obs.disconnect(); done(); } }); obs.observe($('#modal'), { attributes: true, attributeFilter: ['hidden'] });
      const a = $('#clAct', b); if (a) a.onclick = () => { close(); if (isDesktop || isNative) { go('settings'); UPD.check(true); } else openUrl(this.cfg.downloadUrl || 'https://filejet.nexorallc.co/download.html'); };
    } });
    sfx.pop();
    if (m.kind === 'msg') this.event('msgread', '', { id: m.id }, true);
  },
  banners(list) {
    const bar = $('#cloudBar'); if (!bar) return;
    const gone = new Set(LS.get('annGone', []));
    const items = [];
    if (this.blocked) items.push({ id: 'blk', level: 'critical', title: 'Cloud Features Are Blocked On This Device', text: this.blockReason || 'Global Send and Cloud Relay are turned off for this device. Wi-Fi and Offline transfers still work.', dismissible: 0 });
    if (this.cfg.maintenance) items.push({ id: 'mnt', level: 'warning', title: 'Global Send Maintenance', text: this.cfg.maintenanceMessage, dismissible: 0 });
    for (const a of list) if (!(a.dismissible && gone.has(a.id))) items.push(a);
    bar.innerHTML = items.map(a => `<div class="cl-ann ${esc(a.level || 'info')}" data-a="${esc(a.id)}"><span class="cl-ico">${icon(a.level === 'critical' || a.level === 'warning' ? 'alert' : 'bolt')}</span><div class="cl-t"><b>${esc(a.title)}</b>${a.text ? `<span>${linkify(a.text)}</span>` : ''}</div>${a.link ? `<button class="btn small" data-al="${esc(a.link)}">${esc(a.link_label || 'Open')}</button>` : ''}${a.dismissible ? `<button class="mini" data-ax title="Close">${icon('x')}</button>` : ''}</div>`).join('');
    $$('.cl-ann', bar).forEach(el => {
      const id = el.dataset.a, num = +id;
      if (num && !this.seen?.has(num)) { (this.seen = this.seen || new Set()).add(num); this.event('ann', '', { id: num }, true); }
      const l = $('[data-al]', el); if (l) l.onclick = () => { openUrl(l.dataset.al); if (num) this.event('ann', '', { id: num, click: 1 }, true); };
      const x = $('[data-ax]', el); if (x) x.onclick = () => { gone.add(num); LS.set('annGone', [...gone].slice(-50)); el.remove(); sfx.tap(); };
    });
  },
  event(type, name, data, always) {
    if (!this.on || (!always && !this.share)) return;
    this.q.push({ type, name: name || '', t: Date.now(), data: data || {} });
    if (this.q.length > 400) this.q.splice(0, this.q.length - 400);
    LS.set('cq', this.q);
    clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 15000);
  },
  feature(name) { this.event('feature', name); },
  async flush() {
    if (!this.on || !this.q.length || navigator.onLine === false || this.flushing) return;
    this.flushing = true;
    const batch = this.q.slice(0, 150);
    try { await this.post('/v1/events', { id: this.id, events: batch }); this.q.splice(0, batch.length); LS.set('cq', this.q); if (this.q.length) setTimeout(() => this.flush(), 2000); }
    catch (e) { if (e.status === 409) setTimeout(() => this.hello(), 1000); }
    finally { this.flushing = false; }
  },
  // one report per batch of files (a folder of 500 photos is one row, not 500)
  track(t) {
    if (!this.on || !['done', 'failed'].includes(t.state) || t._cl) return;
    t._cl = true;
    const method = t.relay ? 'relay' : t.global ? (t.p2p ? 'p2p' : 'global') : String(t.id).startsWith('x') ? 'ip' : OFF.active() ? 'offline' : 'lan';
    const kind = { img: 'image', vid: 'video', aud: 'audio', doc: 'document', zip: 'archive', app: 'app', oth: 'other' }[ftype(t.name).g];
    const key = method + '|' + t.dir;
    const a = this.agg.get(key) || { method, dir: t.dir, files: 0, size: 0, start: t.created || Date.now(), ok: true, error: '', kinds: {} };
    a.files++; a.size += t.size || 0; a.start = Math.min(a.start, t.created || Date.now()); a.kinds[kind] = (a.kinds[kind] || 0) + 1;
    if (t.state === 'failed') { a.ok = false; a.error = a.error || String(t.error || 'Failed').slice(0, 120); }
    clearTimeout(a.timer); this.agg.set(key, a);
    a.timer = setTimeout(() => {
      this.agg.delete(key);
      const top = Object.entries(a.kinds).sort((x, y) => y[1] - x[1])[0];
      this.event('transfer', '', { method: a.method, dir: a.dir, files: a.files, size: a.size, ms: Date.now() - a.start - 4000, ok: a.ok, error: a.error || undefined, kind: a.files > 1 && Object.keys(a.kinds).length > 1 ? 'mixed' : top && top[0] });
    }, 4000);
  },
  error(msg, stack, where) {
    if (!this.on || this.errs > 25) return; this.errs++;
    this.event('error', '', { message: String(msg || '').slice(0, 300), stack: String(stack || '').slice(0, 2000), where: where || 'ui' });
  },
  async feedback(kind, rating, text, email) { return this.post('/v1/feedback', { id: this.id, kind, rating, text, email, version: this.version(), platform: isDesktop ? 'windows' : 'android' }); },
  async forget() { await this.post('/v1/forget', { id: this.id }); LS.set('cid', null); LS.set('cq', []); this.q = []; },
  start() {
    if (!this.on) return;
    document.body.classList.add('is-app');
    addEventListener('error', e => this.error(e.message, e.error && e.error.stack, 'ui'));
    addEventListener('unhandledrejection', e => { const r = e.reason || {}; this.error(r.message || String(r), r.stack, 'promise'); });
    addEventListener('online', () => { this.hello(); if (G.started && !RL.listening) RL.listen(G.code); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(); else if (Date.now() - (this.last || 0) > 30 * 60e3) { this.last = Date.now(); this.hello(); } });
    setTimeout(() => { this.last = Date.now(); this.hello(true); }, 2500);
    const beat = () => setTimeout(() => { this.last = Date.now(); this.hello().finally(beat); }, Math.max(15, +this.cfg.heartbeatMinutes || 360) * 60e3);
    beat();
    this.banners([]);
    this.settingsUI();
  },
  settingsUI() {
    const sw = $('#sShare'); if (!sw) return;
    const paint = () => sw.classList.toggle('on', this.share); paint();
    sw.onclick = () => { this.share = !this.share; paint(); sfx.tick(); this.hello(); toast(this.share ? 'Thank You' : 'Usage Reports Off', this.share ? 'Anonymous counts help us make FILEJET faster.' : 'FILEJET will only check for messages and updates.', 'ok'); };
    $('#sFeedback').onclick = () => this.feedbackSheet();
    $('#sForget').onclick = () => modal(`<div class="sheet-h"><b>Delete My Cloud Data?</b><button class="mini" data-close>${icon('x')}</button></div><p class="lead">This erases this device's usage counts, feedback and messages from FILEJET Cloud. Your files are never stored there.</p><div class="acts"><button class="btn" data-close>Cancel</button><button class="btn primary" id="fgGo">Delete</button></div>`, { onMount: (b, close) => { $('#fgGo', b).onclick = async () => { try { await this.forget(); close(); toast('Cloud Data Deleted', 'This device starts fresh.', 'ok'); } catch (e) { toast('Could Not Delete', e.message, 'err'); } }; } });
    $('#sCloudId').textContent = this.id.slice(0, 8).toUpperCase();
  },
  feedbackSheet() {
    let rating = 0, kind = 'feedback';
    modal(`<div class="sheet-h"><b>Send Feedback</b><button class="mini" data-close>${icon('x')}</button></div>
      <p class="lead">Tell the FILEJET team anything — ideas, problems or praise. Replies appear right here in the app.</p>
      <div class="seg-pills" id="fbKind"><button class="on" data-k="feedback">Feedback</button><button data-k="bug">Problem</button><button data-k="idea">Idea</button></div>
      <div class="stars" id="fbStars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-label="${n} Stars">★</button>`).join('')}</div>
      <textarea id="fbText" rows="5" maxlength="4000" placeholder="Write your message…"></textarea>
      <input id="fbMail" type="email" placeholder="Email (Optional, For A Reply By Email)" style="margin-top:10px">
      <div class="acts"><button class="btn" data-close>Cancel</button><button class="btn primary" id="fbSend">${icon('send')}<span>Send</span></button></div>`, {
      onMount: (b, close) => {
        $$('#fbKind button', b).forEach(x => x.onclick = () => { kind = x.dataset.k; $$('#fbKind button', b).forEach(y => y.classList.toggle('on', y === x)); sfx.tick(); });
        $$('#fbStars button', b).forEach(x => x.onclick = () => { rating = +x.dataset.n; $$('#fbStars button', b).forEach(y => y.classList.toggle('on', +y.dataset.n <= rating)); sfx.tick(); });
        $('#fbSend', b).onclick = async () => {
          const t = $('#fbText', b).value.trim(); if (t.length < 2) { toast('Write A Message First', '', 'err'); return; }
          $('#fbSend', b).disabled = true;
          try { await this.feedback(kind, rating, t, $('#fbMail', b).value.trim()); close(); toast('Sent — Thank You!', 'The FILEJET team will read it soon.', 'ok'); sfx.chime(); }
          catch (e) { $('#fbSend', b).disabled = false; toast('Could Not Send', navigator.onLine === false ? 'Connect to the internet and try again.' : e.message, 'err'); }
        };
      }
    });
  }
};

// Cloud Relay socket that looks like a PeerJS DataConnection, so Global Send code works unchanged
class RelayConn {
  constructor(ws, metadata) {
    this.ws = ws; ws.binaryType = 'arraybuffer'; this.metadata = metadata || {}; this.open = false; this.relay = true; this._h = {};
    const self = this; let lowFn = null, lowTimer = 0;
    this.dataChannel = {
      binaryType: 'arraybuffer', bufferedAmountLowThreshold: 1 << 20,
      send(d) { ws.send(d); },
      get bufferedAmount() { return ws.bufferedAmount; },
      get readyState() { return ws.readyState === 1 && self.open ? 'open' : ws.readyState === 0 ? 'connecting' : 'closed'; },
      get onbufferedamountlow() { return lowFn; },
      set onbufferedamountlow(f) { lowFn = f; clearInterval(lowTimer); if (f) lowTimer = setInterval(() => { if (ws.bufferedAmount <= this.bufferedAmountLowThreshold || ws.readyState !== 1) { clearInterval(lowTimer); const g = lowFn; lowFn = null; g && g(); } }, 15); }
    };
    ws.onmessage = e => {
      if (typeof e.data === 'string' && e.data.startsWith('{"_r"')) {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m._r === 'ready' && !this.open) { this.open = true; this.emit('open'); }
        else if (m._r === 'error') { this.err = m; this.emit('error', m); }
        return;
      }
      this.emit('data', e.data);
    };
    ws.onclose = () => { const was = this.open; this.open = false; if (was || !this.closed) { this.closed = true; this.emit('close'); } };
    ws.onerror = () => this.emit('error', { message: navigator.onLine === false ? 'No Internet Connection' : 'Cloud Relay Unreachable' });
  }
  on(ev, f) { (this._h[ev] = this._h[ev] || []).push(f); return this; }
  emit(ev, ...a) { for (const f of this._h[ev] || []) { try { f(...a); } catch (e) { console.warn(e); } } }
  close() { try { this.ws.close(); } catch {} }
}
const RL = {
  ws: null, code: null, listening: false, back: 2000, pinger: 0,
  enabled() { return !CL.blocked && !CL.cfg.maintenance && CL.cfg.flags.relay !== false && navigator.onLine !== false; },
  url(kind, code, q = {}) { const u = new URL(CLOUD.replace(/^http/, 'ws') + '/v1/relay/' + kind + '/' + code); if (CL.on) u.searchParams.set('d', CL.id); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v); return u.toString(); },
  stop() { this.code = null; this.listening = false; clearInterval(this.pinger); if (this.ws) { const w = this.ws; this.ws = null; try { w.close(); } catch {} } },
  listen(code) {
    if (!code) return;
    if (this.ws && this.code === code) return;
    this.stop(); if (!this.enabled()) return;
    this.code = code;
    let ws; try { ws = this.ws = new WebSocket(this.url('host', code)); } catch { return; }
    ws.onmessage = e => {
      if (typeof e.data !== 'string') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m._r === 'listening') { this.listening = true; this.back = 2000; if (!G.linkedIn && G.peer && !G.peer.open) G.state('#gRecvState', 'ok', 'Ready — Waiting For Sender'); }
      else if (m._r === 'join') this.accept(m.sid, m.name);
    };
    clearInterval(this.pinger); this.pinger = setInterval(() => { try { ws.readyState === 1 && ws.send('{"ping":1}'); } catch {} }, 50000);
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null; this.listening = false; clearInterval(this.pinger);
      const c = this.code; this.back = Math.min(60000, this.back * 2);
      setTimeout(() => { if (this.code === c && !this.ws) { this.code = null; this.listen(c); } }, this.back);
    };
  },
  accept(sid, name) {
    const rc = new RelayConn(new WebSocket(this.url('session', this.code, { sid })), { name: name || 'Sender' });
    G.wire(rc, 'in');
  },
  join(code) { return new RelayConn(new WebSocket(this.url('join', code, { name: myName() })), { name: code }); }
};

// =====================================================================
// OFFLINE MODE — no internet, no router. The phone makes a private hotspot,
// the PC joins it, and the normal Wi-Fi engine moves files at full speed.
// =====================================================================
const OFF = {
  hs: null, plug: null,
  active() { return navigator.onLine === false || !!this.hs || !!this.joined; },
  P() { return this.plug || (this.plug = isNative ? (Cap.registerPlugin ? Cap.registerPlugin('OfflineHotspot') : Cap.Plugins.OfflineHotspot) : null); },
  wifiQR(h) { const e = s => String(s).replace(/([\;,:"])/g, '\\$1'); return `WIFI:T:WPA;S:${e(h.ssid)};P:${e(h.password)};;`; },
  phoneSheet() {
    CL.feature('offlineMode');
    const draw = (b) => {
      const h = this.hs;
      $('#offBody', b).innerHTML = h ? `
        <div class="off-net"><small>Network Name</small><b class="mono" id="offSsid">${esc(h.ssid)}</b><small>Password</small><b class="mono" id="offPass">${esc(h.password)}</b></div>
        <canvas id="offQR" class="g-qr"></canvas>
        <ol class="off-steps"><li>On your PC, open <b>FILEJET → Devices → Offline Mode</b>, choose <b>${esc(h.ssid)}</b> and type the password.</li><li>Tap <b>Scan Your PC's QR</b> below and point at the PC.</li><li>Send anything — no internet used.</li></ol>
        <div class="acts"><button class="btn" id="offStop">Stop Hotspot</button><button class="btn primary" id="offScan">${icon('scan')}<span>Scan Your PC's QR</span></button></div>`
        : `<ol class="off-steps"><li>This phone creates a private Wi-Fi hotspot — no SIM data or router needed.</li><li>Your PC joins it from <b>FILEJET → Devices → Offline Mode</b>.</li><li>Then send files at full Wi-Fi speed.</li></ol>
        <p class="muted small">Android may ask for Location or Nearby Devices permission — it's needed to start a hotspot. Location must be switched on.</p>
        <div class="acts"><button class="btn" data-close>Close</button><button class="btn primary" id="offStart">${icon('bolt')}<span>Start Offline Hotspot</span></button></div>`;
      paintIcons(b);
      if (h) { drawQR($('#offQR', b), this.wifiQR(h)); $('#offStop', b).onclick = async () => { await this.stop(); draw(b); }; $('#offScan', b).onclick = () => { $('#modal').hidden = true; openScanner('pc'); }; $('#offSsid', b).onclick = () => copyText(h.ssid); $('#offPass', b).onclick = () => copyText(h.password); }
      else $('#offStart', b).onclick = async e => { e.target.closest('button').disabled = true; await this.start(); draw(b); };
    };
    modal(`<div class="sheet-h"><b>Offline Mode</b><button class="mini" data-close>${icon('x')}</button></div><p class="lead">Send files between this phone and a PC with no internet at all.</p><div id="offBody"></div>`, { onMount: b => draw(b) });
  },
  async start() {
    const P = this.P(); if (!P) { toast('Offline Mode Needs The App', 'Install the FILEJET Android app to start a hotspot.', 'err'); return; }
    try { this.hs = await P.start(); sfx.link(); toast('Offline Hotspot On', this.hs.ssid, 'ok', 'bolt'); }
    catch (e) {
      const m = String(e && (e.message || e.code) || e);
      const why = /PERMISSION/.test(m) ? 'Allow the permission so Android can start the hotspot.' : /LOCATION/.test(m) ? 'Switch on Location in quick settings, then try again.' : /FAILED_3|INCOMPATIBLE/.test(m) ? 'Turn off your normal hotspot first, then try again.' : /FAILED_4|DISALLOWED/.test(m) ? 'This phone does not allow app hotspots. Use your normal hotspot from Settings instead, and connect the PC to it.' : /FAILED_1|CHANNEL/.test(m) ? 'No free Wi-Fi channel. Switch Wi-Fi off and on, then try again.' : 'Use your phone\'s normal hotspot from Settings instead, and connect the PC to it — FILEJET works the same way.';
      toast('Could Not Start Hotspot', why, 'err');
    }
  },
  async stop() { try { await this.P().stop(); } catch {} this.hs = null; },
  desktopInit() {
    const sel = $('#offSsidSel'), btn = $('#offJoin'), st = $('#offState'); if (!sel) return;
    const scan = async () => {
      $('#offRescan').disabled = true;
      try { const r = await beam.invoke('wifi:scan'); const nets = r.networks || []; sel.innerHTML = nets.length ? nets.map(n => `<option>${esc(n)}</option>`).join('') : '<option value="">No Networks Found — Tap Refresh</option>'; const pref = nets.find(n => /^(AndroidShare|DIRECT-|AndroidAP)/i.test(n)); if (pref) sel.value = pref; if (r.current) st.innerHTML = `<span class="dot"></span>Connected To ${esc(r.current)}`; }
      catch (e) { sel.innerHTML = '<option value="">Wi-Fi Unavailable</option>'; }
      $('#offRescan').disabled = false;
    };
    $('#offRescan').onclick = () => { sfx.tick(); scan(); };
    btn.onclick = async () => {
      const ssid = sel.value || $('#offSsidIn').value.trim(), password = $('#offPassIn').value;
      if (!ssid) { toast('Choose The Phone\'s Network', 'Start Offline Mode on the phone first, then tap Refresh.', 'err'); return; }
      btn.disabled = true; st.className = 'g-state wait'; st.innerHTML = `<span class="dot"></span>Joining ${esc(ssid)}…`;
      CL.feature('offlineJoin');
      try {
        await beam.invoke('wifi:join', { ssid, password });
        this.joined = ssid; st.className = 'g-state ok'; st.innerHTML = `<span class="dot"></span>Connected To ${esc(ssid)} — Now Scan This PC's QR From The Phone`;
        sfx.link(); toast('Joined ' + ssid, 'Scan the QR on the Send page with your phone.', 'ok', 'bolt');
        setTimeout(async () => { D.ips = await beam.invoke('ips'); D.ipIdx = 0; renderPair(); go('home'); }, 1500);
      } catch (e) { st.className = 'g-state bad'; st.innerHTML = `<span class="dot"></span>${esc(cleanErr(e))}`; sfx.error(); }
      btn.disabled = false;
    };
    $('#offManual').onclick = () => { const m = $('#offSsidIn'); m.hidden = !m.hidden; if (!m.hidden) m.focus(); };
    scan();
  }
};
function netBadge() {
  const off = navigator.onLine === false;
  document.body.classList.toggle('is-offline', off);
  const g = $('#gOffline'); if (g) g.hidden = !off;
}
addEventListener('online', netBadge); addEventListener('offline', netBadge);

// =====================================================================
// BOOT
// =====================================================================
let hero = null;
async function boot() {
  paintIcons();
  sfx.enabled = LS.get('sounds', true);
  try {
    if (isDesktop) hero = createHero($('#hero3d'));
    else hero = createHero($('#hero3dc'), { compact: true });
  } catch (e) { console.warn('3D unavailable', e); }
  try { if (isDesktop) await desktopInit(); else clientInit(); } catch (e) { console.error(e); toast('Startup Problem', e.message, 'err'); }
  renderT();
  setTimeout(() => G.ensure(), 1500);
  UPD.init();
  CL.start(); netBadge();
  if (isDesktop) OFF.desktopInit();
  else { const ob = $('#cOffline'); if (ob) ob.onclick = () => OFF.phoneSheet(); if (!isNative && ob) ob.hidden = true; }
  setTimeout(() => { document.body.classList.remove('booting'); setTimeout(() => { const sp = $('#splash'); sp && sp.remove(); }, 700); }, 900);
}
if (isDesktop) {
  // link:text handler lives in main via generic invoke
}
boot();
