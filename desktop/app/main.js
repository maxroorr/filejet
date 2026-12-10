// FILEJET — Desktop main process
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, clipboard, session, desktopCapturer, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const http = require('http');
const dgram = require('dgram');
const { BeamServer, localIPs, rid, safeName, uniquePath } = require('./server');
const { InputEngine, comboFor } = require('./input');
const { execFile } = require('child_process');

const VERSION = app.getVersion();
const UI_DIR = path.join(__dirname, '..', 'ui');
const DISCO_PORT = 47801;

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.setAppUserModelId('co.nexorallc.filejet');

// ---------------- settings & history ----------------
const userDir = app.getPath('userData');
const SETTINGS_FILE = path.join(userDir, 'settings.json');
const HISTORY_FILE = path.join(userDir, 'history.json');
const LINKS_FILE = path.join(userDir, 'links.json');
function readJSON(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } }
function writeJSON(f, v) { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 1)); } catch {} }
const newPin = () => String(Math.floor(100000 + Math.random() * 900000));

const settings = Object.assign({
  id: rid(8),
  deviceName: (os.hostname() || 'My PC').replace(/-/g, ' '),
  saveDir: path.join(app.getPath('downloads'), 'FILEJET'),
  port: 47800,
  pin: newPin(),
  sounds: true,
  notify: true,
  openOnReceive: false,
  startWithWindows: false,
  closeToTray: true,
  contextMenu: true,
  allowControl: true,
  accent: 'lagoon',
  trusted: {}
}, readJSON(SETTINGS_FILE, {}));
settings.trust = dev => { settings.trusted[dev.id] = { name: dev.name, at: Date.now() }; saveSettings(); };
function saveSettings() { const { trust, ...rest } = settings; writeJSON(SETTINGS_FILE, rest); }
saveSettings();

let history = readJSON(HISTORY_FILE, []);
let links = readJSON(LINKS_FILE, []); // remote FILEJET PCs: {id,name,host,port,key}
function addHistory(rec) {
  history.unshift(rec); if (history.length > 800) history.length = 800;
  writeJSON(HISTORY_FILE, history);
  send('history', history);
}

// ---------------- window ----------------
let win, tray, server;
function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send('beam', { ch, data }); }

function createWindow() {
  win = new BrowserWindow({
    width: 1340, height: 860, minWidth: 1060, minHeight: 680,
    frame: false, show: false, backgroundColor: '#F4F5EF',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  win.loadFile(path.join(UI_DIR, 'index.html'));
  win.once('ready-to-show', () => win.show());
  if (process.env.FILEJET_SHOT) {
    const shots = process.env.FILEJET_SHOT.split(','); // dev-only screenshot hook
    win.webContents.on('console-message', (e, lvl, msg) => console.error('[ui]', msg));
    win.webContents.once('did-finish-load', async () => {
      console.error('[shot] loaded');
      for (const s of shots) {
        const [view, file] = s.split('=');
        await new Promise(r => setTimeout(r, 3500));
        await win.webContents.executeJavaScript(`document.querySelector('[data-go=${view}]').click()`);
        await new Promise(r => setTimeout(r, 1800));
        console.error('[shot] capturing', view);
        fs.writeFileSync(file, (await win.webContents.capturePage()).toPNG());
        console.error('[shot] saved', file);
      }
      app.isQuitting = true; app.quit();
    });
  }
  win.on('maximize', () => send('win', { max: true }));
  win.on('unmaximize', () => send('win', { max: false }));
  win.on('close', e => {
    if (settings.closeToTray && !app.isQuitting) { e.preventDefault(); win.hide(); }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

function createTray() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'tray.png'));
    tray = new Tray(img.isEmpty() ? nativeImage.createEmpty() : img);
    tray.setToolTip('FILEJET — Send Any File, Anywhere');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open FILEJET', click: () => { win.show(); win.focus(); } },
      { label: 'Open Received Folder', click: () => shell.openPath(settings.saveDir) },
      { type: 'separator' },
      { label: 'Quit', click: () => { app.isQuitting = true; app.quit(); } }
    ]));
    tray.on('click', () => { win.show(); win.focus(); });
  } catch {}
}

// ---------------- server ----------------
async function startServer() {
  fs.mkdirSync(settings.saveDir, { recursive: true });
  server = new BeamServer({ uiDir: UI_DIR, settings, version: VERSION });
  const port = await server.start(settings.port);
  server.on('transfer', t => send('transfer', t));
  server.on('devices', d => send('devices', d));
  server.on('hello', d => send('toast', { kind: 'link', title: 'Device Connected', text: `${d.name} is now linked to this PC.` }));
  server.on('knock', k => { send('knock', k); if (!win.isFocused()) notify('Connection Request', `${k.device.name} wants to connect.`); });
  server.on('knock-cancel', kid => send('knock-cancel', kid));
  server.on('signal', g => { send('signal', g); if (g.msg && g.msg.type === 'screen-request') { if (!win.isVisible()) win.show(); if (!win.isFocused()) notify('Screen Share Request', `${g.fromName} wants to view your screen.`); } });
  server.on('message', m => { send('message', m); if (!win.isFocused()) notify(`Message From ${m.fromName}`, m.text.slice(0, 120)); });
  server.on('received', t => {
    addHistory({ id: t.id, dir: 'in', name: t.name, size: t.size, peer: t.peer, path: t.path, time: Date.now(), ms: Date.now() - t.started });
    if (!win.isFocused()) notify('File Received', `${t.name} from ${t.peer}`);
    if (settings.openOnReceive) shell.showItemInFolder(t.path);
  });
  server.on('offer-done', o => addHistory({ id: 'o' + o.id, dir: 'out', name: o.name, size: o.size, peer: o.to, path: o.path, time: Date.now() }));
  return port;
}
function notify(title, body) {
  if (!settings.notify || !Notification.isSupported()) return;
  try { new Notification({ title, body, icon: path.join(__dirname, '..', 'build', 'icon.png') }).show(); } catch {}
}

// ---------------- LAN discovery (UDP broadcast) ----------------
const nearby = new Map();
let sock;
function startDiscovery() {
  try {
    sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    sock.on('message', (buf, rinfo) => {
      try {
        const m = JSON.parse(buf.toString());
        if (m.app !== 'FILEJET' || m.id === settings.id) return;
        nearby.set(m.id, { id: m.id, name: m.name, platform: m.platform, host: rinfo.address, port: m.port, seen: Date.now() });
        pushNearby();
      } catch {}
    });
    sock.bind(DISCO_PORT, () => { try { sock.setBroadcast(true); } catch {} });
    const beacon = () => {
      const msg = Buffer.from(JSON.stringify({ app: 'FILEJET', id: settings.id, name: settings.deviceName, platform: 'windows', port: server.port }));
      for (const a of localIPs()) {
        const parts = a.ip.split('.'); parts[3] = '255';
        sock.send(msg, DISCO_PORT, parts.join('.'), () => {});
      }
      sock.send(msg, DISCO_PORT, '255.255.255.255', () => {});
      for (const [k, v] of nearby) if (Date.now() - v.seen > 12000) nearby.delete(k);
      pushNearby();
    };
    setInterval(beacon, 3000); setTimeout(beacon, 400);
  } catch (e) { console.error('discovery', e); }
}
function pushNearby() { send('nearby', [...nearby.values()]); }

// ---------------- outbound client (PC → any FILEJET by IP) ----------------
const agent = new http.Agent({ keepAlive: true, maxSockets: 16 });
function req(link, method, p, body, extraHeaders) {
  return new Promise((resolve, reject) => {
    const data = body && !(body.pipe) ? Buffer.from(JSON.stringify(body)) : null;
    const r = http.request({
      host: link.host, port: link.port, path: p, method, agent, timeout: p === '/api/knock' ? 50000 : 20000,
      headers: Object.assign({ 'x-beam-key': link.key || '', 'x-beam-dev': settings.id }, data ? { 'content-type': 'application/json', 'content-length': data.length } : {}, extraHeaders || {})
    }, res => {
      const chunks = []; res.on('data', c => chunks.push(c));
      res.on('end', () => {
        let j = {}; try { j = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch {}
        if (res.statusCode >= 400) reject(new Error(j.error || ('HTTP ' + res.statusCode))); else resolve(j);
      });
    });
    r.on('timeout', () => r.destroy(new Error('Connection Timed Out')));
    r.on('error', reject);
    if (body && body.pipe) body.pipe(r); else r.end(data);
  });
}
function putChunk(link, id, file, start, end, onBytes) {
  return new Promise((resolve, reject) => {
    const len = end - start + 1;
    const r = http.request({
      host: link.host, port: link.port, method: 'PUT', agent,
      path: `/api/upload/chunk?id=${id}&offset=${start}`,
      headers: { 'x-beam-key': link.key, 'x-beam-dev': settings.id, 'content-type': 'application/octet-stream', 'content-length': len }
    }, res => { res.resume(); res.on('end', () => res.statusCode < 400 ? resolve() : reject(new Error('Chunk Failed ' + res.statusCode))); });
    r.on('error', reject);
    const rs = fs.createReadStream(file, { start, end, highWaterMark: 1 << 20 });
    rs.on('data', c => onBytes(c.length));
    rs.on('error', reject);
    rs.pipe(r);
  });
}
const cancelled = new Set();
async function walk(dir, base) {
  const out = [];
  for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(full, base));
    else if (e.isFile()) { const st = await fsp.stat(full); out.push({ path: full, name: e.name, size: st.size, rel: path.relative(base, full).split(path.sep).join('/') }); }
  }
  return out;
}
async function expand(paths) {
  const files = [];
  for (const p of paths) {
    try {
      const st = await fsp.stat(p);
      if (st.isDirectory()) files.push(...await walk(p, path.dirname(p)));
      else files.push({ path: p, name: path.basename(p), size: st.size, rel: '' });
    } catch {}
  }
  return files;
}
async function sendToLink(link, paths) {
  const files = await expand(paths);
  if (!files.length) return;
  await req(link, 'POST', '/api/hello', { name: settings.deviceName, platform: 'windows' });
  const batch = rid(5);
  const queue = files.slice();
  const one = async f => {
    const tid = 'x' + rid(7);
    const view = { id: tid, dir: 'out', name: f.name, size: f.size, done: 0, state: 'active', peer: link.name || link.host, started: Date.now(), path: f.path };
    send('transfer', view);
    try {
      const init = await req(link, 'POST', '/api/upload/init', { name: f.name, size: f.size, rel: f.rel, batch });
      const CH = 8 << 20; const ranges = [];
      for (let s = 0; s < f.size; s += CH) ranges.push([s, Math.min(f.size, s + CH) - 1]);
      let last = 0;
      const onBytes = n => {
        view.done += n; const now = Date.now();
        if (now - last > 120) { last = now; send('transfer', { ...view }); }
      };
      const lanes = Math.min(4, ranges.length);
      await Promise.all(Array.from({ length: lanes }, async () => {
        while (ranges.length) {
          if (cancelled.has(tid)) throw new Error('Cancelled');
          const [s, e] = ranges.shift();
          await putChunk(link, init.id, f.path, s, e, onBytes);
        }
      }));
      await req(link, 'POST', '/api/upload/done', { id: init.id });
      send('transfer', { ...view, done: f.size, state: 'done' });
      addHistory({ id: tid, dir: 'out', name: f.name, size: f.size, peer: view.peer, path: f.path, time: Date.now(), ms: Date.now() - view.started });
    } catch (e) {
      send('transfer', { ...view, state: cancelled.has(tid) ? 'cancelled' : 'failed', error: e.message });
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => { while (queue.length) await one(queue.shift()); }));
}

// ---------------- IPC ----------------
function publicSettings() { const { trust, ...rest } = settings; return rest; }
ipcMain.handle('init', () => ({
  version: VERSION, settings: publicSettings(), port: server.port, ips: localIPs(), devices: server.deviceList(),
  history, links, nearby: [...nearby.values()], platform: process.platform
}));
ipcMain.handle('win', (e, a) => {
  if (a === 'min') win.minimize();
  else if (a === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
  else if (a === 'close') win.close();
  return win.isMaximized();
});
ipcMain.handle('settings:set', (e, patch) => {
  if (patch.pin === 'new') patch.pin = newPin();
  Object.assign(settings, patch);
  if (patch.saveDir) fs.mkdirSync(settings.saveDir, { recursive: true });
  if ('contextMenu' in patch) setContextMenu(!!patch.contextMenu);
  if ('allowControl' in patch && !patch.allowControl) { controlOn = false; input.stop(); }
  if ('startWithWindows' in patch) { try { app.setLoginItemSettings({ openAtLogin: !!patch.startWithWindows, args: ['--hidden'] }); } catch {} }
  saveSettings();
  return publicSettings();
});
ipcMain.handle('pick:files', async () => (await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'] })).filePaths);
ipcMain.handle('pick:folder', async () => (await dialog.showOpenDialog(win, { properties: ['openDirectory', 'multiSelections'] })).filePaths);
ipcMain.handle('pick:savedir', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: settings.saveDir });
  return r.filePaths[0] || null;
});
ipcMain.handle('stat', async (e, paths) => expand(paths));
ipcMain.handle('offer', async (e, { to, paths }) => {
  const files = await expand(paths);
  const out = server.offer(to, files);
  return out.map(o => ({ id: o.id, name: o.name, size: o.size }));
});
ipcMain.handle('text:send', (e, { to, text }) => server.sendText(to, text));
ipcMain.handle('link:send', async (e, { link, paths }) => { sendToLink(link, paths); return true; });
ipcMain.handle('link:test', async (e, link) => {
  const info = await req(link, 'GET', '/api/info');
  if (info.app !== 'FILEJET') throw new Error('Not A FILEJET Device');
  await req(link, 'POST', '/api/hello', { name: settings.deviceName, platform: 'windows' });
  const saved = { id: info.id, name: info.name, host: link.host, port: link.port, key: link.key };
  links = [saved, ...links.filter(l => l.id !== info.id)].slice(0, 30);
  writeJSON(LINKS_FILE, links);
  return saved;
});
ipcMain.handle('link:knock', async (e, n) => {
  const link = { host: n.host, port: n.port, key: '' };
  const r = await req(link, 'POST', '/api/knock', { id: settings.id, name: settings.deviceName, platform: 'windows' });
  return { ...link, key: r.key };
});
ipcMain.handle('link:text', async (e, { link, text }) => req(link, 'POST', '/api/text', { text }));
ipcMain.handle('link:remove', (e, id) => { links = links.filter(l => l.id !== id); writeJSON(LINKS_FILE, links); return links; });
ipcMain.handle('knock:answer', (e, { kid, ok, trust }) => server.answerKnock(kid, ok, trust));
ipcMain.handle('transfer:cancel', (e, id) => { cancelled.add(id); return true; });
ipcMain.handle('open:path', (e, p) => shell.openPath(p));
ipcMain.handle('show:path', (e, p) => shell.showItemInFolder(p));
ipcMain.handle('open:savedir', () => shell.openPath(settings.saveDir));
ipcMain.handle('open:url', (e, u) => shell.openExternal(u));
ipcMain.handle('clip:write', (e, t) => { clipboard.writeText(t); return true; });
ipcMain.handle('clip:read', () => clipboard.readText());
ipcMain.handle('history:clear', () => { history = []; writeJSON(HISTORY_FILE, history); return history; });
ipcMain.handle('ips', () => localIPs());

// ---------------- system info for FILEJET Cloud (no personal files, no paths) ----------------
ipcMain.handle('sysinfo', () => {
  let osName = os.type() + ' ' + os.release();
  if (process.platform === 'win32') { const build = +(os.release().split('.')[2] || 0); const ed = (os.version() || '').replace(/^Windows \d+\s*/, ''); osName = (build >= 22000 ? 'Windows 11' : 'Windows 10') + (ed ? ' ' + ed : '') + ' (' + build + ')'; }
  const cpu = (os.cpus()[0] || {}).model || '';
  const ram = Math.round(os.totalmem() / 1073741824) + ' GB RAM';
  const ip = localIPs().find(x => !x.virtual) || {};
  const net = /wi-?fi|wlan|wireless/i.test(ip.name || '') ? 'wifi' : /ethernet|eth|lan/i.test(ip.name || '') ? 'ethernet' : ip.name ? 'other' : 'offline';
  return { os: osName, model: (cpu.replace(/\s+/g, ' ').trim() + ' · ' + ram).slice(0, 80), net };
});

// ---------------- Offline Mode: join the phone's private hotspot ----------------
function netsh(args, timeout = 15000) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') { reject(new Error('Offline Mode Joining Works On Windows')); return; }
    execFile('netsh', args, { windowsHide: true, timeout, encoding: 'utf8' }, (err, out, errOut) => err ? reject(new Error((out || errOut || err.message).trim().split(/\r?\n/).pop())) : resolve(out || ''));
  });
}
async function wifiIface() {
  const out = await netsh(['wlan', 'show', 'interfaces']);
  const get = k => { const m = out.match(new RegExp('^\\s*' + k + '\\s*:\\s*(.+)$', 'mi')); return m ? m[1].trim() : ''; };
  return { state: get('State'), ssid: get('SSID'), name: get('Name') };
}
ipcMain.handle('wifi:scan', async () => {
  try { await netsh(['wlan', 'show', 'networks']).catch(() => {}); } catch {}
  await new Promise(r => setTimeout(r, 600));
  const out = await netsh(['wlan', 'show', 'networks', 'mode=bssid']);
  const nets = [...new Set([...out.matchAll(/^SSID \d+ : (.*)$/gm)].map(m => m[1].trim()).filter(Boolean))];
  let current = ''; try { const i = await wifiIface(); if (/^connected/i.test(i.state)) current = i.ssid; } catch {}
  return { networks: nets, current };
});
ipcMain.handle('wifi:join', async (e, { ssid, password }) => {
  ssid = String(ssid || '').slice(0, 32); password = String(password || '');
  if (!ssid) throw new Error('Choose The Phone\'s Network');
  if (password.length < 8) throw new Error('The Password Has At Least 8 Characters — Check The Phone');
  const x = v => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const hex = Buffer.from(ssid, 'utf8').toString('hex').toUpperCase();
  const xml = `<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
  <name>${x(ssid)}</name>
  <SSIDConfig><SSID><hex>${hex}</hex><name>${x(ssid)}</name></SSID></SSIDConfig>
  <connectionType>ESS</connectionType><connectionMode>manual</connectionMode>
  <MSM><security><authEncryption><authentication>WPA2PSK</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption>
  <sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>${x(password)}</keyMaterial></sharedKey></security></MSM>
</WLANProfile>`;
  const f = path.join(os.tmpdir(), 'filejet-wlan-' + rid(6) + '.xml');
  await fsp.writeFile(f, xml, 'utf8');
  try { await netsh(['wlan', 'add', 'profile', 'filename=' + f, 'user=current']); }
  finally { fsp.unlink(f).catch(() => {}); }
  await netsh(['wlan', 'connect', 'name=' + ssid, 'ssid=' + ssid]);
  for (let i = 0; i < 25; i++) {
    await new Promise(r => setTimeout(r, 1000));
    try { const s = await wifiIface(); if (/^connected/i.test(s.state) && s.ssid === ssid) { await new Promise(r => setTimeout(r, 1500)); return { ok: true, ips: localIPs() }; } } catch {}
  }
  throw new Error('Could Not Join ' + ssid + ' — Check The Password And That The Phone Hotspot Is On');
});

// ---------------- Screen Share + Remote Control ----------------
ipcMain.handle('signal:send', (e, { to, msg }) => { server.signalTo(to, msg); return true; });
const inputLog = process.env.FILEJET_INPUT_LOG; // test hook: on non-Windows, control commands are written here
const input = new InputEngine({ log: (k, line) => { if (inputLog) fs.appendFileSync(inputLog, line + '\n'); } });
let controlOn = false;
function primaryPhysical() {
  const d = screen.getPrimaryDisplay(); const f = d.scaleFactor || 1;
  return { x: Math.round(d.bounds.x * f), y: Math.round(d.bounds.y * f), w: Math.round(d.bounds.width * f), h: Math.round(d.bounds.height * f) };
}
ipcMain.handle('control:set', (e, on) => { controlOn = !!on && settings.allowControl; if (controlOn) input.start(); else input.stop(); return controlOn; });
ipcMain.handle('input', (e, m) => {
  if (!controlOn || !m) return false;
  const P = primaryPhysical();
  const clamp = v => Math.min(1, Math.max(0, Number(v) || 0));
  const at = () => `M ${P.x + Math.round(clamp(m.x) * (P.w - 1))} ${P.y + Math.round(clamp(m.y) * (P.h - 1))}`;
  switch (m.t) {
    case 'move': input.write(at()); break;
    case 'down': input.write(at()); input.write('D ' + (m.b || 'l')); break;
    case 'up': input.write(at()); input.write('U ' + (m.b || 'l')); break;
    case 'click': input.write(at()); input.write('D ' + (m.b || 'l')); input.write('U ' + (m.b || 'l')); break;
    case 'dbl': input.write(at()); for (let i = 0; i < 2; i++) { input.write('D l'); input.write('U l'); } break;
    case 'wheel': input.write('W ' + Math.max(-1200, Math.min(1200, Math.round(-(Number(m.dy) || 0))))); if (m.dx) input.write('H ' + Math.round(Number(m.dx) || 0)); break;
    case 'text': if (m.s) input.write('T ' + Buffer.from(String(m.s).slice(0, 2000), 'utf8').toString('base64')); break;
    case 'key': { const c = comboFor([].concat(m.k || [])); if (c) input.write('K ' + c); break; }
  }
  return true;
});

// ---------------- Explorer right-click: "Send With FILEJET" ----------------
function setContextMenu(on) {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const exe = process.execPath;
  const keys = ['HKCU\\Software\\Classes\\*\\shell\\FILEJET', 'HKCU\\Software\\Classes\\Directory\\shell\\FILEJET'];
  const run = args => new Promise(r => execFile('reg', args, { windowsHide: true }, () => r()));
  (async () => {
    for (const k of keys) {
      if (on) {
        await run(['add', k, '/ve', '/d', 'Send With FILEJET', '/f']);
        await run(['add', k, '/v', 'Icon', '/d', `"${exe}",0`, '/f']);
        await run(['add', k + '\\command', '/ve', '/d', `"${exe}" --send "%1"`, '/f']);
      } else await run(['delete', k, '/f']);
    }
  })();
}
let pendingSend = [], sendTimer = null;
function queueSendArgs(argv) {
  const i = argv.indexOf('--send');
  if (i < 0 || !argv[i + 1]) return;
  pendingSend.push(argv[i + 1]);
  clearTimeout(sendTimer);
  sendTimer = setTimeout(() => { if (win) { win.show(); win.focus(); } if (uiReady && pendingSend.length) send('send-request', pendingSend.splice(0)); }, 600);
}
let uiReady = false; // the window pulls anything queued before it was ready
ipcMain.handle('pending-send', () => { uiReady = true; return pendingSend.splice(0); });

// Global (internet) receive → write straight to disk
const gfiles = new Map();
ipcMain.handle('gfile:open', async (e, { name, size, peer, rel }) => {
  const dir = path.join(settings.saveDir, rel ? path.dirname(rel) : '');
  await fsp.mkdir(dir, { recursive: true });
  const final = await uniquePath(path.join(dir, safeName(name)));
  const fd = await fsp.open(final + '.beampart', 'w');
  const id = rid(8);
  gfiles.set(id, { fd, final, name, size, peer, started: Date.now() });
  return id;
});
ipcMain.handle('gfile:write', async (e, { id, data, offset }) => {
  const g = gfiles.get(id); if (!g) throw new Error('Closed');
  const b = Buffer.from(data);
  await g.fd.write(b, 0, b.length, offset);
  return true;
});
ipcMain.handle('gfile:close', async (e, { id, ok }) => {
  const g = gfiles.get(id); if (!g) return null;
  gfiles.delete(id);
  await g.fd.close();
  if (!ok) { try { await fsp.unlink(g.final + '.beampart'); } catch {} return null; }
  await fsp.rename(g.final + '.beampart', g.final);
  addHistory({ id, dir: 'in', name: g.name, size: g.size, peer: g.peer + ' (Global)', path: g.final, time: Date.now(), ms: Date.now() - g.started });
  if (!win.isFocused()) notify('File Received', `${g.name} via Global Send`);
  return g.final;
});
ipcMain.handle('gfile:read', async (e, { path: p, offset, length }) => {
  const fd = await fsp.open(p, 'r');
  try { const b = Buffer.alloc(length); const { bytesRead } = await fd.read(b, 0, length, offset); return b.subarray(0, bytesRead); }
  finally { await fd.close(); }
});

// ---------------- boot ----------------
app.on('second-instance', (e, argv) => { if (win) { win.show(); win.focus(); } queueSendArgs(argv); });
app.on('before-quit', () => { app.isQuitting = true; });
app.whenReady().then(async () => {
  await startServer().catch(e => dialog.showErrorBox('FILEJET', 'Could Not Start The Transfer Engine: ' + e.message));
  // Screen Share: capture the primary screen without a picker (the owner approves every request in FILEJET first)
  try {
    session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
      desktopCapturer.getSources({ types: ['screen'] }).then(src => {
        const prim = screen.getPrimaryDisplay().id;
        cb({ video: src.find(s => String(s.display_id) === String(prim)) || src[0] });
      }).catch(() => cb({}));
    });
  } catch (e) { console.error('display media', e); }
  setContextMenu(settings.contextMenu !== false);
  queueSendArgs(process.argv);
  createWindow();
  createTray();
  startDiscovery();
  if (process.argv.includes('--hidden')) win.once('ready-to-show', () => win.hide());
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ---------------- automatic updates (GitHub releases) ----------------
let autoUpdater = null;
if (!process.windowsStore) { try { ({ autoUpdater } = require('electron-updater')); } catch (e) { console.warn('updater unavailable', e.message); } }
const isInstalledCopy = () => { try { return fs.existsSync(path.join(path.dirname(app.getPath('exe')), 'Uninstall FILEJET.exe')); } catch { return false; } };
if (autoUpdater) {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', i => send('update', { state: 'available', version: i.version }));
  autoUpdater.on('update-not-available', () => send('update', { state: 'none', current: app.getVersion() }));
  autoUpdater.on('download-progress', p => send('update', { state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', i => send('update', { state: 'ready', version: i.version }));
  autoUpdater.on('error', e => send('update', { state: 'error', message: String(e && e.message || e).slice(0, 160) }));
}
async function latestRelease() {
  const r = await fetch('https://api.github.com/repos/maxroorr/filejet/releases/latest', { headers: { 'User-Agent': 'FILEJET' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json(); return String(j.tag_name || '').replace(/^v/, '');
}
ipcMain.handle('update:check', async (e, o = {}) => {
  const current = app.getVersion();
  if (!app.isPackaged) return { state: 'dev', current };
  if (process.windowsStore) return { state: 'store', current };
  if (!autoUpdater || !isInstalledCopy()) {
    try { const v = await latestRelease(); return { state: 'portable', current, version: v }; } catch (err) { return { state: 'error', current, message: err.message }; }
  }
  try { autoUpdater.autoDownload = !!o.download; await autoUpdater.checkForUpdates(); return { state: 'checking', current }; }
  catch (err) { return { state: 'error', current, message: err.message }; }
});
ipcMain.handle('update:download', async () => { if (autoUpdater) await autoUpdater.downloadUpdate(); return true; });
ipcMain.handle('update:install', () => { if (!autoUpdater || process.windowsStore) return false; app.isQuitting = true; setImmediate(() => autoUpdater.quitAndInstall(true, true)); return true; });

