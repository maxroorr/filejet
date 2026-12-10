// FILEJET Cloud — database schema (created on first request, kept in step by version)
export const SCHEMA_VERSION = 1;

const TABLES = [
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT, salt TEXT, hash TEXT, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, admin INTEGER, created INTEGER, last INTEGER, ip TEXT, ua TEXT)`,
  `CREATE TABLE IF NOT EXISTS logins (ip TEXT, t INTEGER, ok INTEGER)`,
  `CREATE INDEX IF NOT EXISTS logins_ip ON logins(ip, t)`,
  `CREATE TABLE IF NOT EXISTS devices (
     id TEXT PRIMARY KEY, name TEXT, platform TEXT, os TEXT, model TEXT, version TEXT, lang TEXT,
     country TEXT, city TEXT, region TEXT, tz TEXT, net TEXT, first_seen INTEGER, last_seen INTEGER, sessions INTEGER DEFAULT 0,
     transfers INTEGER DEFAULT 0, bytes INTEGER DEFAULT 0, files INTEGER DEFAULT 0, fails INTEGER DEFAULT 0,
     blocked INTEGER DEFAULT 0, block_reason TEXT, label TEXT, note TEXT, starred INTEGER DEFAULT 0, telemetry INTEGER DEFAULT 1)`,
  `CREATE INDEX IF NOT EXISTS devices_seen ON devices(last_seen)`,
  `CREATE INDEX IF NOT EXISTS devices_first ON devices(first_seen)`,
  `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, t INTEGER, type TEXT, name TEXT, data TEXT, version TEXT, platform TEXT, country TEXT)`,
  `CREATE INDEX IF NOT EXISTS events_t ON events(t)`,
  `CREATE INDEX IF NOT EXISTS events_dev ON events(device, t)`,
  `CREATE INDEX IF NOT EXISTS events_type ON events(type, t)`,
  `CREATE TABLE IF NOT EXISTS transfers (id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, t INTEGER, method TEXT, dir TEXT, size INTEGER, files INTEGER,
     ms INTEGER, ok INTEGER, error TEXT, kind TEXT, peer_platform TEXT, version TEXT, platform TEXT, country TEXT)`,
  `CREATE INDEX IF NOT EXISTS transfers_t ON transfers(t)`,
  `CREATE INDEX IF NOT EXISTS transfers_dev ON transfers(device, t)`,
  `CREATE TABLE IF NOT EXISTS errors (id INTEGER PRIMARY KEY AUTOINCREMENT, sig TEXT, device TEXT, t INTEGER, message TEXT, stack TEXT, where_ TEXT, version TEXT, platform TEXT)`,
  `CREATE INDEX IF NOT EXISTS errors_sig ON errors(sig, t)`,
  `CREATE INDEX IF NOT EXISTS errors_t ON errors(t)`,
  `CREATE TABLE IF NOT EXISTS error_groups (sig TEXT PRIMARY KEY, message TEXT, first INTEGER, last INTEGER, count INTEGER, status TEXT DEFAULT 'open', note TEXT)`,
  `CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, t INTEGER, kind TEXT, rating INTEGER, text TEXT, email TEXT,
     version TEXT, platform TEXT, status TEXT DEFAULT 'new', reply TEXT, reply_t INTEGER, seen INTEGER DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS feedback_t ON feedback(t)`,
  `CREATE TABLE IF NOT EXISTS announcements (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, text TEXT, link TEXT, link_label TEXT, level TEXT,
     platform TEXT, min_v TEXT, max_v TEXT, starts INTEGER, ends INTEGER, active INTEGER DEFAULT 1, created INTEGER, views INTEGER DEFAULT 0, clicks INTEGER DEFAULT 0, dismissible INTEGER DEFAULT 1, countries TEXT)`,
  `CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT, t INTEGER, title TEXT, text TEXT, delivered INTEGER, read INTEGER)`,
  `CREATE INDEX IF NOT EXISTS messages_dev ON messages(device, delivered)`,
  `CREATE TABLE IF NOT EXISTS relay_sessions (sid TEXT PRIMARY KEY, code TEXT, started INTEGER, ended INTEGER, bytes INTEGER DEFAULT 0, msgs INTEGER DEFAULT 0,
     host_country TEXT, guest_country TEXT, guest_name TEXT, reason TEXT)`,
  `CREATE INDEX IF NOT EXISTS relay_started ON relay_sessions(started)`,
  `CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, ip TEXT, action TEXT, detail TEXT)`,
  `CREATE TABLE IF NOT EXISTS active (day TEXT, device TEXT, platform TEXT, PRIMARY KEY(day, device))`,
  `CREATE INDEX IF NOT EXISTS active_day ON active(day)`
];

export const DEFAULT_CONFIG = {
  latestVersion: '1.5.0',
  minVersion: '0.0.0',
  forceUpdateMessage: 'This version of FILEJET is no longer supported. Please update to keep sending files.',
  maintenance: false,
  maintenanceMessage: 'FILEJET Global Send is under maintenance. Local Wi-Fi and Offline transfers still work.',
  flags: { globalSend: true, relay: true, screenShare: true, remoteControl: true, phoneToPhone: true, offlineMode: true, chat: true, feedback: true },
  relayMaxMB: 4096,
  relayFallbackSeconds: 8,
  heartbeatMinutes: 360,
  telemetry: true,
  retentionDays: 120,
  supportEmail: 'support@nexorallc.co',
  downloadUrl: 'https://filejet.nexorallc.co/download.html'
};

let ready = false;
export async function ensure(db) {
  if (ready) return;
  const v = await db.prepare(`SELECT v FROM meta WHERE k='schema'`).first('v').catch(() => null);
  if (+v !== SCHEMA_VERSION) {
    await db.batch(TABLES.map(s => db.prepare(s)));
    await db.prepare(`INSERT OR REPLACE INTO meta(k,v) VALUES('schema',?)`).bind(String(SCHEMA_VERSION)).run();
  }
  ready = true;
}

export async function getConfig(db) {
  const row = await db.prepare(`SELECT v FROM meta WHERE k='config'`).first('v');
  let c = {}; try { c = JSON.parse(row || '{}'); } catch {}
  return { ...DEFAULT_CONFIG, ...c, flags: { ...DEFAULT_CONFIG.flags, ...(c.flags || {}) } };
}
export async function setConfig(db, c) {
  await db.prepare(`INSERT OR REPLACE INTO meta(k,v) VALUES('config',?)`).bind(JSON.stringify(c)).run();
}
