// node tools/coop-play.cjs [level 0-2 | all] [seeds] [pace]: crews of 2 to 8 computer chefs play the rooms, and one chef alone tries.
require('../coop/levels.js'); require('../coop/sim.js'); require('../coop/bots.js'); const G = globalThis.GACoop;
const which = process.argv[2] ?? 'all', seeds = +(process.argv[3] ?? 4), pace = +(process.argv[4] ?? 0.35), log = process.argv.includes('--log');
for (let li = 0; li < 3; li++) { if (which !== 'all' && +which !== li) continue;
  for (let n = 1; n <= 8; n++) { const rows = [];
    for (let s = 1; s <= seeds; s++) { const S = G.newState(li, s * 7919); for (let i = 0; i < n; i++) G.addChef(S, i + 1, i, i); G.begin(S); const B = new G.Bots(S, pace); let last = 0;
      for (let k = 0; k < 30 * 400 && !S.over; k++) { B.step(1 / 30); G.step(S, 1 / 30); if (log && s === 1 && +process.argv[5] === n) { for (const e of S.ev) if (e.n > last) { last = e.n; console.log(S.t.toFixed(1), e.k, e.v ?? '', e.c ?? '', e.x?.toFixed?.(0), e.y?.toFixed?.(0)); } } }
      rows.push([S.score, S.served, S.missed, S.feasts, S.hearts, S.over + (S.why ? ':' + S.why : ''), S.t]); }
    const m = (k) => (rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(1); console.log(G.LEVELS[li].id.padEnd(8), 'crew', n, 'score', m(0).padStart(6), 'served', m(1).padStart(5), 'missed', m(2), 'feasts', m(3), 'secs', m(6), '|', rows.map((r) => r[5]).join(' '));
  } }
