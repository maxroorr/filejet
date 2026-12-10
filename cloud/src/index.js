// FILEJET Cloud — relay, usage reports and the admin dashboard (filejet-admin.nexorallc.co)
import { ensure, getConfig, setConfig, DEFAULT_CONFIG } from './db.js';
export { Relay } from './relay.js';

const DAY = 86400e3;
const now = () => Date.now();
const dayOf = t => new Date(t).toISOString().slice(0, 10);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
const pub = (d, s = 200) => json(d, s, CORS);
const bad = (m, s = 400, h) => json({ error: m }, s, h);
const str = (v, n = 200) => (v == null ? '' : String(v)).slice(0, n);
const int = (v, d = 0) => { const n = Math.round(+v); return Number.isFinite(n) ? n : d; };
const ipOf = req => req.headers.get('CF-Connecting-IP') || '0.0.0.0';
const geo = req => { const c = req.cf || {}; return { country: str(c.country, 4), city: str(c.city, 60), region: str(c.region, 60), tz: str(c.timezone, 60) }; };
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
function verCmp(a, b) { const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; }

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p.startsWith('/v1/relay/')) return relay(req, env, url);
      if (p.startsWith('/v1/')) {
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
        await ensure(env.DB);
        return await api(req, env, ctx, url);
      }
      if (p.startsWith('/api/admin/')) { await ensure(env.DB); return await admin(req, env, ctx, url); }
      if (p === '/health') return json({ ok: true, service: 'FILEJET Cloud', time: now() });
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.log('error', p, e.stack || e.message);
      return p.startsWith('/v1/') ? pub({ error: 'Server error' }, 500) : bad('Server Error: ' + e.message, 500);
    }
  },
  async scheduled(ev, env, ctx) {
    await ensure(env.DB);
    const cfg = await getConfig(env.DB);
    const cut = now() - Math.max(7, cfg.retentionDays) * DAY;
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM events WHERE t < ?`).bind(cut),
      env.DB.prepare(`DELETE FROM errors WHERE t < ?`).bind(cut),
      env.DB.prepare(`DELETE FROM transfers WHERE t < ?`).bind(cut),
      env.DB.prepare(`DELETE FROM active WHERE day < ?`).bind(dayOf(cut)),
      env.DB.prepare(`DELETE FROM logins WHERE t < ?`).bind(now() - 7 * DAY),
      env.DB.prepare(`DELETE FROM sessions WHERE last < ?`).bind(now() - 30 * DAY),
      env.DB.prepare(`UPDATE relay_sessions SET ended = started, reason = 'stale' WHERE ended IS NULL AND started < ?`).bind(now() - DAY)
    ]);
  }
};

// ---------------------------------------------------------------- relay
async function relay(req, env, url) {
  const [, , , role, code] = url.pathname.split('/'); // /v1/relay/{host|join|session}/{CODE}
  const C = String(code || '').toUpperCase();
  if (!CODE_RE.test(C)) return pub({ error: 'Bad code' }, 400);
  await ensure(env.DB);
  const cfg = await getConfig(env.DB);
  if (!cfg.flags.relay || cfg.maintenance) return pub({ error: 'Relay disabled' }, 503);
  const dev = url.searchParams.get('d');
  if (dev && ID_RE.test(dev)) { const b = await env.DB.prepare(`SELECT blocked FROM devices WHERE id=?`).bind(dev).first('blocked'); if (b) return pub({ error: 'Blocked' }, 403); }
  const r = { host: 'host', join: 'guest', session: 'session' }[role];
  if (!r) return pub({ error: 'Bad role' }, 400);
  const u = new URL('https://relay/ws');
  u.searchParams.set('role', r); u.searchParams.set('code', C);
  u.searchParams.set('cc', (req.cf && req.cf.country) || '');
  for (const k of ['sid', 'name']) if (url.searchParams.get(k)) u.searchParams.set(k, url.searchParams.get(k));
  const stub = env.RELAY.get(env.RELAY.idFromName(C));
  return stub.fetch(new Request(u, req));
}

// ---------------------------------------------------------------- app API
async function api(req, env, ctx, url) {
  const p = url.pathname;
  const db = env.DB;
  if (p === '/v1/config' && req.method === 'GET') { const c = await getConfig(db); return pub(publicCfg(c)); }
  if (req.method !== 'POST') return pub({ error: 'Not found' }, 404);
  let b; try { b = await req.json(); } catch { return pub({ error: 'Bad JSON' }, 400); }
  const id = str(b.id, 64);
  if (!ID_RE.test(id)) return pub({ error: 'Bad device id' }, 400);
  const g = geo(req);
  const t = now();

  if (p === '/v1/hello') {
    const cfg = await getConfig(db);
    const tel = b.telemetry === false ? 0 : 1;
    const plat = str(b.platform, 20).toLowerCase();
    const fields = tel
      ? [str(b.name, 80), plat, str(b.os, 80), str(b.model, 80), str(b.version, 20), str(b.lang, 20), g.country, g.city, g.region, g.tz, str(b.net, 20)]
      : ['', plat, '', '', str(b.version, 20), '', '', '', '', '', ''];
    await db.batch([
      db.prepare(`INSERT INTO devices(id,name,platform,os,model,version,lang,country,city,region,tz,net,first_seen,last_seen,sessions,telemetry)
                  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)
                  ON CONFLICT(id) DO UPDATE SET name=excluded.name, platform=excluded.platform, os=excluded.os, model=excluded.model, version=excluded.version,
                  lang=excluded.lang, country=excluded.country, city=excluded.city, region=excluded.region, tz=excluded.tz, net=excluded.net,
                  last_seen=excluded.last_seen, sessions=sessions+?, telemetry=excluded.telemetry`)
        .bind(id, ...fields, t, t, tel, b.start ? 1 : 0),
      db.prepare(`INSERT OR IGNORE INTO active(day,device,platform) VALUES(?,?,?)`).bind(dayOf(t), id, plat)
    ]);
    const dev = await db.prepare(`SELECT blocked, block_reason FROM devices WHERE id=?`).bind(id).first();
    const anns = (await db.prepare(`SELECT id,title,text,link,link_label,level,platform,min_v,max_v,countries,dismissible FROM announcements
        WHERE active=1 AND (starts IS NULL OR starts<=?) AND (ends IS NULL OR ends=0 OR ends>=?) ORDER BY id DESC LIMIT 10`).bind(t, t).all()).results
      .filter(a => (!a.platform || a.platform === 'all' || a.platform === plat)
        && (!a.min_v || verCmp(b.version, a.min_v) >= 0) && (!a.max_v || verCmp(b.version, a.max_v) <= 0)
        && (!a.countries || a.countries.split(',').map(s => s.trim().toUpperCase()).includes(g.country)))
      .map(({ platform, min_v, max_v, countries, ...a }) => a);
    const msgs = (await db.prepare(`SELECT id,t,title,text FROM messages WHERE device=? AND delivered IS NULL ORDER BY id LIMIT 20`).bind(id).all()).results;
    const replies = (await db.prepare(`SELECT id,t,text,reply,reply_t FROM feedback WHERE device=? AND reply IS NOT NULL AND seen=0 ORDER BY id LIMIT 20`).bind(id).all()).results;
    const upd = [];
    if (msgs.length) upd.push(db.prepare(`UPDATE messages SET delivered=? WHERE id IN (${msgs.map(() => '?').join(',')})`).bind(t, ...msgs.map(m => m.id)));
    if (replies.length) upd.push(db.prepare(`UPDATE feedback SET seen=1 WHERE id IN (${replies.map(() => '?').join(',')})`).bind(...replies.map(m => m.id)));
    if (upd.length) ctx.waitUntil(db.batch(upd));
    return pub({
      ok: true, time: t, config: publicCfg(cfg),
      blocked: !!(dev && dev.blocked), blockReason: (dev && dev.blocked && dev.block_reason) || '',
      outdated: verCmp(b.version, cfg.minVersion) < 0, announcements: anns, messages: msgs, replies
    });
  }

  if (p === '/v1/events') {
    const dev = await db.prepare(`SELECT telemetry, platform, version, country FROM devices WHERE id=?`).bind(id).first();
    if (!dev) return pub({ ok: false, error: 'Say hello first' }, 409);
    const evs = Array.isArray(b.events) ? b.events.slice(0, 200) : [];
    const stmts = [db.prepare(`UPDATE devices SET last_seen=? WHERE id=?`).bind(t, id), db.prepare(`INSERT OR IGNORE INTO active(day,device,platform) VALUES(?,?,?)`).bind(dayOf(t), id, dev.platform)];
    let tr = 0, bytes = 0, files = 0, fails = 0;
    for (const e of evs) {
      const et = Math.min(t, int(e.t, t)) || t;
      const d = e.data && typeof e.data === 'object' ? e.data : {};
      const type = str(e.type, 30);
      if (type === 'transfer') {
        const ok = d.ok ? 1 : 0, size = Math.max(0, int(d.size)), nf = Math.max(1, int(d.files, 1));
        stmts.push(db.prepare(`INSERT INTO transfers(device,t,method,dir,size,files,ms,ok,error,kind,peer_platform,version,platform,country) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(id, et, str(d.method, 20), str(d.dir, 4), size, nf, Math.max(0, int(d.ms)), ok, ok ? null : str(d.error, 160), str(d.kind, 16), str(d.peer, 20), dev.version, dev.platform, dev.country));
        tr++; files += nf; if (ok) bytes += size; else fails++;
      } else if (type === 'error') {
        const msg = str(d.message, 400), stack = str(d.stack, 3000), where = str(d.where, 60);
        const sig = await sha((msg.replace(/[0-9a-f]{6,}|\d+/gi, '#')) + '|' + where);
        stmts.push(db.prepare(`INSERT INTO errors(sig,device,t,message,stack,where_,version,platform) VALUES(?,?,?,?,?,?,?,?)`).bind(sig, id, et, msg, stack, where, dev.version, dev.platform));
        stmts.push(db.prepare(`INSERT INTO error_groups(sig,message,first,last,count) VALUES(?,?,?,?,1) ON CONFLICT(sig) DO UPDATE SET last=excluded.last, count=count+1, status=CASE WHEN status='resolved' THEN 'regressed' ELSE status END`).bind(sig, msg, et, et));
      } else if (type === 'ann') {
        const aid = int(d.id); if (aid) stmts.push(db.prepare(`UPDATE announcements SET ${d.click ? 'clicks=clicks+1' : 'views=views+1'} WHERE id=?`).bind(aid));
      } else if (type === 'msgread') {
        const mid = int(d.id); if (mid) stmts.push(db.prepare(`UPDATE messages SET read=? WHERE id=? AND device=?`).bind(t, mid, id));
      } else if (dev.telemetry) {
        stmts.push(db.prepare(`INSERT INTO events(device,t,type,name,data,version,platform,country) VALUES(?,?,?,?,?,?,?,?)`)
          .bind(id, et, type, str(e.name, 60), JSON.stringify(d).slice(0, 1500), dev.version, dev.platform, dev.country));
      }
    }
    if (tr) stmts.push(db.prepare(`UPDATE devices SET transfers=transfers+?, bytes=bytes+?, files=files+?, fails=fails+? WHERE id=?`).bind(tr, bytes, files, fails, id));
    await db.batch(stmts);
    return pub({ ok: true, stored: evs.length });
  }

  if (p === '/v1/feedback') {
    const text = str(b.text, 4000).trim();
    if (text.length < 2) return pub({ error: 'Empty' }, 400);
    const recent = await db.prepare(`SELECT COUNT(*) n FROM feedback WHERE device=? AND t>?`).bind(id, t - 3600e3).first('n');
    if (recent >= 10) return pub({ error: 'Too many messages — try again later' }, 429);
    const dev = await db.prepare(`SELECT version, platform FROM devices WHERE id=?`).bind(id).first() || {};
    const r = await db.prepare(`INSERT INTO feedback(device,t,kind,rating,text,email,version,platform) VALUES(?,?,?,?,?,?,?,?)`)
      .bind(id, t, str(b.kind, 20) || 'feedback', Math.min(5, Math.max(0, int(b.rating))), text, str(b.email, 120), dev.version || str(b.version, 20), dev.platform || str(b.platform, 20)).run();
    return pub({ ok: true, id: r.meta.last_row_id });
  }

  if (p === '/v1/forget') {
    await db.batch(['events', 'transfers', 'errors', 'feedback', 'messages', 'active'].map(tb => db.prepare(`DELETE FROM ${tb} WHERE device=?`).bind(id))
      .concat([db.prepare(`DELETE FROM devices WHERE id=?`).bind(id)]));
    return pub({ ok: true });
  }
  return pub({ error: 'Not found' }, 404);
}
function publicCfg(c) {
  return { latestVersion: c.latestVersion, minVersion: c.minVersion, forceUpdateMessage: c.forceUpdateMessage, maintenance: c.maintenance,
    maintenanceMessage: c.maintenanceMessage, flags: c.flags, relayMaxMB: c.relayMaxMB, relayFallbackSeconds: c.relayFallbackSeconds,
    heartbeatMinutes: c.heartbeatMinutes, telemetry: c.telemetry, supportEmail: c.supportEmail, downloadUrl: c.downloadUrl };
}
async function sha(s) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(h)].slice(0, 10).map(x => x.toString(16).padStart(2, '0')).join(''); }

// ---------------------------------------------------------------- admin auth
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randTok = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function pbkdf2(pass, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256));
}
function timingEq(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const cookieOf = req => { const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)fj_admin=([^;]+)/); return m ? m[1] : null; };
const setCookie = (tok, maxAge) => `fj_admin=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
async function sessionOf(req, db) {
  const tok = cookieOf(req); if (!tok) return null;
  const th = await sha(tok + '|fj');
  const s = await db.prepare(`SELECT * FROM sessions WHERE token=?`).bind(th).first();
  if (!s || s.last < now() - 30 * DAY) return null;
  if (s.last < now() - 300e3) await db.prepare(`UPDATE sessions SET last=? WHERE token=?`).bind(now(), th).run();
  return { ...s, th };
}
const audit = (db, req, action, detail) => db.prepare(`INSERT INTO audit(t,ip,action,detail) VALUES(?,?,?,?)`).bind(now(), ipOf(req), action, str(typeof detail === 'string' ? detail : JSON.stringify(detail || ''), 500)).run();

async function admin(req, env, ctx, url) {
  const db = env.DB;
  const p = url.pathname.replace('/api/admin/', '');
  const ip = ipOf(req);
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  if (req.method === 'POST' && req.headers.get('X-FJ') !== '1') return bad('Forbidden', 403);

  if (p === 'state') {
    const n = await db.prepare(`SELECT COUNT(*) n FROM admins`).first('n');
    const s = n ? await sessionOf(req, db) : null;
    const a = s ? await db.prepare(`SELECT email FROM admins WHERE id=?`).bind(s.admin).first() : null;
    return json({ setup: !n, setupReady: !!env.SETUP_KEY, authed: !!s, email: a && a.email });
  }
  if (p === 'setup' && req.method === 'POST') {
    const n = await db.prepare(`SELECT COUNT(*) n FROM admins`).first('n');
    if (n) return bad('Admin Already Created', 409);
    const b = await body();
    if (!env.SETUP_KEY || !timingEq(String(b.key || ''), env.SETUP_KEY)) return bad('Invalid Setup Link', 403);
    if (!/^\S+@\S+\.\S+$/.test(b.email || '')) return bad('Enter A Valid Email');
    if (String(b.password || '').length < 10) return bad('Password Must Be At Least 10 Characters');
    const salt = randTok(16);
    await db.prepare(`INSERT INTO admins(email,salt,hash,created) VALUES(?,?,?,?)`).bind(str(b.email, 120).toLowerCase(), salt, await pbkdf2(b.password, salt), now()).run();
    await audit(db, req, 'Admin Created', b.email);
    return newSession(req, db, 1);
  }
  if (p === 'login' && req.method === 'POST') {
    const fails = await db.prepare(`SELECT COUNT(*) n FROM logins WHERE ip=? AND ok=0 AND t>?`).bind(ip, now() - 15 * 60e3).first('n');
    if (fails >= 8) return bad('Too Many Attempts — Try Again In 15 Minutes', 429);
    const b = await body();
    const a = await db.prepare(`SELECT * FROM admins WHERE email=?`).bind(str(b.email, 120).toLowerCase()).first();
    const ok = a && timingEq(await pbkdf2(String(b.password || ''), a.salt), a.hash);
    await db.prepare(`INSERT INTO logins(ip,t,ok) VALUES(?,?,?)`).bind(ip, now(), ok ? 1 : 0).run();
    if (!ok) { await audit(db, req, 'Failed Sign In', str(b.email, 120)); return bad('Wrong Email Or Password', 401); }
    await audit(db, req, 'Signed In', a.email);
    return newSession(req, db, a.id);
  }

  const s = await sessionOf(req, db);
  if (!s) return bad('Please Sign In', 401);
  const q = k => url.searchParams.get(k);
  const M = req.method;

  if (p === 'logout' && M === 'POST') { await db.prepare(`DELETE FROM sessions WHERE token=?`).bind(s.th).run(); return json({ ok: true }, 200, { 'Set-Cookie': setCookie('', 0) }); }
  if (p === 'sessions') return json((await db.prepare(`SELECT substr(token,1,8) id, created, last, ip, ua, token=? AS current FROM sessions ORDER BY last DESC`).bind(s.th).all()).results);
  if (p === 'sessions/revoke-others' && M === 'POST') { await db.prepare(`DELETE FROM sessions WHERE token<>?`).bind(s.th).run(); await audit(db, req, 'Signed Out Other Sessions'); return json({ ok: true }); }
  if (p === 'password' && M === 'POST') {
    const b = await body();
    const a = await db.prepare(`SELECT * FROM admins WHERE id=?`).bind(s.admin).first();
    if (!timingEq(await pbkdf2(String(b.current || ''), a.salt), a.hash)) return bad('Current Password Is Wrong', 403);
    if (String(b.password || '').length < 10) return bad('Password Must Be At Least 10 Characters');
    const salt = randTok(16);
    await db.batch([db.prepare(`UPDATE admins SET salt=?, hash=? WHERE id=?`).bind(salt, await pbkdf2(b.password, salt), a.id), db.prepare(`DELETE FROM sessions WHERE token<>?`).bind(s.th)]);
    await audit(db, req, 'Password Changed');
    return json({ ok: true });
  }

  if (p === 'overview') return json(await overview(db, Math.min(365, Math.max(1, int(q('days'), 30)))));
  if (p === 'live') return json(await live(db, env));
  if (p === 'geo') {
    const since = dayOf(now() - 30 * DAY);
    return json({
      countries: (await db.prepare(`SELECT country, COUNT(*) devices, SUM(bytes) bytes, SUM(transfers) transfers, SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END) active FROM devices GROUP BY country ORDER BY devices DESC`).bind(now() - 30 * DAY).all()).results,
      cities: (await db.prepare(`SELECT country, city, COUNT(*) devices FROM devices WHERE city<>'' GROUP BY country, city ORDER BY devices DESC LIMIT 60`).all()).results,
      langs: (await db.prepare(`SELECT lang, COUNT(*) n FROM devices GROUP BY lang ORDER BY n DESC LIMIT 30`).all()).results,
      tz: (await db.prepare(`SELECT tz, COUNT(*) n FROM devices WHERE tz<>'' GROUP BY tz ORDER BY n DESC LIMIT 30`).all()).results,
      since
    });
  }
  if (p === 'versions') {
    const cut = now() - 30 * DAY;
    return json({
      versions: (await db.prepare(`SELECT version, platform, COUNT(*) devices, SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END) active FROM devices GROUP BY version, platform ORDER BY version DESC`).bind(cut).all()).results,
      os: (await db.prepare(`SELECT os, platform, COUNT(*) n FROM devices GROUP BY os, platform ORDER BY n DESC LIMIT 40`).all()).results,
      models: (await db.prepare(`SELECT model, COUNT(*) n FROM devices WHERE model<>'' GROUP BY model ORDER BY n DESC LIMIT 40`).all()).results,
      config: await getConfig(db)
    });
  }

  // devices
  if (p === 'devices' && M === 'GET') {
    const where = [], args = [];
    const qq = q('q'); if (qq) { where.push(`(id LIKE ? OR name LIKE ? OR label LIKE ? OR note LIKE ? OR model LIKE ? OR city LIKE ? OR country = ?)`); const l = `%${qq}%`; args.push(l, l, l, l, l, l, qq.toUpperCase()); }
    if (q('platform')) { where.push('platform=?'); args.push(q('platform')); }
    if (q('version')) { where.push('version=?'); args.push(q('version')); }
    if (q('country')) { where.push('country=?'); args.push(q('country').toUpperCase()); }
    const st = q('status');
    if (st === 'online') { where.push('last_seen>?'); args.push(now() - 10 * 60e3); }
    if (st === 'active') { where.push('last_seen>?'); args.push(now() - DAY); }
    if (st === 'inactive') { where.push('last_seen<?'); args.push(now() - 30 * DAY); }
    if (st === 'new') { where.push('first_seen>?'); args.push(now() - 7 * DAY); }
    if (st === 'blocked') where.push('blocked=1');
    if (st === 'starred') where.push('starred=1');
    if (st === 'optout') where.push('telemetry=0');
    const sorts = { last: 'last_seen DESC', first: 'first_seen DESC', bytes: 'bytes DESC', transfers: 'transfers DESC', fails: 'fails DESC', name: 'name COLLATE NOCASE' };
    const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const page = Math.max(0, int(q('page')));
    const total = await db.prepare(`SELECT COUNT(*) n FROM devices ${W}`).bind(...args).first('n');
    const rows = (await db.prepare(`SELECT * FROM devices ${W} ORDER BY ${sorts[q('sort')] || sorts.last} LIMIT 50 OFFSET ?`).bind(...args, page * 50).all()).results;
    return json({ total, page, rows });
  }
  let m;
  if ((m = p.match(/^devices\/([A-Za-z0-9_-]+)$/))) {
    const id = m[1];
    if (M === 'GET') {
      const d = await db.prepare(`SELECT * FROM devices WHERE id=?`).bind(id).first();
      if (!d) return bad('Not Found', 404);
      const [ev, tr, fb, ms, er, act] = await Promise.all([
        db.prepare(`SELECT t,type,name,data FROM events WHERE device=? ORDER BY t DESC LIMIT 150`).bind(id).all(),
        db.prepare(`SELECT * FROM transfers WHERE device=? ORDER BY t DESC LIMIT 150`).bind(id).all(),
        db.prepare(`SELECT * FROM feedback WHERE device=? ORDER BY t DESC LIMIT 50`).bind(id).all(),
        db.prepare(`SELECT * FROM messages WHERE device=? ORDER BY t DESC LIMIT 50`).bind(id).all(),
        db.prepare(`SELECT t,message,where_,version FROM errors WHERE device=? ORDER BY t DESC LIMIT 50`).bind(id).all(),
        db.prepare(`SELECT day FROM active WHERE device=? AND day>=? ORDER BY day`).bind(id, dayOf(now() - 90 * DAY)).all()
      ]);
      const methods = (await db.prepare(`SELECT method, COUNT(*) n, SUM(size) bytes, SUM(ok) ok FROM transfers WHERE device=? GROUP BY method`).bind(id).all()).results;
      return json({ device: d, events: ev.results, transfers: tr.results, feedback: fb.results, messages: ms.results, errors: er.results, days: act.results.map(r => r.day), methods });
    }
    if (M === 'POST') {
      const b = await body(), sets = [], args = [];
      if ('blocked' in b) { sets.push('blocked=?', 'block_reason=?'); args.push(b.blocked ? 1 : 0, str(b.reason, 200)); }
      if ('label' in b) { sets.push('label=?'); args.push(str(b.label, 80)); }
      if ('note' in b) { sets.push('note=?'); args.push(str(b.note, 2000)); }
      if ('starred' in b) { sets.push('starred=?'); args.push(b.starred ? 1 : 0); }
      if (!sets.length) return bad('Nothing To Change');
      await db.prepare(`UPDATE devices SET ${sets.join(',')} WHERE id=?`).bind(...args, id).run();
      await audit(db, req, 'blocked' in b ? (b.blocked ? 'Device Blocked' : 'Device Unblocked') : 'Device Updated', id);
      return json({ ok: true });
    }
    if (M === 'DELETE') {
      await db.batch(['events', 'transfers', 'errors', 'feedback', 'messages', 'active'].map(tb => db.prepare(`DELETE FROM ${tb} WHERE device=?`).bind(id)).concat([db.prepare(`DELETE FROM devices WHERE id=?`).bind(id)]));
      await audit(db, req, 'Device Data Erased', id);
      return json({ ok: true });
    }
  }
  if ((m = p.match(/^devices\/([A-Za-z0-9_-]+)\/message$/)) && M === 'POST') {
    const b = await body();
    if (!str(b.text).trim()) return bad('Write A Message');
    await db.prepare(`INSERT INTO messages(device,t,title,text) VALUES(?,?,?,?)`).bind(m[1], now(), str(b.title, 120) || 'Message From FILEJET', str(b.text, 2000)).run();
    await audit(db, req, 'Message Sent', m[1]);
    return json({ ok: true });
  }
  if (p === 'devices/bulk' && M === 'POST') {
    const b = await body(); const ids = (b.ids || []).filter(x => ID_RE.test(x)).slice(0, 500);
    if (!ids.length) return bad('Select Devices First');
    const st = [];
    if (b.action === 'block' || b.action === 'unblock') ids.forEach(id => st.push(db.prepare(`UPDATE devices SET blocked=?, block_reason=? WHERE id=?`).bind(b.action === 'block' ? 1 : 0, str(b.reason, 200), id)));
    else if (b.action === 'star' || b.action === 'unstar') ids.forEach(id => st.push(db.prepare(`UPDATE devices SET starred=? WHERE id=?`).bind(b.action === 'star' ? 1 : 0, id)));
    else if (b.action === 'message') ids.forEach(id => st.push(db.prepare(`INSERT INTO messages(device,t,title,text) VALUES(?,?,?,?)`).bind(id, now(), str(b.title, 120) || 'Message From FILEJET', str(b.text, 2000))));
    else return bad('Unknown Action');
    await db.batch(st);
    await audit(db, req, 'Bulk ' + b.action, ids.length + ' devices');
    return json({ ok: true, n: ids.length });
  }

  // transfers
  if (p === 'transfers') {
    const where = [], args = [];
    if (q('method')) { where.push('method=?'); args.push(q('method')); }
    if (q('ok') === '1' || q('ok') === '0') { where.push('ok=?'); args.push(+q('ok')); }
    if (q('dir')) { where.push('dir=?'); args.push(q('dir')); }
    if (q('platform')) { where.push('t.platform=?'); args.push(q('platform')); }
    if (q('device')) { where.push('device=?'); args.push(q('device')); }
    if (q('days')) { where.push('t.t>?'); args.push(now() - int(q('days')) * DAY); }
    if (q('min')) { where.push('size>=?'); args.push(int(q('min')) * 1048576); }
    const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const page = Math.max(0, int(q('page')));
    const sum = await db.prepare(`SELECT COUNT(*) n, SUM(size) bytes, SUM(ok) ok, SUM(files) files, SUM(CASE WHEN ok=1 THEN size END) okbytes, SUM(CASE WHEN ok=1 THEN ms END) okms FROM transfers t ${W}`).bind(...args).first();
    const rows = (await db.prepare(`SELECT t.*, d.name dname, d.label dlabel FROM transfers t LEFT JOIN devices d ON d.id=t.device ${W} ORDER BY t.t DESC LIMIT 50 OFFSET ?`).bind(...args, page * 50).all()).results;
    const errs = (await db.prepare(`SELECT error, COUNT(*) n FROM transfers t ${W ? W + ' AND' : 'WHERE'} ok=0 GROUP BY error ORDER BY n DESC LIMIT 15`).bind(...args).all()).results;
    return json({ summary: sum, rows, page, errors: errs });
  }

  // relay
  if (p === 'relay' && M === 'GET') {
    const cut = now() - 30 * DAY;
    return json({
      live: (await db.prepare(`SELECT * FROM relay_sessions WHERE ended IS NULL AND started>? ORDER BY started DESC`).bind(now() - 12 * 3600e3).all()).results,
      recent: (await db.prepare(`SELECT * FROM relay_sessions ORDER BY started DESC LIMIT 100`).all()).results,
      totals: await db.prepare(`SELECT COUNT(*) n, SUM(bytes) bytes, AVG(ended-started) avgms, SUM(msgs) msgs FROM relay_sessions WHERE started>?`).bind(cut).first(),
      daily: (await db.prepare(`SELECT date(started/1000,'unixepoch') day, COUNT(*) n, SUM(bytes) bytes FROM relay_sessions WHERE started>? GROUP BY day ORDER BY day`).bind(cut).all()).results,
      routes: (await db.prepare(`SELECT guest_country||' → '||host_country route, COUNT(*) n, SUM(bytes) bytes FROM relay_sessions WHERE started>? GROUP BY route ORDER BY n DESC LIMIT 20`).bind(cut).all()).results
    });
  }
  if ((m = p.match(/^relay\/kick\/([A-Z0-9]{6})$/)) && M === 'POST') {
    await env.RELAY.get(env.RELAY.idFromName(m[1])).fetch('https://relay/kick');
    await audit(db, req, 'Relay Code Disconnected', m[1]);
    return json({ ok: true });
  }

  // errors
  if (p === 'errors' && M === 'GET') {
    const st = q('status');
    const rows = (await db.prepare(`SELECT g.*, (SELECT COUNT(DISTINCT device) FROM errors e WHERE e.sig=g.sig) devices,
        (SELECT GROUP_CONCAT(DISTINCT version) FROM errors e WHERE e.sig=g.sig) versions FROM error_groups g ${st ? 'WHERE status=?' : ''} ORDER BY last DESC LIMIT 200`).bind(...(st ? [st] : [])).all()).results;
    return json(rows);
  }
  if ((m = p.match(/^errors\/([0-9a-f]+)$/))) {
    if (M === 'GET') return json((await db.prepare(`SELECT e.*, d.name dname FROM errors e LEFT JOIN devices d ON d.id=e.device WHERE sig=? ORDER BY t DESC LIMIT 100`).bind(m[1]).all()).results);
    if (M === 'POST') { const b = await body(); await db.prepare(`UPDATE error_groups SET status=COALESCE(?,status), note=COALESCE(?,note) WHERE sig=?`).bind(b.status || null, b.note ?? null, m[1]).run(); await audit(db, req, 'Error ' + (b.status || 'Note'), m[1]); return json({ ok: true }); }
  }

  // feedback
  if (p === 'feedback' && M === 'GET') {
    const st = q('status');
    return json({
      rows: (await db.prepare(`SELECT f.*, d.name dname, d.country FROM feedback f LEFT JOIN devices d ON d.id=f.device ${st ? 'WHERE f.status=?' : ''} ORDER BY f.t DESC LIMIT 300`).bind(...(st ? [st] : [])).all()).results,
      stats: await db.prepare(`SELECT COUNT(*) n, AVG(CASE WHEN rating>0 THEN rating END) rating, SUM(CASE WHEN status='new' THEN 1 ELSE 0 END) unread FROM feedback`).first()
    });
  }
  if ((m = p.match(/^feedback\/(\d+)$/))) {
    if (M === 'POST') {
      const b = await body();
      if (b.reply != null) { await db.prepare(`UPDATE feedback SET reply=?, reply_t=?, status='answered', seen=0 WHERE id=?`).bind(str(b.reply, 3000), now(), +m[1]).run(); await audit(db, req, 'Feedback Answered', m[1]); }
      if (b.status) await db.prepare(`UPDATE feedback SET status=? WHERE id=?`).bind(str(b.status, 20), +m[1]).run();
      return json({ ok: true });
    }
    if (M === 'DELETE') { await db.prepare(`DELETE FROM feedback WHERE id=?`).bind(+m[1]).run(); await audit(db, req, 'Feedback Deleted', m[1]); return json({ ok: true }); }
  }

  // announcements
  if (p === 'announcements' && M === 'GET') return json((await db.prepare(`SELECT * FROM announcements ORDER BY id DESC`).all()).results);
  if (p === 'announcements' && M === 'POST') {
    const b = await body();
    if (!str(b.title).trim()) return bad('Add A Title');
    const v = [str(b.title, 120), str(b.text, 1500), str(b.link, 300), str(b.link_label, 40), ['info', 'success', 'warning', 'critical'].includes(b.level) ? b.level : 'info',
      ['all', 'windows', 'android'].includes(b.platform) ? b.platform : 'all', str(b.min_v, 20), str(b.max_v, 20), b.starts ? int(b.starts) : null, b.ends ? int(b.ends) : null,
      b.active === false ? 0 : 1, b.dismissible === false ? 0 : 1, str(b.countries, 200).toUpperCase()];
    if (b.id) await db.prepare(`UPDATE announcements SET title=?,text=?,link=?,link_label=?,level=?,platform=?,min_v=?,max_v=?,starts=?,ends=?,active=?,dismissible=?,countries=? WHERE id=?`).bind(...v, int(b.id)).run();
    else await db.prepare(`INSERT INTO announcements(title,text,link,link_label,level,platform,min_v,max_v,starts,ends,active,dismissible,countries,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...v, now()).run();
    await audit(db, req, b.id ? 'Announcement Edited' : 'Announcement Published', b.title);
    return json({ ok: true });
  }
  if ((m = p.match(/^announcements\/(\d+)$/)) && M === 'DELETE') { await db.prepare(`DELETE FROM announcements WHERE id=?`).bind(+m[1]).run(); await audit(db, req, 'Announcement Deleted', m[1]); return json({ ok: true }); }

  // config
  if (p === 'config' && M === 'GET') return json({ config: await getConfig(db), defaults: DEFAULT_CONFIG });
  if (p === 'config' && M === 'POST') {
    const b = await body(), cur = await getConfig(db), next = { ...cur };
    for (const k of Object.keys(DEFAULT_CONFIG)) if (k in b && k !== 'flags') next[k] = typeof DEFAULT_CONFIG[k] === 'number' ? int(b[k], cur[k]) : typeof DEFAULT_CONFIG[k] === 'boolean' ? !!b[k] : str(b[k], 600);
    if (b.flags) for (const k of Object.keys(DEFAULT_CONFIG.flags)) if (k in b.flags) next.flags[k] = !!b.flags[k];
    await setConfig(db, next);
    const changed = Object.keys(next).filter(k => JSON.stringify(next[k]) !== JSON.stringify(cur[k]));
    await audit(db, req, 'Settings Changed', changed.join(', '));
    return json({ ok: true, config: next });
  }

  if (p === 'events') {
    const where = [], args = [];
    if (q('type')) { where.push('type=?'); args.push(q('type')); }
    if (q('name')) { where.push('name=?'); args.push(q('name')); }
    const W = where.length ? 'WHERE ' + where.join(' AND ') : '';
    return json({
      rows: (await db.prepare(`SELECT e.*, d.name dname FROM events e LEFT JOIN devices d ON d.id=e.device ${W} ORDER BY e.t DESC LIMIT 200`).bind(...args).all()).results,
      features: (await db.prepare(`SELECT type, name, COUNT(*) n, COUNT(DISTINCT device) devices FROM events WHERE t>? GROUP BY type, name ORDER BY n DESC LIMIT 80`).bind(now() - 30 * DAY).all()).results
    });
  }
  if (p === 'messages') return json((await db.prepare(`SELECT m.*, d.name dname FROM messages m LEFT JOIN devices d ON d.id=m.device ORDER BY m.t DESC LIMIT 200`).all()).results);
  if (p === 'audit') return json((await db.prepare(`SELECT * FROM audit ORDER BY id DESC LIMIT 300`).all()).results);
  if (p === 'purge' && M === 'POST') {
    const b = await body(); const days = Math.max(1, int(b.days, 90)); const cut = now() - days * DAY;
    await db.batch(['events', 'errors', 'transfers'].map(tb => db.prepare(`DELETE FROM ${tb} WHERE t<?`).bind(cut)).concat([db.prepare(`DELETE FROM relay_sessions WHERE started<?`).bind(cut), db.prepare(`DELETE FROM active WHERE day<?`).bind(dayOf(cut))]));
    await audit(db, req, 'Data Older Than ' + days + ' Days Deleted');
    return json({ ok: true });
  }
  if ((m = p.match(/^export\/(devices|transfers|feedback|errors|relay|events|audit)\.csv$/))) {
    const tb = { relay: 'relay_sessions' }[m[1]] || m[1];
    const rows = (await db.prepare(`SELECT * FROM ${tb} ORDER BY rowid DESC LIMIT 50000`).all()).results;
    const cols = rows.length ? Object.keys(rows[0]) : [];
    const esc = v => { if (v == null) return ''; const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = [cols.join(','), ...rows.map(r => cols.map(c => esc(/^(t|first_seen|last_seen|started|ended|created|reply_t)$/.test(c) && r[c] ? new Date(r[c]).toISOString() : r[c])).join(','))].join('\n');
    await audit(db, req, 'Exported ' + m[1]);
    return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="filejet-${m[1]}-${dayOf(now())}.csv"` } });
  }
  return bad('Not Found', 404);
}

async function newSession(req, db, adminId) {
  const tok = randTok();
  await db.prepare(`INSERT INTO sessions(token,admin,created,last,ip,ua) VALUES(?,?,?,?,?,?)`).bind(await sha(tok + '|fj'), adminId, now(), now(), ipOf(req), str(req.headers.get('User-Agent'), 200)).run();
  return json({ ok: true }, 200, { 'Set-Cookie': setCookie(tok, 30 * 86400) });
}

async function overview(db, days) {
  const t = now(), from = t - days * DAY, fromDay = dayOf(from), today = dayOf(t);
  const one = (sql, ...a) => db.prepare(sql).bind(...a).first();
  const all = async (sql, ...a) => (await db.prepare(sql).bind(...a).all()).results;
  const [devs, act, tr, prevTr, methods, series, actSeries, newSeries, plats, countries, versions, relayT, fb, errs, hours, sizes, dirs, top] = await Promise.all([
    one(`SELECT COUNT(*) total, SUM(CASE WHEN first_seen>? THEN 1 ELSE 0 END) new, SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END) online, SUM(blocked) blocked, SUM(CASE WHEN telemetry=0 THEN 1 ELSE 0 END) optout FROM devices`, from, t - 10 * 60e3),
    one(`SELECT (SELECT COUNT(*) FROM active WHERE day=?) dau, (SELECT COUNT(DISTINCT device) FROM active WHERE day>=?) wau, (SELECT COUNT(DISTINCT device) FROM active WHERE day>=?) mau, (SELECT COUNT(DISTINCT device) FROM active WHERE day>=?) range`, today, dayOf(t - 6 * DAY), dayOf(t - 29 * DAY), fromDay),
    one(`SELECT COUNT(*) n, SUM(CASE WHEN ok=1 THEN size ELSE 0 END) bytes, SUM(ok) ok, SUM(files) files, SUM(CASE WHEN ok=1 THEN ms END) ms, SUM(CASE WHEN ok=1 THEN size END) okbytes, MAX(size) biggest FROM transfers WHERE t>?`, from),
    one(`SELECT COUNT(*) n, SUM(CASE WHEN ok=1 THEN size ELSE 0 END) bytes FROM transfers WHERE t>? AND t<=?`, from - days * DAY, from),
    all(`SELECT method, COUNT(*) n, SUM(CASE WHEN ok=1 THEN size ELSE 0 END) bytes, SUM(ok) ok, SUM(CASE WHEN ok=1 THEN ms END) ms, SUM(CASE WHEN ok=1 THEN size END) okbytes FROM transfers WHERE t>? GROUP BY method ORDER BY n DESC`, from),
    all(`SELECT date(t/1000,'unixepoch') day, COUNT(*) n, SUM(CASE WHEN ok=1 THEN size ELSE 0 END) bytes, SUM(1-ok) fails FROM transfers WHERE t>? GROUP BY day ORDER BY day`, from),
    all(`SELECT day, COUNT(*) n FROM active WHERE day>=? GROUP BY day ORDER BY day`, fromDay),
    all(`SELECT date(first_seen/1000,'unixepoch') day, COUNT(*) n FROM devices WHERE first_seen>? GROUP BY day ORDER BY day`, from),
    all(`SELECT platform, COUNT(*) n, SUM(CASE WHEN last_seen>? THEN 1 ELSE 0 END) active FROM devices GROUP BY platform ORDER BY n DESC`, from),
    all(`SELECT country, COUNT(*) n FROM devices GROUP BY country ORDER BY n DESC LIMIT 12`),
    all(`SELECT version, COUNT(*) n FROM devices WHERE last_seen>? GROUP BY version ORDER BY n DESC LIMIT 10`, from),
    one(`SELECT COUNT(*) n, SUM(bytes) bytes, SUM(CASE WHEN ended IS NULL THEN 1 ELSE 0 END) live FROM relay_sessions WHERE started>?`, from),
    one(`SELECT COUNT(*) n, SUM(CASE WHEN status='new' THEN 1 ELSE 0 END) unread, AVG(CASE WHEN rating>0 THEN rating END) rating FROM feedback`),
    one(`SELECT COUNT(*) groups, SUM(CASE WHEN status IN ('open','regressed') THEN 1 ELSE 0 END) open, (SELECT COUNT(*) FROM errors WHERE t>?) recent FROM error_groups`, from),
    all(`SELECT CAST(strftime('%H', t/1000, 'unixepoch') AS INTEGER) h, COUNT(*) n FROM transfers WHERE t>? GROUP BY h`, from),
    all(`SELECT CASE WHEN size<1048576 THEN '< 1 MB' WHEN size<10485760 THEN '1–10 MB' WHEN size<104857600 THEN '10–100 MB' WHEN size<1073741824 THEN '100 MB–1 GB' ELSE '> 1 GB' END bucket, COUNT(*) n FROM transfers WHERE t>? GROUP BY bucket`, from),
    all(`SELECT kind, dir, COUNT(*) n FROM transfers WHERE t>? GROUP BY kind, dir ORDER BY n DESC LIMIT 20`, from),
    all(`SELECT d.id, d.name, d.label, d.platform, d.country, COUNT(*) n, SUM(CASE WHEN tr.ok=1 THEN tr.size ELSE 0 END) bytes FROM transfers tr JOIN devices d ON d.id=tr.device WHERE tr.t>? GROUP BY d.id ORDER BY bytes DESC LIMIT 10`, from)
  ]);
  return { days, devs, act, tr, prevTr, methods, series, actSeries, newSeries, plats, countries, versions, relay: relayT, feedback: fb, errors: errs, hours, sizes, dirs, top };
}

async function live(db) {
  const t = now();
  return {
    time: t,
    online: (await db.prepare(`SELECT id,name,label,platform,version,country,city,last_seen,net FROM devices WHERE last_seen>? ORDER BY last_seen DESC LIMIT 200`).bind(t - 10 * 60e3).all()).results,
    relay: (await db.prepare(`SELECT * FROM relay_sessions WHERE ended IS NULL AND started>? ORDER BY started DESC`).bind(t - 12 * 3600e3).all()).results,
    transfers: (await db.prepare(`SELECT tr.*, d.name dname FROM transfers tr LEFT JOIN devices d ON d.id=tr.device ORDER BY tr.t DESC LIMIT 30`).all()).results,
    events: (await db.prepare(`SELECT e.t,e.type,e.name,e.device,d.name dname FROM events e LEFT JOIN devices d ON d.id=e.device ORDER BY e.t DESC LIMIT 40`).all()).results,
    hour: await db.prepare(`SELECT (SELECT COUNT(*) FROM transfers WHERE t>?) transfers, (SELECT SUM(size) FROM transfers WHERE t>? AND ok=1) bytes, (SELECT COUNT(*) FROM devices WHERE first_seen>?) installs`).bind(t - 3600e3, t - 3600e3, t - 3600e3).first()
  };
}
