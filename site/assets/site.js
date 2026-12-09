// FILEJET website — shared chrome, the flying-jet contrail, mode demo, FAQ, film
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REL = 'https://github.com/maxroorr/filejet/releases/latest/download/';
export const LINKS = { win: REL + 'FILEJET-Setup.exe', zip: REL + 'FILEJET-Windows-Portable.zip', apk: REL + 'FILEJET-Android.apk', nexora: 'https://www.nexorallc.co', linkedin: 'https://www.linkedin.com/company/nexorallc-official', github: 'https://github.com/maxroorr/filejet' };
const JET = 'M44 -14L55 18V64A36 36 0 0 1 19 100H0V78H19A14 14 0 0 0 33 64V18ZM44 0L48.5 8L48 20L40 20L39.5 8ZM33 16L21 30L33 27ZM55 16L67 30L55 27ZM33 30L1 60V67L33 57ZM55 30L87 60V67L55 57Z';
const I = {
  win: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  android: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  down: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 18v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24">${I[n]}</svg>`;

// ---------- shared nav + footer ----------
function chrome() {
  const page = document.body.dataset.page;
  const nav = document.createElement('header');
  nav.className = 'nav';
  nav.innerHTML = `<div class="wrap">
    <a class="logo" href="index.html" aria-label="FILEJET Home"><img src="assets/wordmark.svg" alt="FILEJET"></a>
    <nav class="links">
      <a href="index.html#modes">How It Works</a><a href="index.html#features">Features</a>
      <a href="guide.html" class="${page === 'guide' ? 'on' : ''}">Guide</a><a href="download.html" class="${page === 'download' ? 'on' : ''}">Download</a>
    </nav><div class="sp"></div>
    <a class="btn primary small" href="download.html">${ic('down')}<span>Download Free</span></a></div>`;
  document.body.prepend(nav);
  const sc = () => nav.classList.toggle('scrolled', scrollY > 20);
  addEventListener('scroll', sc, { passive: true }); sc();
  const f = document.createElement('footer');
  f.innerHTML = `<div class="wrap"><div class="top">
    <div><img src="assets/wordmark-white.svg" alt="FILEJET"><p>Send any file, anywhere. Phone to PC, PC to PC, city to city — free, private and fast.</p></div>
    <div><h4>Product</h4><a href="index.html#features">Features</a><a href="index.html#modes">How It Works</a><a href="download.html">Download</a><a href="guide.html">User Guide</a></div>
    <div><h4>Download</h4><a href="${LINKS.win}">Windows Installer</a><a href="${LINKS.zip}">Windows Portable</a><a href="${LINKS.apk}">Android APK</a><a href="${LINKS.github}" target="_blank" rel="noopener">GitHub</a></div>
    <div><h4>Company</h4><a href="${LINKS.nexora}" target="_blank" rel="noopener">NEXORA LLC</a><a href="mailto:support@nexorallc.co">support@nexorallc.co</a><a href="privacy.html">Privacy</a></div>
  </div><div class="bottom"><span>© ${new Date().getFullYear()} FILEJET. All Rights Reserved.</span><span>Made by <a href="${LINKS.linkedin}" target="_blank" rel="noopener">NEXORA LLC</a></span></div></div>`;
  document.body.append(f);
  $$('[data-link]').forEach(a => { a.href = LINKS[a.dataset.link]; });
}

// ---------- the jet that flies down the page, drawing its contrail ----------
function flight() {
  const zone = $('#flight'); if (!zone || matchMedia('(max-width:960px)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.classList.add('contrail');
  svg.innerHTML = `<defs><linearGradient id="trailGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FB8FF" stop-opacity=".2"/><stop offset="1" stop-color="#1F6FFF"/></linearGradient></defs><path class="ghost"/><path class="trail"/>`;
  zone.appendChild(svg);
  const jet = document.createElement('div'); jet.className = 'jetfly';
  jet.innerHTML = `<svg viewBox="-2 -16 92 118"><defs><linearGradient id="jg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FD8FF"/><stop offset="1" stop-color="#1F6FFF"/></linearGradient></defs><path fill="url(#jg)" fill-rule="evenodd" d="${JET}"/></svg>`;
  zone.appendChild(jet);
  const ghost = svg.querySelector('.ghost'), trail = svg.querySelector('.trail');
  let len = 0;
  function build() {
    const w = zone.offsetWidth, h = zone.offsetHeight; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.style.height = h + 'px';
    // gentle S-curves along the page margins, passing between sections
    const pts = [[w * 0.86, 0]];
    const legs = Math.max(3, Math.round(h / 900));
    for (let i = 1; i <= legs; i++) pts.push([i % 2 ? w * 0.06 : w * 0.94, (h * i) / legs]);
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const my = (y0 + y1) / 2; d += ` C${x0} ${my} ${x1} ${my} ${x1} ${y1}`; }
    ghost.setAttribute('d', d); trail.setAttribute('d', d);
    len = trail.getTotalLength(); trail.style.strokeDasharray = len; update();
  }
  function update() {
    const r = zone.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight * 0.55 - r.top) / r.height));
    const at = p * len;
    trail.style.strokeDashoffset = len - at;
    const a = trail.getPointAtLength(Math.max(0, at)), b = trail.getPointAtLength(Math.min(len, at + 2));
    const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90;
    jet.style.transform = `translate(${a.x - 27}px,${a.y - 33}px) rotate(${ang}deg)`;
    jet.style.opacity = p > 0.002 && p < 0.998 ? 1 : 0.0;
  }
  build(); addEventListener('resize', build); addEventListener('scroll', update, { passive: true });
  new ResizeObserver(build).observe(zone);
}

// ---------- modes demo ----------
function modes() {
  const tabs = $$('.mode-tab'); if (!tabs.length) return;
  let i = 0, t;
  const show = k => { i = k; tabs.forEach((x, j) => x.classList.toggle('on', j === k)); $$('.scene').forEach((s, j) => s.classList.toggle('on', j === k)); clearTimeout(t); t = setTimeout(() => show((i + 1) % tabs.length), 6000); };
  tabs.forEach((b, k) => b.addEventListener('click', () => show(k)));
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { show(i); io.disconnect(); } }, { threshold: .3 }); io.observe($('.modes'));
}
// ---------- faq ----------
function faq() { $$('.q button').forEach(b => b.addEventListener('click', () => { const q = b.parentElement; q.classList.toggle('open'); b.setAttribute('aria-expanded', q.classList.contains('open')); })); }
// ---------- film ----------
function film() {
  const f = $('.film-frame'); if (!f) return;
  const v = f.querySelector('video');
  f.querySelector('.play').addEventListener('click', () => { f.classList.add('playing'); v.controls = true; v.muted = false; v.play(); });
  v.addEventListener('ended', () => f.classList.remove('playing'));
  $$('.film-tabs button').forEach(b => b.addEventListener('click', () => {
    if (b.classList.contains('on')) return;
    $$('.film-tabs button').forEach(x => x.classList.toggle('on', x === b));
    v.pause(); v.controls = false; f.classList.remove('playing');
    v.poster = b.dataset.poster; v.querySelector('source').src = b.dataset.src; v.load();
    const cap = $('#filmCap'); if (cap) cap.textContent = b.dataset.cap;
  }));
}
// ---------- quiet reveals ----------
function reveals() { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 }); $$('.reveal').forEach(el => io.observe(el)); }
// ---------- toc highlight ----------
function toc() {
  const links = $$('.toc a'); if (!links.length) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
  $$('.doc h2[id]').forEach(h => io.observe(h));
}

chrome(); flight(); modes(); faq(); film(); reveals(); toc();
const stage = $('#stage3d');
if (stage) import('./logo3d.js').then(m => m.createHero(stage, { compact: true })).catch(() => {});
