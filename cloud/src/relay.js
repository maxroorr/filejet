// FILEJET Cloud Relay — when two devices can't reach each other directly
// (different networks, strict mobile NAT, blocked WebRTC), bytes travel through here.
// One Durable Object per 6-letter receive code:
//   host   — the receiver's always-on lobby socket ("someone wants to send to me?")
//   g:SID  — a sender that joined
//   h:SID  — the receiver's dedicated socket for that sender
// Control frames are JSON text with an "_r" key; everything else is piped untouched.
import { DurableObject } from 'cloudflare:workers';

const rid = (n = 9) => { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => a[b % a.length]).join(''); };

export class Relay extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.stats = new Map(); // sid -> {bytes, msgs}
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/status') {
      const host = this.ctx.getWebSockets('host').length;
      const sessions = new Set(this.ctx.getWebSockets().map(w => this.ctx.getTags(w).find(t => /^[gh]:/.test(t))).filter(Boolean).map(t => t.slice(2)));
      return Response.json({ host: host > 0, sessions: sessions.size });
    }
    if (url.pathname === '/kick') { for (const w of this.ctx.getWebSockets()) { try { w.close(4403, 'Closed by admin'); } catch {} } return Response.json({ ok: true }); }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
    const role = url.searchParams.get('role');
    const code = url.searchParams.get('code') || '';
    const country = url.searchParams.get('cc') || '';
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    if (role === 'host') {
      for (const old of this.ctx.getWebSockets('host')) { try { old.close(4000, 'Replaced'); } catch {} }
      this.ctx.acceptWebSocket(server, ['host']);
      server.serializeAttachment({ role: 'host', code, country });
      server.send(JSON.stringify({ _r: 'listening' }));
    } else if (role === 'guest') {
      const host = this.ctx.getWebSockets('host')[0];
      this.ctx.acceptWebSocket(server, ['guest']);
      if (!host) { server.send(JSON.stringify({ _r: 'error', code: 'offline', message: 'Code Not Found — Is The Receiver Open?' })); server.close(4404, 'Receiver offline'); return new Response(null, { status: 101, webSocket: client }); }
      const sid = rid();
      const name = (url.searchParams.get('name') || 'Sender').slice(0, 60);
      server.serializeAttachment({ role: 'guest', sid, code, name, country }); // the sid lives in the attachment
      host.send(JSON.stringify({ _r: 'join', sid, name }));
      this.stats.set(sid, { bytes: 0, msgs: 0 });
      this.ctx.waitUntil(this.log(sid, { code, started: Date.now(), guest_country: country, guest_name: name, host_country: (host.deserializeAttachment() || {}).country || '' }));
    } else if (role === 'session') {
      const sid = url.searchParams.get('sid') || '';
      const guest = this.findGuest(sid);
      this.ctx.acceptWebSocket(server, ['session']);
      server.serializeAttachment({ role: 'session', sid, code });
      if (!guest) { server.send(JSON.stringify({ _r: 'error', code: 'gone', message: 'Sender Left' })); server.close(4410, 'Sender gone'); return new Response(null, { status: 101, webSocket: client }); }
      server.send(JSON.stringify({ _r: 'ready' }));
      guest.send(JSON.stringify({ _r: 'ready' }));
    } else return new Response('Bad role', { status: 400 });
    return new Response(null, { status: 101, webSocket: client });
  }

  findGuest(sid) { return this.ctx.getWebSockets('guest').find(w => (w.deserializeAttachment() || {}).sid === sid); }
  findSession(sid) { return this.ctx.getWebSockets('session').find(w => (w.deserializeAttachment() || {}).sid === sid); }
  partner(ws) {
    const a = ws.deserializeAttachment() || {};
    if (a.role === 'guest') return this.findSession(a.sid);
    if (a.role === 'session') return this.findGuest(a.sid);
    return null;
  }

  async webSocketMessage(ws, msg) {
    const a = ws.deserializeAttachment() || {};
    if (a.role === 'host') {
      if (typeof msg === 'string' && msg.includes('"ping"')) ws.send('{"_r":"pong"}');
      if (typeof msg === 'string' && msg.includes('"decline"')) { try { const m = JSON.parse(msg); const g = this.findGuest(m.sid); if (g) { g.send(JSON.stringify({ _r: 'error', code: 'declined', message: 'The Receiver Declined' })); g.close(4403, 'Declined'); } } catch {} }
      return;
    }
    const p = this.partner(ws);
    if (!p) return; // not paired yet; senders wait for {_r:'ready'} before sending
    try { p.send(msg); } catch {}
    const s = this.stats.get(a.sid) || { bytes: 0, msgs: 0 };
    s.bytes += typeof msg === 'string' ? msg.length : msg.byteLength; s.msgs++;
    this.stats.set(a.sid, s);
  }

  async webSocketClose(ws, code, reason) { this.closeOne(ws, reason || String(code)); }
  async webSocketError(ws) { this.closeOne(ws, 'error'); }
  closeOne(ws, reason) {
    const a = ws.deserializeAttachment() || {};
    try { ws.close(1000, 'bye'); } catch {}
    if (a.role === 'guest' || a.role === 'session') {
      const p = this.partner(ws);
      if (p) { try { p.close(1000, 'Partner left'); } catch {} }
      const s = this.stats.get(a.sid);
      if (s || a.role === 'guest') {
        this.stats.delete(a.sid);
        this.ctx.waitUntil(this.end(a.sid, s || { bytes: 0, msgs: 0 }, reason));
      }
    }
  }

  async log(sid, r) {
    try {
      await this.env.DB.prepare(`INSERT OR IGNORE INTO relay_sessions(sid,code,started,host_country,guest_country,guest_name) VALUES(?,?,?,?,?,?)`)
        .bind(sid, r.code, r.started, r.host_country, r.guest_country, r.guest_name).run();
    } catch (e) { console.log('relay log', e.message); }
  }
  async end(sid, s, reason) {
    try {
      await this.env.DB.prepare(`UPDATE relay_sessions SET ended=?, bytes=bytes+?, msgs=msgs+?, reason=? WHERE sid=? AND ended IS NULL`)
        .bind(Date.now(), s.bytes, s.msgs, String(reason || '').slice(0, 80), sid).run();
    } catch (e) { console.log('relay end', e.message); }
  }
}
