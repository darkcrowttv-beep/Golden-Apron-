/* TEAM KITCHEN: the rules of the shared kitchen. No page, no pictures, no clock of its own: the host's page steps it, the
   friends' pages get its state (pack / unpack), and the tests play it with computer chefs. One unit is one tile. */
(function (GA) {
  'use strict';
  const SPEED = 4.3, R = 0.3, CHOP = 1.7, WASH = 1.5, SIDE = 5, POT = 10, BURN = 2.1, STACK = 4;
  GA.SPEED = SPEED;
  const FLOOR = '.123', STAND = 'gAZh';
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* ── the room ── */
  GA.room = function (level) {
    const rows = level.map, w = rows[0].length, h = rows.length, st = [], at = new Array(w * h).fill(-1), spawn = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if ('123'.includes(ch)) spawn[+ch - 1] = { x: x + 0.5, y: y + 0.5 };
      if ('=bsoGDdWwXxel<>'.includes(ch) || GA.CRATES[ch]) { at[y * w + x] = st.length; st.push({ x, y, ch: ch === 'e' ? '=' : ch, ext: ch === 'e' }); }
    }
    const first = (ch) => st.findIndex((s) => s.ch === ch);
    return { level, rows, w, h, st, at, spawn, ch: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '#' : rows[y][x]), stAt: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : at[y * w + x]), dish: Object.fromEntries(level.menu), G: first('G'), d: first('d'), wq: first('w'), D: first('D') };
  };
  /* a random row of its own, so that one seed is one evening */
  const rnd = (S) => { S.rs = (Math.imul(S.rs, 1664525) + 1013904223) >>> 0; return S.rs / 4294967296; };
  GA.newState = function (li, seed) {
    const level = GA.LEVELS[li], room = GA.room(level);
    return { li, room, rs: (seed >>> 0) || 1, t: 0, left: level.secs, hearts: level.hearts, score: 0, combo: 0, served: 0, missed: 0, feasts: 0, over: '',
      st: room.st.map((s) => ({ it: s.ext ? { k: 'ext' } : null, n: 0, p: 0, fire: 0, idle: 0 })), floor: [], fly: [], orders: [], chefs: [], gulls: [], back: [],
      big: room.G >= 0 ? { x: room.st[room.G].x + 0.5, y: room.st[room.G].y + 0.5, in: [], q: 0, by: [], home: true, wait: 0 } : null,
      bridge: false, turn: 0, hatch: false, crew: 0, id: 1, nextOrder: 1.5, nextGull: 16, evN: 0, ev: [] };
  };
  const say = (S, k, x, y, v, c) => { S.ev.push({ n: ++S.evN, k, x, y, v, c }); if (S.ev.length > 24) S.ev.shift(); };
  /* what a crew of this size needs for one, two and three stars; one star wins */
  GA.goals = (li, n) => [0.5, 0.85, 1.2].map((f) => Math.round((GA.LEVELS[li].par[Math.max(2, Math.min(8, n)) - 2] * f) / 10) * 10);
  GA.stars = (S) => { const g = GA.goals(S.li, S.crew); return g.filter((v) => S.score >= v).length; };
  GA.addChef = function (S, id, char, side) {
    const sp = S.room.spawn, s = side % sp.length, k = S.chefs.filter((c) => c.side === s).length;
    const c = { id, char, side: s, x: sp[s].x, y: sp[s].y, a: Math.PI / 2, mv: 0, mx: 0, my: 0, hold: null, big: false, work: false, tg: null, ep: 1, ack: 0, away: false, did: { cut: 0, cooked: 0, served: 0, washed: 0, thrown: 0, saved: 0 } };
    const p = freeNear(S, sp[s].x + (k % 2) * 1.1, sp[s].y + Math.floor(k / 2) * 1.1 - 0.5); c.x = p.x; c.y = p.y;
    S.chefs.push(c); return c;
  };
  /* ── walking (every page does this for its own chef) ── */
  const isOpen = (S, ch) => ch === 'g' ? S.bridge : ch === 'A' ? S.turn === 0 || S.grace > 0 : ch === 'Z' ? S.turn === 1 || S.grace > 0 : ch === 'h' ? S.hatch : false;
  GA.walkable = (S, tx, ty) => { const ch = S.room.ch(tx, ty); return FLOOR.includes(ch) || (STAND.includes(ch) && isOpen(S, ch)); };
  function free(S, x, y, r) {
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
      if (GA.walkable(S, tx, ty)) continue;
      if (dist(x, y, clamp(x, tx, tx + 1), clamp(y, ty, ty + 1)) < r) return false;
    }
    return true;
  }
  function freeNear(S, x, y) { for (let r = 0; r < 14; r += 0.5) for (let a = 0; a < 12; a++) { const X = x + Math.cos(a * 0.5236) * r, Y = y + Math.sin(a * 0.5236) * r; if (FLOOR.includes(S.room.ch(Math.floor(X), Math.floor(Y))) && free(S, X, Y, R)) return { x: X, y: Y }; } return { x, y }; }
  GA.moveChef = function (S, c, mx, my, dt) {
    const l = Math.hypot(mx, my); c.mx = mx; c.my = my; c.mv = l > 0.12 ? 1 : 0;
    if (!c.mv) return;
    mx /= Math.max(1, l); my /= Math.max(1, l); c.a = Math.atan2(my, mx);
    if (c.big) return; // the big pan leads: the host moves everybody who holds it
    const v = SPEED * (c.hold && c.hold.k === 'stack' ? 0.9 : 1) * dt, x = c.x + mx * v, y = c.y + my * v;
    if (free(S, x, c.y, R)) c.x = x; else if (!my && Math.abs(mx) > 0.5) slip(S, c, 'y', v, mx * v);
    if (free(S, c.x, y, R)) c.y = y; else if (!mx && Math.abs(my) > 0.5) slip(S, c, 'x', v, my * v);
  };
  /* round a corner instead of sticking to it */
  function slip(S, c, axis, v, ahead) { for (const d of [0.35, -0.35]) { const X = axis === 'x' ? c.x + d : c.x + ahead, Y = axis === 'y' ? c.y + d : c.y + ahead; if (free(S, X, Y, R)) { const nx = axis === 'x' ? c.x + Math.sign(d) * v * 0.8 : c.x, ny = axis === 'y' ? c.y + Math.sign(d) * v * 0.8 : c.y; if (free(S, nx, ny, R)) { c.x = nx; c.y = ny; } return; } } }
  /* ── what the hands can reach: 's12' a station, 'f7' something on the floor, 'B' the big pan ── */
  GA.target = function (S, c) {
    const px = c.x + Math.cos(c.a) * 0.75, py = c.y + Math.sin(c.a) * 0.75; let best = null, bd = 0.86;
    for (let ty = Math.floor(py) - 1; ty <= Math.floor(py) + 1; ty++) for (let tx = Math.floor(px) - 1; tx <= Math.floor(px) + 1; tx++) {
      const i = S.room.stAt(tx, ty); if (i < 0) continue; const d = dist(px, py, tx + 0.5, ty + 0.5); if (d < bd) { bd = d; best = 's' + i; }
    }
    if (!c.hold) for (const f of S.floor) { const d = Math.min(dist(px, py, f.x, f.y), dist(c.x, c.y, f.x, f.y)) - 0.1; if (d < bd && d < 0.7) { bd = d; best = 'f' + f.id; } }
    if (S.big && !S.big.home && !S.big.wait && !c.hold && dist(c.x, c.y, S.big.x, S.big.y) < 1.5) best = 'B';
    return best;
  };
  const near = (S, c, i) => { const s = S.room.st[i]; return dist(c.x, c.y, clamp(c.x, s.x, s.x + 1), clamp(c.y, s.y, s.y + 1)) < 1.5; }; // generous: a friend's page is a little ahead of the host's
  /* ── food ── */
  const F = (k) => GA.FOOD[k] || {};
  /** What goes on a plate as it is. */
  const ready = (it) => it && (it.k === 'bun' || it.k === 'cheese' || ((it.k === 'lettuce' || it.k === 'tomato') && it.s === 1) || ((it.k === 'patty' || it.k === 'fish') && it.s === 2));
  const canChop = (it) => it && F(it.k).chop && !it.s;
  const canGrill = (it) => it && F(it.k).grill && it.s === (F(it.k).grill === 'cut' ? 1 : 0) && !it.f;
  const isFood = (it) => it && F(it.k).en !== undefined;
  const count = (list, k) => list.filter((v) => v === k).length;
  const inside = (small, big) => small.every((k) => count(small, k) <= count(big, k));
  const plateTakes = (S, plate, k) => S.room.level.menu.some(([d]) => inside(plate.in.concat(k), GA.DISHES[d].on));
  const panTakes = (S, it) => S.big && S.big.home && isFood(it) && F(it.k).pan && (!F(it.k).chop || it.s === 1) && inside(S.big.in.concat(it.k), GA.DISHES.paella.on);
  GA.panFull = (S) => S.big && S.big.in.length === GA.DISHES.paella.on.length;
  GA.ready = ready; GA.canChop = canChop; GA.canGrill = canGrill; GA.plateTakes = plateTakes; GA.panTakes = panTakes;
  /* ── the two buttons: 'g' take, put, serve; 'w' chop, flip, throw ── */
  GA.act = function (S, c, kind, tg) {
    if (S.over || c.away) return;
    if (c.big) { if (kind === 'g') letGo(S, c); return; }
    if (tg === 'B') { if (kind === 'g' && S.big && !S.big.wait && !c.hold && dist(c.x, c.y, S.big.x, S.big.y) < 2.4 && S.big.by.length < 4) lift(S, c); return; }
    if (tg && tg[0] === 'f') { const j = S.floor.findIndex((f) => f.id === +tg.slice(1)); if (kind === 'g' && j >= 0 && !c.hold && dist(c.x, c.y, S.floor[j].x, S.floor[j].y) < 2) { c.hold = S.floor[j].it; S.floor.splice(j, 1); say(S, 'take', c.x, c.y, 0, c.id); } return; }
    const i = tg ? +tg.slice(1) : -1;
    if (i >= 0 && !near(S, c, i)) return;
    if (kind === 'g') { if (i >= 0) grab(S, c, i); else if (c.hold) drop(S, c); return; }
    if (i >= 0) {
      const s = S.st[i], ch = S.room.st[i].ch;
      if (ch === 's' && s.it && !s.it.f && s.it.s < 2 && !s.fire) { if (s.it.q >= 0.45) { s.it.f = 1; s.it.q = 0; say(S, 'flip', c.x, c.y, 0, c.id); } else say(S, 'no', c.x, c.y, 'soon', c.id); return; }
      if (!c.hold || c.hold.k === 'ext' || 'blWG'.includes(ch)) return; // holding the button does the rest
    }
    if (isFood(c.hold) && c.hold.s !== 3) toss(S, c);
  };
  const put = (S, c, i, it) => { S.st[i].it = it; S.st[i].idle = 0; S.st[i].p = 0; c.hold = null; say(S, 'put', S.room.st[i].x + 0.5, S.room.st[i].y + 0.5, 0, c.id); };
  const take = (S, c, it) => { c.hold = it; say(S, 'take', c.x, c.y, 0, c.id); };
  const plateOf = (n) => (n > 1 ? { k: 'stack', n } : { k: 'plate', in: [] });
  const platesIn = (it) => (!it ? 0 : it.k === 'stack' ? it.n : it.k === 'plate' && !it.in.length ? 1 : 0);
  function grab(S, c, i) {
    const s = S.st[i], def = S.room.st[i], ch = def.ch, H = c.hold, no = (v) => say(S, 'no', c.x, c.y, v, c.id);
    if (s.fire) return no('fire');
    const crate = GA.CRATES[ch];
    if (crate) {
      if (!H) return take(S, c, { k: crate, s: 0 });
      if (H.k === crate && !H.s) { c.hold = null; say(S, 'put', def.x + 0.5, def.y + 0.5, 0, c.id); return; }
      if (H.k === 'plate' && ready({ k: crate, s: 0 }) && plateTakes(S, H, crate)) { H.in.push(crate); say(S, 'add', c.x, c.y, 0, c.id); return; }
      return no('full');
    }
    if (ch === 'D') {
      if (!H) { if (s.n) { s.n--; take(S, c, plateOf(1)); } else no('plates'); return; }
      if (platesIn(H)) { s.n += platesIn(H); c.hold = null; say(S, 'plates', def.x + 0.5, def.y + 0.5, 0, c.id); return; }
      if (ready(H) && s.n && plateTakes(S, { in: [] }, H.k)) { s.n--; c.hold = { k: 'plate', in: [H.k] }; say(S, 'add', c.x, c.y, 0, c.id); return; }
      return no('full');
    }
    if (ch === 'w') { const q = S.st[S.room.wq]; const have = platesIn(H); if ((!H || have) && q.n && have < STACK) { const m = Math.min(STACK - have, q.n); q.n -= m; take(S, c, plateOf(have + m)); } else no('plates'); return; }
    if (ch === 'd') { const q = S.st[S.room.d]; const have = H && H.k === 'dirty' ? H.n : 0; if ((!H || have) && q.n && have < STACK) { const m = Math.min(STACK - have, q.n); q.n -= m; take(S, c, { k: 'dirty', n: have + m }); } else no('full'); return; }
    if (ch === 'W') { if (H && H.k === 'dirty') { s.n += H.n; c.hold = null; say(S, 'plates', def.x + 0.5, def.y + 0.5, 0, c.id); } else no('wash'); return; }
    if (ch === 'x') {
      if (!H || H.k === 'ext' || H.k === 'stack' || H.k === 'dirty') return no('bin');
      if (H.k === 'plate') { if (!H.in.length) return no('bin'); H.in = []; } else c.hold = null;
      say(S, 'bin', def.x + 0.5, def.y + 0.5, 0, c.id); return;
    }
    if (ch === 'X') return H && H.k === 'plate' && H.in.length ? serve(S, c, def) : no('plate');
    if (ch === 'l') return no('hold');
    if (ch === 'G') {
      if (H) { if (panTakes(S, H)) { S.big.in.push(H.k); c.hold = null; say(S, 'splash', def.x + 0.5, def.y + 0.5, 0, c.id); } else no('full'); return; }
      if (S.big.home && S.big.q >= 1) lift(S, c); else no('stir'); return;
    }
    if (ch === 'o') {
      const pot = s.it;
      if (H && F(H.k).pot && H.s === 1 && (!pot || (pot.in.length < 3 && pot.s !== 3))) { if (!pot) s.it = { k: 'pot', s: 0, in: [], q: 0 }; s.it.in.push(H.k); c.hold = null; say(S, 'splash', def.x + 0.5, def.y + 0.5, 0, c.id); return; }
      if (H && H.k === 'plate' && !H.in.length && pot && pot.q >= 1 && pot.s !== 3) { H.in = ['soup']; s.it = null; say(S, 'add', c.x, c.y, 0, c.id); return; }
      if (pot && pot.s === 3) return no('scrub'); return no('full');
    }
    // counters, boards, flat-tops, belts
    const A = s.it;
    if (!H) { if (A) { s.it = null; s.p = 0; take(S, c, A); if (ch === 's' && A.s === 2) c.did.cooked++; } return; }
    if (!A) {
      if (ch === 's') { if (canGrill(H)) { H.q = 0; H.f = 0; put(S, c, i, H); say(S, 'sizzle', def.x + 0.5, def.y + 0.5, 0, c.id); } else no(F(H.k).grill === 'cut' ? 'chop' : 'full'); return; }
      if (ch === 'b' && !isFood(H) && H.k !== 'plate') return no('full');
      return put(S, c, i, H);
    }
    if (A.k === 'plate' && ready(H) && plateTakes(S, A, H.k)) { A.in.push(H.k); c.hold = null; s.idle = 0; say(S, 'add', def.x + 0.5, def.y + 0.5, 0, c.id); return; }
    if (H.k === 'plate' && ready(A) && plateTakes(S, H, A.k)) { H.in.push(A.k); s.it = null; if (ch === 's') c.did.cooked++; say(S, 'add', c.x, c.y, 0, c.id); return; }
    if (H.k === 'plate' && A.k === 'plate' && A.in.length && H.in.every((k) => plateTakes(S, A, k)) && plateAll(S, A.in, H.in)) { A.in = A.in.concat(H.in); H.in = []; say(S, 'add', def.x + 0.5, def.y + 0.5, 0, c.id); return; }
    if (platesIn(H) && platesIn(A) && platesIn(H) + platesIn(A) <= STACK) { s.it = null; take(S, c, plateOf(platesIn(H) + platesIn(A))); return; }
    if (H.k === 'dirty' && A.k === 'dirty' && H.n + A.n <= STACK) { s.it = null; take(S, c, { k: 'dirty', n: H.n + A.n }); return; }
    no('full');
  }
  const plateAll = (S, a, b) => S.room.level.menu.some(([d]) => inside(a.concat(b), GA.DISHES[d].on));
  function drop(S, c) {
    let x = c.x + Math.cos(c.a) * 0.6, y = c.y + Math.sin(c.a) * 0.6; if (!GA.walkable(S, Math.floor(x), Math.floor(y))) { x = c.x; y = c.y; }
    S.floor.push({ id: S.id++, x, y, it: c.hold, idle: 0 }); c.hold = null; say(S, 'put', x, y, 0, c.id);
  }
  /* a throw goes to a friend with empty hands who stands about where you look, else five tiles on */
  GA.aim = function (S, c) {
    let best = null, bs = 99;
    for (const f of S.chefs) { if (f === c || f.hold || f.big || f.away) continue; const d = dist(c.x, c.y, f.x, f.y); if (d < 1.4 || d > 8.5) continue; let da = Math.abs(Math.atan2(f.y - c.y, f.x - c.x) - c.a); da = Math.min(da, Math.PI * 2 - da); if (da < 0.42 && da * 8 + d < bs) { bs = da * 8 + d; best = f; } }
    if (best) return { x: best.x, y: best.y, to: best.id };
    let x = c.x, y = c.y;
    for (let d = 1; d <= 6; d += 0.25) { const X = c.x + Math.cos(c.a) * d, Y = c.y + Math.sin(c.a) * d; const ch = S.room.ch(Math.floor(X), Math.floor(Y)); if (ch === '#') break; x = X; y = Y; if (d >= 2.5 && lands(S, Math.floor(X), Math.floor(Y), c.hold)) break; }
    return { x, y, to: 0 };
  };
  const lands = (S, tx, ty, it) => { const i = S.room.stAt(tx, ty); if (i < 0) return false; const ch = S.room.st[i].ch, s = S.st[i]; if (s.fire) return false; if (ch === 'G') return panTakes(S, it); if (ch === 'o') return F(it.k).pot && it.s === 1 && (!s.it || (s.it.in.length < 3 && s.it.s !== 3)); return '=b<>'.includes(ch) && !s.it; };
  function toss(S, c) {
    const to = GA.aim(S, c), d = dist(c.x, c.y, to.x, to.y);
    S.fly.push({ id: S.id++, x0: c.x, y0: c.y, x1: to.x, y1: to.y, t: 0, T: 0.22 + d * 0.07, it: c.hold, by: c.id, to: to.to }); c.hold = null; c.did.thrown++; say(S, 'throw', c.x, c.y, 0, c.id);
  }
  function land(S, f) {
    let who = null, bd = 1.15; for (const c of S.chefs) { if (c.hold || c.big || c.away || (c.id === f.by && f.to !== c.id)) continue; const d = dist(c.x, c.y, f.x1, f.y1) - (c.id === f.to ? 0.9 : 0); if (d < bd) { bd = d; who = c; } }
    if (who) { who.hold = f.it; say(S, 'catch', who.x, who.y, 0, who.id); return; }
    const tx = Math.floor(f.x1), ty = Math.floor(f.y1), i = S.room.stAt(tx, ty);
    if (i >= 0 && lands(S, tx, ty, f.it)) {
      const ch = S.room.st[i].ch, s = S.st[i];
      if (ch === 'G') S.big.in.push(f.it.k); else if (ch === 'o') { if (!s.it) s.it = { k: 'pot', s: 0, in: [], q: 0 }; s.it.in.push(f.it.k); } else { s.it = f.it; s.idle = 0; s.p = 0; }
      say(S, ch === 'G' || ch === 'o' ? 'splash' : 'put', tx + 0.5, ty + 0.5, 0, f.by); return;
    }
    if (GA.walkable(S, tx, ty)) { S.floor.push({ id: S.id++, x: f.x1, y: f.y1, it: f.it, idle: 0 }); say(S, 'put', f.x1, f.y1, 0, f.by); return; }
    if (i >= 0) { const p = freeNear(S, f.x1, f.y1); S.floor.push({ id: S.id++, x: p.x, y: p.y, it: f.it, idle: 0 }); say(S, 'put', p.x, p.y, 0, f.by); return; }
    say(S, 'lost', f.x1, f.y1, 0, f.by);
  }
  /* ── orders ── */
  const same = (a, b) => a.length === b.length && inside(a, b);
  function addOrder(S, d) { const L = S.room.level, T = L.patience * (GA.DISHES[d].big ? 1.5 : 1) * (S.crew <= 2 ? 1.6 : S.crew === 3 ? 1.3 : 1); S.orders.push({ id: S.id++, d, left: T, T }); say(S, 'order', 0, 0, d); }
  GA.every = (S) => { const n = clamp(S.crew, 2, 8), base = S.room.level.every || [22, 16, 12.5, 10.5, 9, 8, 7.2]; return base[n - 2]; };
  function paid(S, o, c, x, y) {
    const D = GA.DISHES[o.d], tip = Math.round((D.pay * 0.5 * o.left) / o.T); S.combo++; const v = D.pay + tip + Math.min(10, (S.combo - 1) * 2);
    S.score += v; S.served++; S.orders.splice(S.orders.indexOf(o), 1); say(S, 'serve', x, y, v, c ? c.id : 0);
  }
  function serve(S, c, def) {
    const o = S.orders.find((q) => !GA.DISHES[q.d].big && same(c.hold.in, GA.DISHES[q.d].on));
    if (!o) { say(S, 'no', c.x, c.y, 'order', c.id); return; }
    c.hold = null; c.did.served++; S.back.push(S.t + 5); paid(S, o, c, def.x + 0.5, def.y + 0.5);
  }
  /* ── the big pan ── */
  GA.hands = () => 2;
  function lift(S, c) { if (S.big.by.includes(c.id) || S.big.by.length >= 4) return; S.big.by.push(c.id); c.big = true; say(S, 'lift', c.x, c.y, S.big.by.length, c.id); }
  function letGo(S, c) { c.big = false; S.big.by = S.big.by.filter((id) => id !== c.id); const p = freeNear(S, c.x, c.y); c.x = p.x; c.y = p.y; c.ep++; }
  function stepBig(S, dt) {
    const B = S.big, st = S.room.st[S.room.G]; if (!B) return;
    if (B.wait > 0) { B.wait -= dt; if (B.wait <= 0) Object.assign(B, { wait: 0, home: true, in: [], q: 0, x: st.x + 0.5, y: st.y + 0.5 }); return; }
    if (B.home && GA.panFull(S) && B.q < 1) { const n = S.chefs.filter((c) => c.work && c.tg === 's' + S.room.G && !c.hold && near(S, c, S.room.G)).length; if (n >= GA.hands(S)) { B.q = Math.min(1, B.q + (dt / 8) * Math.min(1.5, n / GA.hands(S))); if (B.q >= 1) say(S, 'ding', B.x, B.y); } }
    B.by = B.by.filter((id) => S.chefs.some((c) => c.id === id && !c.away)); if (B.by.length < GA.hands(S)) { hold(S); return; }
    let mx = 0, my = 0; for (const id of B.by) { const c = S.chefs.find((q) => q.id === id), l = Math.max(1, Math.hypot(c.mx, c.my)); mx += c.mx / l; my += c.my / l; }
    mx /= B.by.length; my /= B.by.length; if (Math.hypot(mx, my) > 0.3) {
      if (B.home) { const p = freeNear(S, B.x + mx * 1.2, B.y + my * 1.2); B.x = p.x; B.y = p.y; B.home = false; }
      const v = 3 * dt; if (free(S, B.x + mx * v, B.y, 0.48)) B.x += mx * v; else if (Math.abs(my) < 0.2) nudge(S, B, 'y', v); if (free(S, B.x, B.y + my * v, 0.48)) B.y += my * v; else if (Math.abs(mx) < 0.2) nudge(S, B, 'x', v);
    }
    hold(S);
    if (!B.home) for (const s of S.room.st) if (s.ch === 'X' && dist(B.x, B.y, s.x + 0.5, s.y + 0.5) < 1.45) {
      const o = S.orders.find((q) => GA.DISHES[q.d].big); if (!o) break;
      for (const id of B.by.slice()) { const c = S.chefs.find((q) => q.id === id); c.did.served++; letGo(S, c); }
      B.wait = 4; B.by = []; S.feasts++; paid(S, o, null, s.x + 0.5, s.y + 0.5); say(S, 'feast', s.x, s.y); break;
    }
  }
  function nudge(S, B, axis, v) { for (const d of [0.4, -0.4]) if (axis === 'y' ? free(S, B.x, B.y + d, 0.48) : free(S, B.x + d, B.y, 0.48)) { const m = Math.sign(d) * v * 0.6; if (axis === 'y') { if (free(S, B.x, B.y + m, 0.48)) B.y += m; } else if (free(S, B.x + m, B.y, 0.48)) B.x += m; return; } }
  function hold(S) { const B = S.big; B.by.forEach((id, k) => { const c = S.chefs.find((q) => q.id === id); if (!c) return; if (B.home) return; const a = (k / Math.max(2, B.by.length)) * Math.PI * 2 + Math.PI; c.x = B.x + Math.cos(a) * 0.95; c.y = B.y + Math.sin(a) * 0.95; }); }
  /* ── one step of the kitchen (the host) ── */
  GA.step = function (S, dt) {
    if (S.over) return; const L = S.room.level, here = S.chefs.filter((c) => !c.away);
    S.t += dt; S.left -= dt; S.crew = Math.max(S.crew > here.length ? here.length : S.crew, here.length);
    // ways that open and close
    const on = (c, ch) => S.room.ch(Math.floor(c.x), Math.floor(c.y)) === ch, working = (c, i) => c.work && c.tg === 's' + i && near(S, c, i);
    if (L.map.some((r) => r.includes('g'))) { const was = S.bridge; S.bridge = here.some((c) => (c.work && c.tg && c.tg[0] === 's' && S.room.st[+c.tg.slice(1)].ch === 'l' && near(S, c, +c.tg.slice(1))) || on(c, 'g')); if (was !== S.bridge) say(S, 'bridge', 0, 0, S.bridge ? 1 : 0); }
    if (L.turns) {
      const turn = Math.floor(S.t / L.turns) % 2; if (turn !== S.turn) { S.turn = turn; S.grace = 1.6; say(S, 'turn', 0, 0, turn); }
      if (S.grace > 0) { S.grace -= dt; if (S.grace <= 0 && S.big && !S.big.home && S.room.ch(Math.floor(S.big.x), Math.floor(S.big.y)) === (S.turn ? 'A' : 'Z')) S.grace = 0.2; if (S.grace <= 0) for (const c of here) if (on(c, S.turn ? 'A' : 'Z')) { const p = freeNear(S, c.x, c.y); c.x = p.x; c.y = p.y; c.ep++; } if (S.grace <= 0) S.floor = S.floor.filter((f) => S.room.ch(Math.floor(f.x), Math.floor(f.y)) !== (S.turn ? 'A' : 'Z')); }
    }
    S.hatch = S.room.spawn.some((_, k) => !here.some((c) => c.side === k)) && S.room.spawn.length === 2;
    // hands at work
    for (const c of here) {
      if (!c.work || !c.tg || c.tg[0] !== 's') continue; const i = +c.tg.slice(1), s = S.st[i], def = S.room.st[i]; if (!def || !near(S, c, i)) continue;
      if (s.fire) { if (c.hold && c.hold.k === 'ext') { s.fire = Math.max(0, s.fire - dt / 1.1); if (!s.fire) { c.did.saved++; say(S, 'out', def.x + 0.5, def.y + 0.5, 0, c.id); } } continue; }
      if (c.hold) continue;
      if (def.ch === 'b' && canChop(s.it)) { s.p += dt / CHOP; s.idle = 0; if (s.p >= 1) { s.p = 0; s.it.s = 1; c.did.cut++; say(S, 'cut', def.x + 0.5, def.y + 0.5, 0, c.id); } }
      if (def.ch === 'W' && s.n) { s.p += dt / WASH; if (s.p >= 1) { s.p = 0; s.n--; S.st[S.room.wq].n++; c.did.washed++; say(S, 'washed', def.x + 0.5, def.y + 0.5, 0, c.id); } }
      if (def.ch === 'o' && s.it && s.it.s === 3) { s.p += dt / 2; if (s.p >= 1) { s.p = 0; s.it = null; say(S, 'washed', def.x + 0.5, def.y + 0.5, 0, c.id); } }
    }
    // fire, food, belts
    S.st.forEach((s, i) => {
      const def = S.room.st[i], x = def.x + 0.5, y = def.y + 0.5;
      if (s.fire) { s.p += dt; if (s.p > 9) { s.p = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = S.room.stAt(def.x + dx, def.y + dy); if (j >= 0 && !S.st[j].fire && '=bso'.includes(S.room.st[j].ch) && !(S.st[j].it && S.st[j].it.k === 'ext')) { ignite(S, j); break; } } } return; }
      const it = s.it; if (!it) return; s.idle += dt;
      if (def.ch === 's' && it.s !== 3) { it.q += dt / (it.s === 2 ? SIDE * 1.5 : SIDE); if (it.f && it.s < 2 && it.q >= 1) { it.s = 2; it.q = 0; say(S, 'ding', x, y); } else if (it.s === 2 ? it.q >= 1 : !it.f && it.q >= BURN) burn(S, i); }
      if (def.ch === 'o' && it.in.length === 3 && it.s !== 3) { const was = it.q; it.q += dt / POT; if (was < 1 && it.q >= 1) say(S, 'ding', x, y); if (it.q >= 2.6) burn(S, i); }
      if (def.ch === '>' || def.ch === '<') { s.p += dt / 0.6; if (s.p >= 1) { const j = S.room.stAt(def.x + (def.ch === '>' ? 1 : -1), def.y); if (j >= 0 && !S.st[j].it && !S.st[j].fire) { S.st[j].it = it; S.st[j].p = 0; S.st[j].idle = 0; s.it = null; s.p = 0; } else s.p = 1; } }
    });
    for (const f of S.fly) f.t += dt; for (const f of S.fly.filter((q) => q.t >= q.T)) land(S, f); S.fly = S.fly.filter((q) => q.t < q.T);
    for (const f of S.floor) f.idle += dt; if (S.floor.length > 30) S.floor.shift();
    if (S.back.length && S.back[0] <= S.t) { S.back.shift(); S.st[S.room.d].n++; say(S, 'dirty', 0, 0); }
    stepBig(S, dt); if (L.gulls) stepGulls(S, dt, here);
    // guests
    for (const o of S.orders) o.left -= dt;
    for (const o of S.orders.filter((q) => q.left <= 0)) { S.orders.splice(S.orders.indexOf(o), 1); S.hearts--; S.missed++; S.combo = 0; say(S, 'miss', 0, 0, o.d); }
    S.nextOrder -= dt; const feastsAsked = L.banquets ? S.asked || 0 : 0;
    if (L.banquets && feastsAsked < L.banquets && S.t > L.secs * [0.12, 0.5][feastsAsked]) { S.asked = feastsAsked + 1; addOrder(S, 'paella'); }
    const small = S.orders.filter((o) => !GA.DISHES[o.d].big).length;
    if ((S.nextOrder <= 0 && small < 6 && S.left > 18) || (!small && S.left > 25 && S.nextOrder > 2)) { let sum = 0; for (const [, w] of L.menu) sum += w; let r = rnd(S) * sum, d = L.menu[0][0]; for (const [k, w] of L.menu) { if ((r -= w) < 0) { d = k; break; } } if (S.t < 4) d = L.menu[0][0]; addOrder(S, d); S.nextOrder = GA.every(S) * (0.85 + rnd(S) * 0.3); }
    if (S.hearts <= 0) end(S, 'lost', 'hearts'); else if (S.left <= 0) { S.left = 0; const why = GA.stars(S) < 1 ? 'score' : L.banquets && S.feasts < 1 ? 'feast' : ''; end(S, why ? 'lost' : 'won', why); }
  };
  function end(S, over, why) { S.over = over; S.why = why; say(S, over, 0, 0, why); }
  function burn(S, i) { const s = S.st[i], d = S.room.st[i]; s.it.s = 3; s.p = 0; if (S.room.level.fire) ignite(S, i); else say(S, 'burnt', d.x + 0.5, d.y + 0.5); }
  function ignite(S, i) { const s = S.st[i], d = S.room.st[i]; s.fire = 1; s.p = 0; if (s.it && s.it.k !== 'plate' && s.it.k !== 'stack' && s.it.k !== 'dirty') { if (d.ch === 'o') s.it.s = 3; else if (d.ch !== 's') s.it = null; else s.it.s = 3; } say(S, 'fire', d.x + 0.5, d.y + 0.5); }
  /* a gull takes what nobody looks after; it leaves when somebody comes near */
  function stepGulls(S, dt, here) {
    S.nextGull -= dt;
    if (S.nextGull <= 0 && S.gulls.length < 2) {
      const loot = []; S.st.forEach((s, i) => { if ('=b'.includes(S.room.st[i].ch) && isFood(s.it) && s.idle > 9) loot.push(['s', i, S.room.st[i].x + 0.5, S.room.st[i].y + 0.5]); }); for (const f of S.floor) if (isFood(f.it) && f.idle > 7) loot.push(['f', f.id, f.x, f.y]);
      const q = loot[Math.floor(rnd(S) * loot.length)]; if (q) { S.gulls.push({ id: S.id++, x: q[2] + 9, y: q[3] - 7, tx: q[2], ty: q[3], what: q[0] + q[1], st: 0, t: 0 }); say(S, 'gull', q[2], q[3]); S.nextGull = 13; } else S.nextGull = 2;
    }
    for (const g of S.gulls) {
      g.t += dt; const scared = g.st < 2 && dist(g.x, g.y, g.tx, g.ty) < 2.5 && here.some((c) => dist(c.x, c.y, g.tx, g.ty) < 1.7);
      if (scared) { g.st = 3; g.t = 0; say(S, 'shoo', g.x, g.y); }
      if (g.st === 0) { const d = dist(g.x, g.y, g.tx, g.ty), v = 4.2 * dt; if (d <= v) { g.x = g.tx; g.y = g.ty; g.st = 1; g.t = 0; } else { g.x += ((g.tx - g.x) / d) * v; g.y += ((g.ty - g.y) / d) * v; } }
      else if (g.st === 1 && g.t > 2) { const id = +g.what.slice(1); if (g.what[0] === 's') { if (isFood(S.st[id].it)) S.st[id].it = null; } else S.floor = S.floor.filter((f) => f.id !== id); g.st = 2; g.t = 0; say(S, 'stole', g.x, g.y); }
      else if (g.st >= 2) { g.x -= 6 * dt; g.y -= 5 * dt; }
    }
    S.gulls = S.gulls.filter((g) => g.st < 2 || g.t < 2.5);
  }
  /* the plates of the evening: some more than half the crew needs */
  GA.begin = function (S) { S.crew = S.chefs.length; S.st[S.room.D].n = 3 + Math.ceil(S.crew * 0.8); S.nextOrder = 1; };
  /* ── the state on the wire ── */
  const KS = ['bun', 'patty', 'cheese', 'lettuce', 'tomato', 'fish', 'rice', 'shrimp', 'pepper', 'soup', 'plate', 'stack', 'dirty', 'ext', 'pot'];
  const r2 = (v) => Math.round(v * 100) / 100;
  /* progress is rounded down and fire up: a friend's page must never show a thing as done before the host's kitchen says so */
  const dn = (v) => Math.floor(v * 100 + 1e-6) / 100, up = (v) => Math.ceil(v * 100 - 1e-6) / 100;
  const pi = (it) => (it ? [KS.indexOf(it.k), it.s || 0, dn(it.q || 0), it.f || 0, it.n || 0, it.in ? it.in.map((k) => KS.indexOf(k)).join('.') : ''] : 0);
  const ui = (a) => { if (!a) return null; const it = { k: KS[a[0]], s: a[1], q: a[2], f: a[3], n: a[4] }; if ('platepot'.includes(it.k)) it.in = a[5] ? a[5].split('.').map((v) => KS[+v]) : []; return it; };
  GA.pack = (S) => ({ t: r2(S.t), l: r2(S.left), h: S.hearts, s: S.score, c: S.combo, sv: S.served, ms: S.missed, fs: S.feasts, ov: S.over, wy: S.why || '', cr: S.crew, dd: S.over ? S.chefs.map((c) => [c.id, c.did]) : 0, w: [S.bridge ? 1 : 0, S.turn, S.hatch ? 1 : 0, r2(S.grace || 0)],
    st: S.st.flatMap((s, i) => (s.it || s.n || s.p || s.fire ? [[i, pi(s.it), s.n, dn(s.p), up(s.fire)]] : [])), fl: S.floor.map((f) => [f.id, r2(f.x), r2(f.y), pi(f.it)]), fy: S.fly.map((f) => [f.id, r2(f.x0), r2(f.y0), r2(f.x1), r2(f.y1), r2(f.t), r2(f.T), pi(f.it)]),
    o: S.orders.map((o) => [o.id, o.d, r2(o.left), r2(o.T)]), g: S.gulls.map((g) => [g.id, r2(g.x), r2(g.y), g.st]), b: S.big ? [r2(S.big.x), r2(S.big.y), S.big.in.map((k) => KS.indexOf(k)).join('.'), dn(S.big.q), S.big.by, S.big.home ? 1 : 0, r2(S.big.wait)] : 0,
    p: S.chefs.map((c) => [c.id, c.char, c.side, r2(c.x), r2(c.y), r2(c.a), c.mv, pi(c.hold), c.big ? 1 : 0, c.work ? 1 : 0, c.tg || '', c.ep, c.ack, c.away ? 1 : 0]), e: S.ev.slice(-10).map((e) => [e.n, e.k, r2(e.x || 0), r2(e.y || 0), e.v === undefined ? 0 : e.v, e.c || 0]) });
  /** Puts a packed state into S. Chefs get tx, ty (where they are) so that the picture can glide there; `me` keeps its own steps. */
  GA.unpack = function (S, q, me) {
    /* numbers stay numbers, whatever a stranger's page sends: some of them are written into the page */
    S.t = +q.t || 0; S.left = +q.l || 0; S.hearts = +q.h || 0; S.score = +q.s || 0; S.combo = +q.c || 0; S.served = +q.sv || 0; S.missed = +q.ms || 0; S.feasts = +q.fs || 0; S.over = q.ov === 'won' || q.ov === 'lost' ? q.ov : ''; S.why = q.wy; if (q.dd) S.did = Object.fromEntries(q.dd.map(([id, d]) => [+id, Object.fromEntries(Object.keys(d).map((k) => [k, +d[k] || 0]))])); S.crew = +q.cr || 0; S.bridge = !!q.w[0]; S.turn = q.w[1]; S.hatch = !!q.w[2]; S.grace = q.w[3];
    for (const s of S.st) { s.it = null; s.n = 0; s.p = 0; s.fire = 0; } for (const [i, it, n, p, f] of q.st) Object.assign(S.st[i], { it: ui(it), n, p, fire: f });
    S.floor = q.fl.map((f) => ({ id: f[0], x: f[1], y: f[2], it: ui(f[3]) })); S.fly = q.fy.map((f) => ({ id: f[0], x0: f[1], y0: f[2], x1: f[3], y1: f[4], t: f[5], T: f[6], it: ui(f[7]) }));
    S.orders = q.o.filter((o) => Object.hasOwn(GA.DISHES, o[1])).map((o) => ({ id: +o[0], d: o[1], left: +o[2], T: +o[3] })); S.gulls = q.g.map((g) => ({ id: g[0], x: g[1], y: g[2], st: g[3] }));
    if (q.b) S.big = { x: q.b[0], y: q.b[1], in: q.b[2] ? q.b[2].split('.').map((v) => KS[+v]) : [], q: q.b[3], by: q.b[4], home: !!q.b[5], wait: q.b[6] };
    const old = new Map(S.chefs.map((c) => [c.id, c]));
    S.chefs = q.p.map((a) => {
      const c = old.get(a[0]) || { id: a[0], x: a[3], y: a[4], a: a[5], mx: 0, my: 0, ep: 0, mv: 0, did: {} }, mine = a[0] === me;
      c.char = a[1]; c.side = a[2]; c.hold = ui(a[7]); c.big = !!a[8]; c.ack = a[12]; c.away = !!a[13]; c.tx = a[3]; c.ty = a[4];
      if (!mine) { c.ta = a[5]; c.mv = a[6]; c.work = !!a[9]; c.tg = a[10] || null; } else if (a[11] !== c.ep || c.big) { c.x = a[3]; c.y = a[4]; }
      if (mine || !old.has(a[0])) c.ep = a[11]; if (!mine && a[11] !== c.ep) { c.ep = a[11]; c.x = a[3]; c.y = a[4]; }
      return c;
    });
    S.ev = q.e.map((e) => ({ n: e[0], k: e[1], x: e[2], y: e[3], v: e[4], c: e[5] }));
  };
})(typeof window !== 'undefined' ? (window.GACoop = window.GACoop || {}) : (globalThis.GACoop = globalThis.GACoop || {}));
