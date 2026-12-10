// FILEJET — Beam Engine (HTTP transfer server)
// Chunked, parallel, zero-copy streaming over plain HTTP for maximum LAN speed.
'use strict';
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { EventEmitter } = require('events');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav'
};

function rid(n = 12) { return crypto.randomBytes(n).toString('base64url'); }
function safeName(n) {
  n = String(n || 'file').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '_').trim();
  return n.slice(0, 200) || 'file';
}
function safeRel(rel) {
  if (!rel) return '';
  return String(rel).split(/[\\/]+/).filter(p => p && p !== '.' && p !== '..').map(safeName).slice(0, 20).join(path.sep);
}
async function uniquePath(p) {
  const dir = path.dirname(p), ext = path.extname(p), base = path.basename(p, ext);
  let cand = p, i = 1;
  for (;;) {
    try { await fsp.access(cand); cand = path.join(dir, `${base} (${i++})${ext}`); }
    catch { return cand; }
  }
}
function localIPs() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) {
        const virt = /vmware|virtualbox|vethernet|hyper-v|loopback|docker|wsl|tailscale|zerotier|vpn/i.test(name);
        out.push({ ip: a.address, name, virtual: virt });
      }
    }
  }
  out.sort((a, b) => (a.virtual - b.virtual) || (rank(a.ip) - rank(b.ip)));
  return out;
  function rank(ip) { return ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3; }
}

class BeamServer extends EventEmitter {
  constructor({ uiDir, settings, version }) {
    super();
    this.uiDir = uiDir;
    this.settings = settings; // object with getters: deviceName, saveDir, id, pin, trusted
    this.version = version;
    this.devices = new Map();   // id -> {id,name,platform,ip,lastSeen}
    this.uploads = new Map();   // id -> upload state
    this.outbox = [];           // {id,to,name,size,path,created}
    this.messages = [];         // {seq,from,fromName,to,text,time}
    this.signals = [];          // WebRTC signalling for Screen Share: {seq,to,msg}
    this.offerSeq = 0;
    this.seq = 0;
    this.waiters = new Set();
    this.knocks = new Map();    // knockId -> {resolve, device}
    this.port = 0;
    this.boot = rid(6); // changes every app start so phones reset their event cursor
  }

  get pin() { return this.settings.pin; }

  start(port = 47800) {
    return new Promise((resolve, reject) => {
      const tryPort = (p, left) => {
        const srv = http.createServer((q, s) => this.handle(q, s).catch(e => this.fail(s, 500, e.message)));
        srv.keepAliveTimeout = 65000;
        srv.headersTimeout = 70000;
        srv.requestTimeout = 0;
        srv.on('connection', sock => { sock.setNoDelay(true); });
        srv.once('error', err => {
          if (err.code === 'EADDRINUSE' && left > 0) tryPort(p + 1, left - 1); else reject(err);
        });
        srv.listen(p, '0.0.0.0', () => { this.server = srv; this.port = p; this.startSweep(); resolve(p); });
      };
      tryPort(port, 12);
    });
  }
  startSweep() {
    clearInterval(this.sweep); this.lastOnline = '';
    this.sweep = setInterval(() => { const on = this.deviceList().filter(d => d.online).map(d => d.id).sort().join(','); if (on !== this.lastOnline) { this.lastOnline = on; this.emit('devices', this.deviceList()); } }, 5000);
    if (this.sweep.unref) this.sweep.unref();
  }
  stop() { clearInterval(this.sweep); try { this.server && (this.server.close(), this.server.closeAllConnections()); } catch {} for (const w of this.waiters) w(); }

  // ---------- helpers ----------
  cors(s) {
    s.setHeader('Access-Control-Allow-Origin', '*');
    s.setHeader('Access-Control-Allow-Headers', 'content-type,x-beam-key,x-beam-dev');
    s.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
    s.setHeader('Access-Control-Expose-Headers', 'content-length,content-disposition');
    s.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  json(s, code, obj) {
    const b = Buffer.from(JSON.stringify(obj));
    s.writeHead(code, { 'content-type': 'application/json', 'content-length': b.length, 'cache-control': 'no-store' });
    s.end(b);
  }
  fail(s, code, msg) { if (!s.headersSent) this.json(s, code, { ok: false, error: msg }); else s.destroy(); }
  async body(q, limit = 1 << 20) {
    const chunks = []; let n = 0;
    for await (const c of q) { n += c.length; if (n > limit) throw new Error('Body Too Large'); chunks.push(c); }
    const t = Buffer.concat(chunks).toString('utf8');
    return t ? JSON.parse(t) : {};
  }
  authed(q, u) {
    const k = q.headers['x-beam-key'] || u.searchParams.get('k');
    return k && String(k) === String(this.pin);
  }
  touch(q, u, extra) {
    const id = q.headers['x-beam-dev'] || u.searchParams.get('dev');
    if (!id) return null;
    let d = this.devices.get(id);
    const ip = (q.socket.remoteAddress || '').replace('::ffff:', '');
    if (!d) { d = { id, name: 'Device', platform: 'unknown', ip, lastSeen: 0 }; this.devices.set(id, d); }
    const fresh = Date.now() - d.lastSeen > 30000;
    const wasLeft = d.left;
    Object.assign(d, extra || {}, { ip, lastSeen: Date.now(), left: false });
    if (wasLeft && !fresh && !extra) this.emit('devices', this.deviceList());
    if (fresh || extra) this.emit('devices', this.deviceList());
    return d;
  }
  deviceList() {
    const now = Date.now();
    return [...this.devices.values()].map(d => ({ ...d, online: !d.left && now - d.lastSeen < 40000 }));
  }
  push(evt) { // wake long-polls
    this.seq++;
    for (const w of this.waiters) w();
  }

  // ---------- router ----------
  async handle(q, s) {
    this.cors(s);
    if (q.method === 'OPTIONS') { s.writeHead(204); return s.end(); }
    const u = new URL(q.url, 'http://x');
    const p = u.pathname;

    if (!p.startsWith('/api/')) return this.serveStatic(p, s);

    if (p === '/api/info') {
      return this.json(s, 200, {
        app: 'FILEJET', version: this.version, id: this.settings.id, name: this.settings.deviceName,
        platform: process.platform === 'win32' ? 'windows' : process.platform, port: this.port
      });
    }

    if (p === '/api/knock' && q.method === 'POST') {
      // A nearby device asks to connect without a PIN. The owner approves on screen.
      const b = await this.body(q);
      const dev = { id: String(b.id || rid(6)), name: String(b.name || 'Device').slice(0, 60), platform: String(b.platform || 'unknown').slice(0, 20), ip: (q.socket.remoteAddress || '').replace('::ffff:', '') };
      if (this.settings.trusted && this.settings.trusted[dev.id]) return this.json(s, 200, { ok: true, key: this.pin });
      const kid = rid(6);
      const result = await new Promise(res => {
        const t = setTimeout(() => { this.knocks.delete(kid); res(false); }, 45000);
        this.knocks.set(kid, { device: dev, resolve: v => { clearTimeout(t); this.knocks.delete(kid); res(v); } });
        this.emit('knock', { kid, device: dev });
        q.on('close', () => { if (this.knocks.has(kid)) { this.knocks.get(kid).resolve(false); this.emit('knock-cancel', kid); } });
      });
      return this.json(s, result ? 200 : 403, result ? { ok: true, key: this.pin } : { ok: false, error: 'Request Declined' });
    }

    if (!this.authed(q, u)) return this.fail(s, 401, 'Wrong PIN');

    if (p === '/api/hello' && q.method === 'POST') {
      const b = await this.body(q);
      const d = this.touch(q, u, { name: String(b.name || 'Device').slice(0, 60), platform: String(b.platform || 'unknown').slice(0, 20) });
      this.emit('hello', d);
      return this.json(s, 200, { ok: true, boot: this.boot, host: { id: this.settings.id, name: this.settings.deviceName, platform: 'windows', version: this.version } });
    }

    if (p === '/api/bye' && q.method === 'POST') {
      const id = q.headers['x-beam-dev'] || u.searchParams.get('dev');
      const d = id && this.devices.get(id);
      if (d) { d.left = true; this.emit('devices', this.deviceList()); }
      return this.json(s, 200, { ok: true });
    }

    const dev = this.touch(q, u);

    if (p === '/api/upload/init' && q.method === 'POST') {
      const b = await this.body(q);
      const size = Math.max(0, Number(b.size) || 0);
      const rel = safeRel(b.rel ? path.dirname(b.rel) : '');
      const dir = path.join(this.settings.saveDir, rel === '.' ? '' : rel);
      await fsp.mkdir(dir, { recursive: true });
      const name = safeName(b.name);
      const id = rid(9);
      const tmp = path.join(dir, `.${name}.${id}.beampart`);
      const fd = await fsp.open(tmp, 'w');
      if (size > 0) { try { await fd.truncate(size); } catch {} }
      const up = { id, fd, tmp, dir, name, size, received: 0, started: Date.now(), from: dev ? dev.name : (b.fromName || 'Device'), devId: dev && dev.id, batch: b.batch, last: 0 };
      this.uploads.set(id, up);
      this.emit('transfer', this.upView(up, 'active'));
      return this.json(s, 200, { ok: true, id, chunk: 8 << 20 });
    }

    if (p === '/api/upload/chunk' && q.method === 'PUT') {
      const up = this.uploads.get(u.searchParams.get('id'));
      if (!up) return this.fail(s, 404, 'Unknown Upload');
      const offset = Number(u.searchParams.get('offset')) || 0;
      let pos = offset;
      await new Promise((res, rej) => {
        // gather ~2 MB before each disk write: far fewer syscalls than writing every 64 KB packet
        let parts = [], size = 0, writing = false, ended = false, failed = false;
        const flush = () => {
          if (writing || !size) { if (!writing && ended && !failed) res(); return; }
          const buf = parts.length === 1 ? parts[0] : Buffer.concat(parts, size);
          const at = pos; pos += size; parts = []; size = 0; writing = true;
          up.fd.write(buf, 0, buf.length, at).then(() => {
            writing = false; up.received += buf.length;
            const now = Date.now();
            if (now - up.last > 120) { up.last = now; this.emit('transfer', this.upView(up, 'active')); }
            if (q.isPaused()) q.resume();
            flush();
          }, e => { failed = true; rej(e); });
        };
        q.on('data', chunk => { parts.push(chunk); size += chunk.length; if (size >= (2 << 20)) { if (writing) q.pause(); else flush(); } });
        q.on('end', () => { ended = true; flush(); });
        q.on('error', rej);
        q.on('aborted', () => rej(new Error('Aborted')));
      });
      return this.json(s, 200, { ok: true, written: pos - offset });
    }

    if (p === '/api/upload/done' && q.method === 'POST') {
      const b = await this.body(q);
      const up = this.uploads.get(b.id);
      if (!up) return this.fail(s, 404, 'Unknown Upload');
      await up.fd.close();
      const final = await uniquePath(path.join(up.dir, up.name));
      await fsp.rename(up.tmp, final);
      this.uploads.delete(up.id);
      up.final = final;
      up.received = up.size;
      const v = this.upView(up, 'done');
      this.emit('transfer', v);
      this.emit('received', v);
      return this.json(s, 200, { ok: true, path: path.basename(final) });
    }

    if (p === '/api/upload/cancel' && q.method === 'POST') {
      const b = await this.body(q);
      const up = this.uploads.get(b.id);
      if (up) {
        this.uploads.delete(up.id);
        try { await up.fd.close(); } catch {}
        try { await fsp.unlink(up.tmp); } catch {}
        this.emit('transfer', this.upView(up, 'cancelled'));
      }
      return this.json(s, 200, { ok: true });
    }

    if (p === '/api/text' && q.method === 'POST') {
      const b = await this.body(q);
      const m = { seq: ++this.offerSeq, from: dev ? dev.id : 'web', fromName: dev ? dev.name : 'Browser', to: this.settings.id, text: String(b.text || '').slice(0, 100000), time: Date.now() };
      this.messages.push(m); if (this.messages.length > 300) this.messages.shift();
      this.emit('message', m);
      return this.json(s, 200, { ok: true });
    }

    if (p === '/api/events') {
      const since = Number(u.searchParams.get('since')) || 0;
      const devId = dev ? dev.id : '';
      const collect = () => {
        const offers = this.outbox.filter(o => o.seq > since && (o.to === devId || o.to === '*')).map(o => ({ id: o.id, seq: o.seq, name: o.name, size: o.size, rel: o.rel }));
        const msgs = this.messages.filter(m => m.seq > since && (m.to === devId || m.to === '*'));
        const signals = this.signals.filter(g => g.seq > since && g.to === devId).map(g => g.msg);
        return { offers, messages: msgs, signals };
      };
      let r = collect();
      if (!r.offers.length && !r.messages.length && !r.signals.length) {
        await new Promise(res => {
          const w = () => { clearTimeout(t); this.waiters.delete(w); res(); };
          const t = setTimeout(w, 25000);
          this.waiters.add(w);
          q.on('close', w);
        });
        r = collect();
      }
      return this.json(s, 200, { ok: true, boot: this.boot, seq: this.offerSeq, ...r });
    }

    if (p === '/api/signal' && q.method === 'POST') {
      const b = await this.body(q, 256 * 1024);
      if (!dev) return this.fail(s, 400, 'Unknown Device');
      this.emit('signal', { from: dev.id, fromName: dev.name, msg: b.msg || {} });
      return this.json(s, 200, { ok: true });
    }

    if (p === '/api/file') {
      const o = this.outbox.find(x => x.id === u.searchParams.get('id'));
      if (!o) return this.fail(s, 404, 'File Not Found');
      return this.streamFile(q, s, o);
    }

    if (p === '/api/file/ack' && q.method === 'POST') {
      const b = await this.body(q);
      const o = this.outbox.find(x => x.id === b.id);
      if (o) this.emit('offer-done', { id: o.id, name: o.name, size: o.size, to: dev ? dev.name : 'Device', path: o.path });
      return this.json(s, 200, { ok: true });
    }

    this.fail(s, 404, 'Not Found');
  }

  upView(up, state) {
    return { id: up.id, dir: 'in', name: up.name, size: up.size, done: up.received, state, peer: up.from, started: up.started, path: up.final || null, batch: up.batch };
  }

  streamFile(q, s, o) {
    let st;
    try { st = fs.statSync(o.path); } catch { return this.fail(s, 404, 'File Missing'); }
    const total = st.size;
    let start = 0, end = total - 1, code = 200;
    const range = q.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      if (m) { start = m[1] ? +m[1] : 0; end = m[2] ? +m[2] : total - 1; code = 206; }
    }
    const headers = {
      'content-type': 'application/octet-stream', 'content-length': end - start + 1, 'accept-ranges': 'bytes',
      'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(o.name)}`, 'cache-control': 'no-store'
    };
    if (code === 206) headers['content-range'] = `bytes ${start}-${end}/${total}`;
    s.writeHead(code, headers);
    const rs = fs.createReadStream(o.path, { start, end, highWaterMark: 1 << 20 });
    const view = { id: 'out-' + o.id, dir: 'out', name: o.name, size: total, done: start, state: 'active', peer: o.toName || 'Device', started: Date.now() };
    let last = 0;
    rs.on('data', c => {
      view.done += c.length;
      const now = Date.now();
      if (now - last > 150) { last = now; this.emit('transfer', { ...view }); }
    });
    rs.on('end', () => this.emit('transfer', { ...view, done: total, state: 'done' }));
    s.on('close', () => { if (view.done < total) { rs.destroy(); this.emit('transfer', { ...view, state: 'paused' }); } });
    rs.pipe(s);
  }

  // Desktop queues files for a phone/browser to pull
  offer(toId, files) {
    const toName = toId === '*' ? 'All Devices' : (this.devices.get(toId) || {}).name;
    const out = [];
    for (const f of files) {
      const o = { id: rid(9), seq: ++this.offerSeq, to: toId, toName, name: f.name, size: f.size, path: f.path, rel: f.rel || '', created: Date.now() };
      this.outbox.push(o); out.push(o);
    }
    if (this.outbox.length > 2000) this.outbox.splice(0, this.outbox.length - 2000);
    this.push();
    return out;
  }
  signalTo(toId, msg) {
    this.signals.push({ seq: ++this.offerSeq, to: toId, msg, time: Date.now() });
    const cut = Date.now() - 120000; this.signals = this.signals.filter(g => g.time > cut).slice(-500);
    this.push();
  }
  sendText(toId, text) {
    const m = { seq: ++this.offerSeq, from: this.settings.id, fromName: this.settings.deviceName, to: toId, text, time: Date.now() };
    this.messages.push(m); if (this.messages.length > 300) this.messages.shift();
    this.push();
    return m;
  }
  answerKnock(kid, ok, trust) {
    const k = this.knocks.get(kid);
    if (!k) return false;
    if (ok && trust && this.settings.trust) this.settings.trust(k.device);
    k.resolve(!!ok);
    return true;
  }

  async serveStatic(p, s) {
    if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(this.uiDir, decodeURIComponent(p)));
    if (!file.startsWith(this.uiDir)) return this.fail(s, 403, 'Forbidden');
    try {
      const st = await fsp.stat(file);
      if (!st.isFile()) throw 0;
      s.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-cache' });
      fs.createReadStream(file).pipe(s);
    } catch { this.fail(s, 404, 'Not Found'); }
  }
}

module.exports = { BeamServer, localIPs, rid, safeName, uniquePath };
