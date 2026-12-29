/* TEAM KITCHEN: how friends find each other and what travels between them. Rooms come from the site this page is served from
   (/net.json names the room server); no such file, no online play. One player's page, the host's, runs the kitchen. Everything
   starts over the room server; each friend then also tries a direct line to the host (WebRTC), which is faster. */
(function (GA) {
  'use strict';
  const GAME = 'golden-apron-coop', BUILD = 'team-kitchen-1', q = new URLSearchParams(location.search); GA.MAX = 8;
  async function service() {
    if (q.get('net') === 'local') return local();
    const res = await fetch('/net.json', { cache: 'no-cache' }); if (!res.ok) throw new Error('offline'); const cfg = await res.json(); if (!cfg.url || !cfg.key) throw new Error('offline'); const url = cfg.url.replace(/\/$/, '');
    const call = async (fn, args, keepalive) => { const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive: !!keepalive, headers: { apikey: cfg.key, 'content-type': 'application/json' }, body: JSON.stringify(args) }); if (!r.ok) throw new Error(fn + ' ' + r.status); const t = await r.text(); return (t ? JSON.parse(t) : null) || { error: 'gone' }; };
    return {
      join: (o) => call('pool_join', { p_game: GAME, p_build: BUILD, p_name: o.name, p_max: GA.MAX, p_code: o.code || null, p_private: !!o.hidden }),
      touch: (p) => call('pool_touch', { p_pool: p.pool, p_token: p.token }), leave: (p) => { call('pool_leave', { p_pool: p.pool, p_token: p.token }, true).catch(() => 0); },
      channel(pool, onMsg, onDown) {
        const topic = `realtime:pool:${pool}`; let ws, beat, ref = 10, open = false, shut = false, tries = 0;
        const dial = () => new Promise((ok, no) => {
          ws = new WebSocket(`${url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.key)}&vsn=2.0.0`); const late = setTimeout(() => no(new Error('late')), 10000);
          ws.onopen = () => { ws.send(JSON.stringify(['1', '1', topic, 'phx_join', { config: { broadcast: { self: false, ack: false } } }])); clearInterval(beat); beat = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify([null, String(++ref), 'phoenix', 'heartbeat', {}])), 20000); };
          ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m[2] === topic && m[3] === 'phx_reply' && m[1] === '1') { clearTimeout(late); if (m[4].status === 'ok') { open = true; tries = 0; ok(); } else no(new Error('refused')); } else if (m[2] === topic && m[3] === 'broadcast' && m[4].event === 'm') onMsg(m[4].payload.d); };
          ws.onerror = () => no(new Error('unreachable')); ws.onclose = () => { open = false; clearInterval(beat); no(new Error('closed')); if (!shut && tries++ < 6) setTimeout(() => dial().catch(() => 0), 600 * tries); else if (!shut) onDown(); };
        });
        return dial().then(() => ({ send: (d) => { if (open) ws.send(JSON.stringify(['1', null, topic, 'broadcast', { type: 'broadcast', event: 'm', payload: { d } }])); }, close: () => { shut = true; clearInterval(beat); ws.close(); } }));
      }
    };
  }
  /* tests: tabs of one browser, no server (?net=local) */
  function local() {
    const K = 'coop-local', rid = () => Math.random().toString(36).slice(2, 10), read = () => JSON.parse(localStorage.getItem(K) || '[]'), save = (a) => localStorage.setItem(K, JSON.stringify(a)), lock = (f) => navigator.locks.request(K, async () => f()), info = (p, t) => ({ pool: p.id, code: p.code, ids: p.m.map((x) => x.id), id: p.m.find((x) => x.t === t).id, token: t });
    return { join: (o) => lock(() => { const all = read(); let p = o.code ? all.find((x) => x.code === o.code) : o.hidden ? null : all.find((x) => x.open && x.m.length < GA.MAX); if (o.code && !p) return { error: 'no-such-room' }; if (p && p.m.length >= GA.MAX) return { error: 'full' }; if (!p) all.push((p = { id: rid(), code: rid().slice(0, 5).toUpperCase(), open: !o.hidden, m: [], n: 0 })); const t = rid(); p.m.push({ id: p.n++, t }); save(all); return info(p, t); }), touch: async (p) => p, leave: (p) => lock(() => { const all = read(); for (const x of all) x.m = x.m.filter((y) => y.t !== p.token); save(all.filter((x) => x.m.length)); }), async channel(pool, on) { const bc = new BroadcastChannel('coop-' + pool); bc.onmessage = (e) => on(e.data); return { send: (d) => bc.postMessage(d), close: () => bc.close() }; } };
  }
  /** A clock that keeps going in a hidden tab: the host cooks for everybody. */
  GA.ticker = (fn, ms) => { try { const url = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })), w = new Worker(url); w.onmessage = fn; return () => { w.terminate(); URL.revokeObjectURL(url); }; } catch { const t = setInterval(fn, ms); return () => clearInterval(t); } };
  /** Joins a room. o: { code } a friend's, { hidden: true } a new one of my own, {} any open one. on(kind, data, from). */
  GA.connect = async function (o, on) {
    const sv = await service(), p = await sv.join({ ...o, name: 'chef' }); if (p.error) throw new Error(p.error);
    const me = p.id, host = Math.min(...p.ids), peers = new Map(), rtc = typeof RTCPeerConnection === 'function' && q.get('net') !== 'relay' && q.get('net') !== 'local'; let shut = false, stats = { in: 0, out: 0, bytes: 0 };
    const hear = (w, direct) => { if (shut || !w || typeof w !== 'object' || typeof w.f !== 'number' || w.f === me || (w.t !== me && w.t !== -1)) return; stats.in++; if (w.k === 'rtc') return void signal(w.f, w.d).catch(() => 0); if (me !== host && w.f !== host) return; if (w.k === 'w' && !direct && N.direct(host) && me !== host) return; on(w.k, w.d, w.f); };
    const ch = await sv.channel(p.pool, (d) => hear(d, false), () => !shut && on('down')); const say = (to, k, d) => { stats.out++; ch.send({ f: me, t: to, k, d }); };
    const wire = (c, id) => { c.onmessage = (e) => { try { hear({ ...JSON.parse(e.data), f: id }, true); } catch { /* not ours */ } }; };
    const peer = (id) => { const old = peers.get(id); if (old) old.pc.close(); const pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }), x = { pc, wait: [], ok: false }; pc.onicecandidate = (e) => e.candidate && say(id, 'rtc', { ice: e.candidate.toJSON() }); pc.ondatachannel = (e) => { x[e.channel.label] = e.channel; wire(e.channel, id); }; peers.set(id, x); return x; };
    async function signal(from, d) { if (!rtc || !d) return; let x = peers.get(from); if (d.sdp) { if (d.sdp.type === 'offer') x = peer(from); if (!x) return; await x.pc.setRemoteDescription(d.sdp); x.ok = true; for (const c of x.wait.splice(0)) await x.pc.addIceCandidate(c); if (d.sdp.type === 'offer') { await x.pc.setLocalDescription(await x.pc.createAnswer()); say(from, 'rtc', { sdp: { type: x.pc.localDescription.type, sdp: x.pc.localDescription.sdp } }); } } else if (d.ice && x) { if (x.ok) await x.pc.addIceCandidate(d.ice); else x.wait.push(d.ice); } }
    const up = (c) => c && c.readyState === 'open';
    const N = {
      me, host, code: p.code, isHost: me === host, stats, direct: (id) => { const x = peers.get(id); return !!x && up(x.fast) && up(x.sure); },
      /** The host opens a direct line to a friend who has just come in. */
      async offer(id) { if (!rtc) return; const x = peer(id); x.fast = x.pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }); x.sure = x.pc.createDataChannel('sure'); wire(x.fast, id); wire(x.sure, id); await x.pc.setLocalDescription(await x.pc.createOffer()); say(id, 'rtc', { sdp: { type: 'offer', sdp: x.pc.localDescription.sdp } }); },
      drop(id) { const x = peers.get(id); if (x) x.pc.close(); peers.delete(id); },
      /** fast: only the newest counts; onlyDirect: not over the room server. */
      send(to, k, d, fast, onlyDirect) { const x = peers.get(to), c = x && (fast ? x.fast : x.sure); if (up(c)) { if (fast && c.bufferedAmount > 60000) return; const s = JSON.stringify({ t: to, k, d }); stats.out++; stats.bytes += s.length; c.send(s); } else if (!onlyDirect) say(to, k, d); },
      close() { if (shut) return; shut = true; stop(); for (const x of peers.values()) x.pc.close(); peers.clear(); sv.leave(p); ch.close(); }
    };
    let touching = false; const stop = GA.ticker(() => { if (touching || shut) return; touching = true; sv.touch(p).catch(() => 0).then(() => { touching = false; }); }, 4500);
    return N;
  };
})((window.GACoop = window.GACoop || {}));
