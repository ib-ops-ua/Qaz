// Records reference games played by web/engine.js. tests/parity.gd replays
// the same actions with src/engine.gd and must reach identical digests.
// Run: node tests/parity.js            (check against the stored fixture)
//      node tests/parity.js --write    (re-record after a rule change)
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('../web/engine.js');
const levels = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/levels.json'), 'utf8')).levels;

function events(steps) { let n = 0; for (const s of steps) n += s.ev ? s.ev.length : (s.moves ? s.moves.length : 0) + (s.spawns ? s.spawns.length : 0); return n; }

// Extra boards that exercise every obstacle regardless of the level list.
const extra = [
  { grid: ['#.......#', '..o...O..', '..i.T.I..', '.........', '.Q.....o.', '...i.i...', '..b...b..', '.........', '#.......#'],
    honey: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '1.......1', '.........'],
    colors: 5, goals: [{ t: E.G_SHELL }, { t: E.G_CARAMEL }, { t: E.G_HONEY }, { t: E.G_BOIL, n: 3 }] },
  { grid: ['..Z....', '.i...i.', '..T.T..', '.......', 'oO...Qo', '.......', '.......'],
    honey: ['.......', '.......', '.......', '.......', '.......', '...1...', '..111..'],
    colors: 4, goals: [{ t: E.G_HONEY }, { t: E.G_BOIL, n: 4 }, { t: 2, n: 30 }] }
];

const games = [];
const plan = [1, 2, 4, 5, 6, 8, 9, 13, 15, 24, 33, 47, 60, 78, 99].map(id => ({ id, lv: levels[id - 1] }))
  .concat(extra.map((lv, k) => ({ id: 0, level: lv, lv })));
for (const p of plan) {
  const id = p.id;
  for (const seed of [11, 22]) {
    const lv = Object.assign({}, p.lv, { moves: 40 });
    const st = E.create(lv, seed);
    const game = { id, seed, start: E.digest(st), actions: [] };
    if (p.level) game.level = p.level;
    for (let k = 0; k < 24 && st.moves > 0 && !E.won(st); k++) {
      let act, r;
      const power = st.item.findIndex((v, i) => st.exists[i] && E.isPower(v));
      if (k === 5) act = ['tool', 1, Math.floor(st.n / 2)];
      else if (k === 9) { const b = st.basket.findIndex(v => v > 0); act = ['tool', 0, b >= 0 ? b : 0]; }
      else if (k === 15) { const t = st.item.findIndex(v => v === E.SAMOVAR || E.isShell(v)); act = ['tool', 0, t >= 0 ? t : 0]; }
      else if (k === 12) act = ['tool', 3, 0];
      else if (power >= 0 && k % 3 === 2) act = ['tap', power];
      else { const m = E.findMove(st); if (!m) break; act = ['swap', m[0], m[1]]; }
      if (act[0] === 'tool') r = E.tool(st, act[1], act[2]);
      else if (act[0] === 'tap') r = E.tap(st, act[1]);
      else r = E.swap(st, act[1], act[2]);
      game.actions.push({ act, ok: r.ok, steps: r.steps.length, events: events(r.steps), digest: E.digest(st), move: E.findMove(st) });
    }
    if (E.won(st)) { const c = E.celebrate(st); game.celebrate = { steps: c.steps.length, digest: E.digest(st) }; }
    games.push(game);
  }
}
const file = path.join(__dirname, 'fixtures/parity.json');
const text = JSON.stringify({ games }, null, 0);
if (process.argv.includes('--write')) { fs.writeFileSync(file, text + '\n'); console.log('PASS parity fixture written', games.length); }
else {
  const old = fs.readFileSync(file, 'utf8').trim();
  if (old !== text) { console.error('FAIL parity: rules changed; re-record with --write and rerun tests/parity.gd'); process.exit(1); }
  console.log('PASS parity fixture matches', games.length);
}
