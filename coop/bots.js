/* TEAM KITCHEN: computer chefs. They use the same two buttons and the same walk as a person, see only the state, and take the
   most useful job on their side. The tests play every room with crews of two to eight of them. `pace`: seconds a chef takes to
   think between two jobs. */
(function (GA) {
  'use strict';
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  GA.Bots = function (S, pace) {
    const R = S.room, W = R.w, H = R.h, comp = new Int8Array(W * H).fill(-1); let comps = 0;
    for (let i = 0; i < W * H; i++) { // the sides: floor that hangs together with every way shut
      if (comp[i] >= 0 || !'.123'.includes(R.ch(i % W, Math.floor(i / W)))) continue; const todo = [i]; comp[i] = comps;
      while (todo.length) { const j = todo.pop(); for (const [dx, dy] of D4) { const x = (j % W) + dx, y = Math.floor(j / W) + dy, k = y * W + x; if (comp[k] === -1 && '.123'.includes(R.ch(x, y))) { comp[k] = comps; todo.push(k); } } }
      comps++;
    }
    const compAt = (x, y) => { const c = comp[Math.floor(y) * W + Math.floor(x)]; return c === undefined ? -1 : c; };
    const sidesOf = R.st.map((s) => [...new Set(D4.map(([dx, dy]) => compAt(s.x + dx, s.y + dy)).filter((c) => c >= 0))]);
    const has = (ch, c) => R.st.some((s, i) => s.ch === ch && sidesOf[i].includes(c)), homeOf = (ch) => { for (let c = 0; c < comps; c++) if (has(ch, c)) return c; return 0; };
    const place = { chop: homeOf('b'), grill: homeOf('s'), pot: homeOf('o'), pan: homeOf('G'), build: homeOf('D'), serve: homeOf('X'), wash: homeOf('W'), shelf: homeOf('D') };
    const gate = R.st.map((s) => s.ch === '=' && ((R.stAt(s.x - 1, s.y) >= 0 && R.ch(s.x - 1, s.y) === '>') || R.ch(s.x + 1, s.y) === '<')); // where a belt ends: keep it clear
    const chopOk = (c) => has('b', c); const brains = new Map(); let field = {}; const jobs = new Set();
    /* steps to a tile, over what is open now */
    function steps(tx, ty) {
      const key = tx + ',' + ty; if (field[key]) return field[key]; const f = new Int16Array(W * H).fill(-1), q = [ty * W + tx]; f[q[0]] = 0;
      for (let i = 0; i < q.length; i++) for (const [dx, dy] of D4) { const x = (q[i] % W) + dx, y = Math.floor(q[i] / W) + dy, k = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || f[k] !== -1 || !GA.walkable(S, x, y)) continue; f[k] = f[q[i]] + 1; q.push(k); }
      return (field[key] = f);
    }
    const stands = (i) => D4.map(([dx, dy]) => [R.st[i].x + dx, R.st[i].y + dy]).filter(([x, y]) => GA.walkable(S, x, y));
    const far = (c, i) => { let b = 999; for (const [x, y] of stands(i)) { const d = steps(x, y)[Math.floor(c.y) * W + Math.floor(c.x)]; if (d >= 0 && d < b) b = d; } return b; };
    function walk(c, tx, ty, near) { // one step toward the middle of a tile; true when there
      const X = tx + 0.5, Y = ty + 0.5, d = dist(c.x, c.y, X, Y); if (d < (near || 0.22)) return [0, 0, true];
      const f = steps(tx, ty), cx = Math.floor(c.x), cy = Math.floor(c.y), here = f[cy * W + cx]; if (here === 0 || here === -1) return [(X - c.x) / d, (Y - c.y) / d, false];
      let b = null; for (const [dx, dy] of D4) { const v = f[(cy + dy) * W + cx + dx]; if (v >= 0 && v < here && GA.walkable(S, cx + dx, cy + dy)) { b = [cx + dx + 0.5, cy + dy + 0.5]; if (Math.abs(dx * (X - c.x)) + Math.abs(dy * (Y - c.y)) > 0.4) break; } }
      if (!b) return [0, 0, false]; const l = Math.max(0.01, dist(c.x, c.y, b[0], b[1])); return [(b[0] - c.x) / l, (b[1] - c.y) / l, false];
    }
    /* what the crew still needs, and where it is on its way */
    function need() {
      const want = {}, got = {}, add = (o, k, n) => { o[k] = (o[k] || 0) + (n === undefined ? 1 : n); }, plates = [];
      const seePlate = (it) => { if (it && it.k === 'plate') plates.push(it); };
      const see = (it) => { if (!it) return; if (it.k === 'plate') seePlate(it); else if (it.k === 'pot') { if (it.s !== 3) for (const k of it.in) add(got, k); } else if (it.s !== 3) add(got, it.k); };
      S.st.forEach((s) => see(s.it)); S.chefs.forEach((c) => see(c.hold)); S.floor.forEach((f) => see(f.it)); S.fly.forEach((f) => see(f.it));
      const small = S.orders.filter((o) => !GA.DISHES[o.d].big).slice(0, Math.max(2, Math.ceil(S.crew * 0.7) + 1)), used = new Set(), plan = []; let pots = S.st.filter((s) => s.it && s.it.k === 'pot' && s.it.s !== 3).length;
      for (const o of small) {
        const on = GA.DISHES[o.d].on.slice(); let best = null; for (const p of plates) if (!used.has(p) && p.in.length && p.in.every((k) => on.includes(k)) && (!best || p.in.length > best.in.length)) best = p;
        if (!best) best = plates.find((p) => !used.has(p) && !p.in.length) || null; if (best) used.add(best); const miss = on.filter((k) => !best || !best.in.includes(k)); plan.push({ o, plate: best, miss });
        for (const k of miss) if (k === 'soup') { if (pots > 0) pots--; else add(want, 'tomato', 3); } else add(want, k);
      }
      const potTom = S.st.reduce((n, s) => n + (s.it && s.it.k === 'pot' && s.it.s !== 3 && s.it.in.length < 3 ? 3 : 0), 0); add(want, 'tomato', potTom);
      const big = S.big && S.orders.some((o) => GA.DISHES[o.d].big) && S.big.home && !S.big.wait; if (big) { const miss = GA.DISHES.paella.on.slice(); for (const k of S.big.in) miss.splice(miss.indexOf(k), 1); for (const k of miss) add(want, k); }
      return { want, got, plan, big, plates };
    }
    const next = (it) => { // what happens to a thing next
      const f = GA.FOOD[it.k]; if (it.s === 3) return 'bin'; if (it.k === 'dirty') return 'wash'; if (it.k === 'stack') return 'shelf'; if (it.k === 'ext') return 'ext';
      if (it.k === 'plate') { const full = S.orders.some((o) => GA.DISHES[o.d].on.length === it.in.length && GA.DISHES[o.d].on.every((k) => it.in.includes(k))); return full ? 'serve' : it.in.length ? 'build' : 'empty'; }
      if (GA.canChop(it)) return 'chop'; if (GA.canGrill(it)) return 'grill'; if (f.pan) return 'pan'; if (it.k === 'tomato' && S.wantTom) return 'pot'; return 'build';
    };
    const sideFor = (stage, c) => (stage === 'chop' ? (chopOk(c) ? c : place.chop) : stage === 'empty' ? place.build : stage === 'bin' || stage === 'ext' ? c : place[stage]);
    const taken = (tg) => jobs.has(tg);
    function free(c, chs, side, minD) { // the nearest empty station of these kinds on a side
      let b = -1, bd = 999; R.st.forEach((s, i) => { if (!chs.includes(s.ch) || gate[i] || S.st[i].it || S.st[i].fire || taken('s' + i) || !sidesOf[i].includes(side)) return; const d = far(c, i) + (sidesOf[i].length > 1 ? (minD || 0) : 0); if (d < bd) { bd = d; b = i; } }); return b;
    }
    function handover(c, side, to, it) { // toward another side: a shared counter, a belt, a throw
      if (Math.abs(to - side) > 1) to = side + Math.sign(to - side);
      let i = -1, bd = 999; R.st.forEach((s, k) => { if (S.st[k].it || S.st[k].fire || taken('s' + k)) return; const belt = (s.ch === '>' && to > side) || (s.ch === '<' && to < side); if (!(s.ch === '=' && sidesOf[k].includes(side) && sidesOf[k].includes(to)) && !(belt && sidesOf[k].includes(side) && !(R.stAt(s.x + (s.ch === '>' ? -1 : 1), s.y) >= 0 && R.st[R.stAt(s.x + (s.ch === '>' ? -1 : 1), s.y)].ch === s.ch))) return; const d = far(c, k); if (d < bd) { bd = d; i = k; } });
      if (i >= 0 && bd < 900) return { tg: 's' + i, kind: 'g' };
      if (GA.FOOD[it.k] && S.room.level.map.some((r) => r.includes('~'))) { // over the water, at a free counter on the far side
        let b = null, d0 = 999; for (let y = 1; y < H - 1; y++) { const dir = to > side ? 1 : -1; let x = dir > 0 ? W - 1 : 0; for (let q = dir > 0 ? 0 : W - 1; q >= 0 && q < W; q += dir) if (R.ch(q, y) === '~') { x = q - dir; break; } let X = x; const own = R.stAt(X, y); if (own >= 0) X -= dir; if (compAt(X, y) !== side) continue; let over = x + dir; while (R.ch(over, y) === '~') over += dir; const j = R.stAt(over, y); if (j < 0 || R.st[j].ch !== '=' || S.st[j].it || taken('t' + j)) continue; const d = steps(X, y)[Math.floor(c.y) * W + Math.floor(c.x)]; if (d >= 0 && d < d0) { d0 = d; b = { tg: 't' + j, kind: 'throw', at: [X, y], a: dir > 0 ? 0 : Math.PI }; } }
        if (b) return b;
      }
      return !GA.FOOD[it.k] && R.level.map.some((q) => q.includes('g')) ? { cross: to } : null;
    }
    function cross(c, to) { // walk over a bridge or a walkway
      const chs = R.level.turns ? (Math.max(to, compAt(c.x, c.y)) === 1 ? 'A' : 'Z') : 'g'; let b = null, bd = 999;
      const side = compAt(c.x, c.y); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (R.ch(x, y) !== chs) continue; for (const [dx, dy] of D4) if (compAt(x + dx, y + dy) === (side < 0 ? to : side)) { const d = dist(c.x, c.y, x + dx, y + dy) + Math.abs(y - c.y) * 0.1; if (d < bd) { bd = d; b = { at: [x + dx, y + dy] }; } } }
      const goal = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (compAt(x, y) === to) goal.push([x, y]);
      goal.sort((p, q) => dist(c.x, c.y, p[0], p[1]) - dist(c.x, c.y, q[0], q[1])); return { cross: to, wait: b && b.at, goal: goal[0] };
    }
    function holding(c, side, N) {
      const it = c.hold, stage = next(it); let to = sideFor(stage, side);
      if (stage === 'build' && side !== to && N.plan.some((p) => p.plate)) { const own = R.st.findIndex((s, i) => S.st[i].it && S.st[i].it.k === 'plate' && sidesOf[i].includes(side) && !taken('s' + i) && GA.ready(it) && GA.plateTakes(S, S.st[i].it, it.k) && N.plan.some((p) => p.plate === S.st[i].it && p.miss.includes(it.k))); if (own >= 0) return { tg: 's' + own, kind: 'g' }; }
      if (stage === 'chop' && it.k === 'tomato' && R.level.id === 'harbour') to = side;
      if (side !== to) { const h = handover(c, side, to, it); if (!h) { const t = side + Math.sign(to - side), ways = R.level.map.some((q) => /[gAZ]/.test(q)), n = (k) => S.chefs.filter((q) => compAt(q.x, q.y) === k).length + [...brains.values()].filter((q) => q.job && q.job.cross === k).length; return ways && (stage === 'serve' ? c.hold.k === 'plate' : !n(t)) ? cross(c, t) : { idle: 0.6, park: true }; } if (h.cross === undefined) return h; return cross(c, h.cross); }
      const go = (i) => (i >= 0 ? { tg: 's' + i, kind: 'g' } : null), one = (ch) => { let b = -1, bd = 999; R.st.forEach((s, i) => { if (s.ch === ch && sidesOf[i].includes(side) && !S.st[i].fire) { const d = far(c, i); if (d < bd) { bd = d; b = i; } } }); return b; };
      const park = () => ({ ...(go(free(c, '=', side, 6)) || go(free(c, 'b', side)) || { tg: null, kind: 'g' }), park: true });
      if (stage === 'bin') return go(one('x')); if (stage === 'chop') return go(free(c, 'b', side)) || park(); if (stage === 'grill') return go(free(c, 's', side)) || park();
      if (stage === 'wash') return go(one('W')); if (stage === 'shelf') return go(one('D'));
      if (stage === 'serve') return go(one('X')); if (stage === 'ext') { const f = S.st.findIndex((s, i) => s.fire && far(c, i) < 900); return f >= 0 ? { tg: 's' + f, kind: 'hold' } : park(); }
      if (stage === 'pan') return GA.panTakes(S, it) ? go(R.G) : park();
      if (stage === 'pot') { let b = -1; R.st.forEach((s, i) => { if (s.ch === 'o' && !S.st[i].fire && (!S.st[i].it || (S.st[i].it.in.length < 3 && S.st[i].it.s !== 3))) if (b < 0 || (S.st[i].it ? S.st[i].it.in.length : 0) > (S.st[b].it ? S.st[b].it.in.length : 0)) b = i; }); return go(b) || park(); }
      if (it.k === 'plate') { // carry it to what is ready, or put it down
        const mine = N.plan.find((p) => p.plate === it); if (mine) { let b = null, bd = 999; R.st.forEach((s, i) => { const o = S.st[i]; if (!o.it || taken('s' + i) || o.fire || far(c, i) > 900) return; if ((s.ch === 'o' && mine.miss.includes('soup') && o.it.k === 'pot' && o.it.q >= 0.75 && o.it.s !== 3) || (GA.ready(o.it) && mine.miss.includes(o.it.k))) { const d = far(c, i) - (s.ch === 'o' || s.ch === 's' ? 6 : 0); if (d < bd) { bd = d; b = { tg: 's' + i, kind: 'g' }; } } }); if (b) return b; } return park();
      }
      // something ready: onto a plate that waits for it
      const p = N.plan.find((q) => q.plate && q.miss.includes(it.k) && S.st.some((s, i) => s.it === q.plate && !taken('s' + i) && far(c, i) < 900)); if (p) return go(S.st.findIndex((s) => s.it === p.plate)); if (!S.floor.length && S.st[R.D].n && N.plan.some((q) => !q.plate)) return go(R.D); return park();
    }
    /* is there a use for it now? then it is worth picking up */
    const useful = (c, side, N, it) => { c.hold = it; const h = holding(c, side, N); c.hold = null; return h && !h.park; };
    function empty(c, side, N) {
      const list = [], add = (v, tg, kind, extra) => { if (taken(tg)) return; const d = tg[0] === 's' ? far(c, +tg.slice(1)) : tg[0] === 'f' ? (() => { const f = S.floor.find((q) => q.id === +tg.slice(1)); const k = f ? steps(Math.floor(f.x), Math.floor(f.y))[Math.floor(c.y) * W + Math.floor(c.x)] : -1; return k < 0 ? 999 : k; })() : 4; if (d < 900) list.push({ tg, kind, v: v - d * 0.6, ...extra }); };
      const more = (k) => (N.want[k] || 0) - (N.got[k] || 0);
      S.st.forEach((s, i) => {
        const ch = R.st[i].ch, it = s.it;
        if (s.fire) { const e = S.st.findIndex((q, j) => q.it && q.it.k === 'ext' && far(c, j) < 900); if (e >= 0 && far(c, i) < 900 && !S.chefs.some((q) => q.hold && q.hold.k === 'ext')) add(60, 's' + e, 'g'); return; }
        if (ch === 's' && it) { if (it.s === 3) add(30, 's' + i, 'g'); else if (!it.f && it.q > 0.2) add(40 + it.q * 10, 's' + i, 'flip'); else if (it.s === 2 && (useful(c, side, N, it) || it.q > 0.5)) add(44, 's' + i, 'g'); return; }
        if (ch === 'b' && it && GA.canChop(it)) return add(34, 's' + i, 'chop');
        if (ch === 'o' && it && it.s === 3) return add(20, 's' + i, 'hold'); if (ch === 'o') return;
        if (ch === 'W' && s.n) return add(20 + s.n * 3 + (S.st[R.D].n < 2 ? 12 : 0), 's' + i, 'wash'); if (ch === 'w' && s.n && (s.n >= 2 || S.st[R.D].n < 2)) return add(24 + (S.st[R.D].n < 2 ? 16 : 0), 's' + i, 'g'); if (ch === 'd' && i === R.d && s.n && (s.n >= 2 || S.st[R.D].n < 3)) return add(26 + (S.st[R.D].n < 2 ? 12 : 0), 's' + i, 'g');
        if (ch === 'G') { if (N.big && GA.panFull(S) && S.big.q < 1) list.push({ tg: 's' + i, kind: 'stir', v: 58, many: 2 }); else if (N.big && S.big.q >= 1) list.push({ tg: 's' + i, kind: 'lift', v: 70, many: 2 }); return; }
        if (ch === 'D') { const open = N.plan.filter((p) => !p.plate).length; if (open && s.n) add(27, 's' + i, 'g'); return; }
        if (!it || it.k === 'ext') return; if (gate[i] && it.k === 'plate') return add(46, 's' + i, 'g'); if ('<>'.includes(ch) && R.stAt(R.st[i].x + (ch === '>' ? 1 : -1), R.st[i].y) >= 0) return;
        const stage = next(it), to = sideFor(stage, side); if (stage === 'serve') return add(50, 's' + i, 'g'); if (stage === 'bin') return add(8, 's' + i, 'g');
        if (it.k === 'plate') { const p = N.plan.find((q) => q.plate === it); if (p && (p.miss.includes('soup') || !p.miss.length) && S.st.some((q, j) => R.st[j].ch === 'o' && q.it && q.it.q >= 0.75 && q.it.s !== 3 && far(c, j) < 900)) add(45, 's' + i, 'g'); if (stage === 'empty' && side !== place.build) add(18, 's' + i, 'g'); return; }
        if (sidesOf[i].length > 1 && to !== side) return;
        if (useful(c, side, N, it)) add(36, 's' + i, 'g');
      });
      for (const f of S.floor) if (f.it.k === 'dirty' || f.it.k === 'stack' || f.it.k === 'ext' || useful(c, side, N, f.it)) add(f.it.k === 'dirty' || f.it.k === 'stack' ? 30 : 25, 'f' + f.id, 'g');
      for (const k of Object.keys(N.want)) if (more(k) > 0) R.st.forEach((s, i) => { if (GA.CRATES[s.ch] === k && sidesOf[i].includes(side) && useful(c, side, N, { k, s: 0 })) list.push({ tg: 's' + i, kind: 'g', v: 22 + Math.min(4, more(k)) - far(c, i) * 0.6, crate: k }); });
      if (S.big && S.big.by.length < GA.hands(S) && S.big.by.length) list.push({ tg: S.big.home ? 's' + R.G : 'B', kind: 'lift', v: 90, many: 2 });
      return list.filter((j) => !j.many || [...brains.values()].filter((b) => b.job && b.job.tg === j.tg && b.job.kind === j.kind).length < j.many).sort((a, b) => b.v - a.v)[0] || null;
    }
    /** What this chef does now: { mx, my, a, work, act: ['g', 's3'] or null }. */
    this.think = function (c, dt) {
      field = {}; let b = brains.get(c.id); if (!b) brains.set(c.id, (b = { wait: 0, job: null, t: 0 })); const out = { mx: 0, my: 0, work: false, tg: null, act: null };
      const side0 = compAt(c.x, c.y), side = side0 < 0 ? b.side || 0 : side0; b.side = side; b.wait -= dt; b.t += dt; jobs.clear(); for (const [id, q] of brains) if (id !== c.id && q.job && q.job.tg && !q.job.many && !q.job.crate) jobs.add(q.job.tg);
      if (c.big) { // carry the big pan to the pass, over the walkway when it opens
        if (!S.big.home || S.big.by.length >= GA.hands(S)) { let bx = null, bd = 999; R.st.forEach((s) => { if (s.ch !== 'X') return; const d = dist(s.x, s.y, S.big.x, S.big.y); if (d < bd) { bd = d; bx = s; } }); const tx = bx.x - 1, ty = bx.y, open = steps(tx, ty)[Math.floor(S.big.y) * W + Math.floor(S.big.x)] >= 0; if (S.big.home) { out.mx = 1; return out; } const cl = GA.LEVELS[S.li].turns, left = cl ? cl - (S.t % cl) : 99; const at = compAt(S.big.x, S.big.y), cx = open && (at !== place.pan || left > 6) ? [tx, ty] : [20, 7]; const w = walk({ x: S.big.x, y: S.big.y }, cx[0], cx[1], 0.4); out.mx = w[0]; out.my = w[1]; } return out;
      }
      const j0 = b.job; if (j0 && b.t > 9 + (j0.kind === 'lift' || j0.kind === 'stir' || j0.kind === 'lever' ? 14 : 0)) b.job = null;
      if (!b.job && b.wait <= 0) {
        const N = need(); let pots = 0; S.st.forEach((s, i) => { if (R.st[i].ch === 'o' && s.it && s.it.s !== 3 && s.it.in.length < 3) pots += 3 - s.it.in.length; }); const soups = N.plan.filter((p) => p.miss.includes('soup')).length - S.st.filter((s) => s.it && s.it.k === 'pot' && s.it.s !== 3).length; S.wantTom = pots > 0 || soups > 0;
        const lever = !R.level.turns && [...brains.entries()].some(([id, q]) => id !== c.id && q.job && q.job.cross !== undefined); let job = null;
        if (c.hold) job = holding(c, side, N); else job = empty(c, side, N);
        const crowd = S.chefs.filter((q) => compAt(q.x, q.y) === side).length, away = S.chefs.length - crowd;
        if (lever && !(job && job.cross !== undefined) && ![...brains.values()].some((q) => q.job && q.job.kind === 'lever') ) { let i = -1; R.st.forEach((s, k) => { if (s.ch === 'l' && sidesOf[k].includes(side)) i = k; }); if (c.hold && c.hold.k !== 'ext') { const p = free(c, '=b', side); job = p >= 0 ? { tg: 's' + p, kind: 'g' } : { tg: null, kind: 'g' }; } else if (i >= 0) job = { tg: 's' + i, kind: 'lever' }; }
        else if (!job && !c.hold && (crowd > 1 || S.crew <= 2) && comps > 1 && !(away && S.crew <= 2 && !R.level.turns)) { // nothing to do here: go where hands are missing
          let to = -1, m = 99; for (let k = 0; k < comps; k++) { if (Math.abs(k - side) !== 1) continue; const n = S.chefs.filter((q) => compAt(q.x, q.y) === k).length + [...brains.values()].filter((q) => q.job && q.job.cross === k).length; if (n < m) { m = n; to = k; } } if (to >= 0 && (m < crowd - 1 || (S.crew <= 3 && m < crowd)) && R.level.map.some((r) => /[gAZ]/.test(r))) job = cross(c, to);
        }
        b.job = job; b.t = 0; if (!job) b.wait = 0.3;
      }
      const j = b.job; if (j && j.idle) { if (b.t > j.idle) b.job = null; return out; } if (!j) return out; const done = (w) => { b.job = null; b.wait = (w === undefined ? pace : w) * (0.7 + Math.random() * 0.6); };
      if (j.cross !== undefined) {
        if (side0 === j.cross) { done(0); return out; } const g = steps(j.goal[0], j.goal[1])[Math.floor(c.y) * W + Math.floor(c.x)]; const T = R.level.turns, left = T ? T - (S.t % T) : 99;
        const w = g >= 0 && (side0 < 0 || left > 2.5) ? walk(c, j.goal[0], j.goal[1]) : j.wait ? walk(c, j.wait[0], j.wait[1]) : [0, 0]; out.mx = w[0]; out.my = w[1]; if (b.t > (T ? 60 : 25)) done(); else if (b.t > 8.9 && b.t < 9.1) b.t = b.t; return out;
      }
      if (j.kind === 'throw') { const w = walk(c, j.at[0], j.at[1], 0.2); out.mx = w[0]; out.my = w[1]; if (w[2]) { c.a = j.a; if (c.hold) out.act = ['w', null]; done(); } return out; }
      if (j.tg === null) { if (c.hold) { out.act = ['g', null]; c.a += 1; } done(1); return out; }
      if (j.tg[0] === 'f') { const f = S.floor.find((q) => q.id === +j.tg.slice(1)); if (!f || c.hold) { done(0); return out; } const w = walk(c, Math.floor(f.x), Math.floor(f.y), 0.6); out.mx = w[0]; out.my = w[1]; if (w[2] || dist(c.x, c.y, f.x, f.y) < 0.7) { out.act = ['g', j.tg]; done(); } return out; }
      if (j.tg === 'B') { const w = walk(c, Math.floor(S.big.x), Math.floor(S.big.y), 1.2); out.mx = w[0]; out.my = w[1]; if (dist(c.x, c.y, S.big.x, S.big.y) < 1.4) { out.act = ['g', 'B']; done(); } return out; }
      const i = +j.tg.slice(1), s = S.st[i], def = R.st[i]; let at = null, bd = 999; for (const [x, y] of stands(i)) { const d = steps(x, y)[Math.floor(c.y) * W + Math.floor(c.x)]; const busy = S.chefs.some((q) => q !== c && Math.floor(q.x) === x && Math.floor(q.y) === y) ? 1.5 : 0; if (d >= 0 && d + busy < bd) { bd = d + busy; at = [x, y]; } }
      if (!at) { done(); return out; } const w = walk(c, at[0], at[1], 0.3); if (!w[2]) { out.mx = w[0]; out.my = w[1]; return out; }
      c.a = Math.atan2(def.y + 0.5 - c.y, def.x + 0.5 - c.x); out.tg = j.tg;
      if (j.kind === 'g') { out.act = ['g', j.tg]; done(); } else if (j.kind === 'lift') { out.act = ['g', j.tg]; done(1); }
      else if (j.kind === 'flip') { if (!s.it || s.it.f || s.it.s >= 2) done(0); else if (s.it.q >= 0.5) { out.act = ['w', j.tg]; done(); } }
      else if (j.kind === 'chop') { if (GA.canChop(s.it) && !c.hold) out.work = true; else { out.work = false; done(0); } }
      else if (j.kind === 'wash') { if (s.n && !c.hold) out.work = true; else done(0); } else if (j.kind === 'stir') { if (S.big.home && GA.panFull(S) && S.big.q < 1) out.work = true; else done(0); }
      else if (j.kind === 'hold') { if (s.fire || (s.it && s.it.s === 3 && def.ch === 'o')) out.work = true; else done(0); }
      else if (j.kind === 'lever') { out.work = true; if (![...brains.values()].some((q) => q.job && q.job.cross !== undefined)) done(0); }
      return out;
    };
    /** One step of a crew of computer chefs. */
    this.step = function (dt, only) { for (const c of S.chefs) { if (only && !only(c)) continue; const o = this.think(c, dt); GA.moveChef(S, c, o.mx, o.my, dt); c.work = o.work; c.tg = o.tg; if (o.act) { c.tg = o.act[1]; GA.act(S, c, o.act[0], o.act[1]); } } };
    this.brains = brains;
  };
})(typeof window !== 'undefined' ? (window.GACoop = window.GACoop || {}) : (globalThis.GACoop = globalThis.GACoop || {}));
