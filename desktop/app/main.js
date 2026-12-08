// FILEJET — Desktop main process
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Notification, Tray, Menu, nativeImage, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const http = require('http');
const dgram = require('dgram');
const { BeamServer, localIPs, rid, safeName, uniquePath } = require('./server');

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
app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
app.on('before-quit', () => { app.isQuitting = true; });
app.whenReady().then(async () => {
  await startServer().catch(e => dialog.showErrorBox('FILEJET', 'Could Not Start The Transfer Engine: ' + e.message));
  createWindow();
  createTray();
  startDiscovery();
  if (process.argv.includes('--hidden')) win.once('ready-to-show', () => win.hide());
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
