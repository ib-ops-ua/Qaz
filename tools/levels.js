// Builds data/levels.json: 15 hand-made levels that introduce one idea at a
// time, four more hand-made levels that bring in caramel (22), nut shells
// (32), honey (42) and the samovar (52), and generated levels around them.
// Every 5th level from 15 on is hard and every 10th from 20 on is very hard.
// Run: node tools/levels.js   (then node tools/tune.js to fit move counts)
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('../web/engine.js');

const B = E.G_BASKET, C = E.G_CREAM, J = E.G_JAR, K = E.G_CARAMEL, S = E.G_SHELL, H = E.G_HONEY, T = E.G_BOIL;
const hand = [
  { // 1 — match beside baskets
    moves: 20, colors: 4,
    grid: ['.......', '.......', '.......', '.......', '.......', 'bbbbbbb', 'bbbbbbb', 'bbbbbbb'],
    goals: [{ t: B }],
    tutorial: { kind: 'basket', text: 'tut.1' }
  },
  { // 2 — four in a row
    moves: 20, colors: 4,
    grid: ['.......', '.......', '.......', '...m...', '.ssusc.', '...s...', 'bbbbbbb', 'bbbbbbb', 'bbbbbbb'],
    goals: [{ t: B }],
    tutorial: { move: [38, 31], text: 'tut.2' }
  },
  { // 3 — square makes a plane
    moves: 22, colors: 4,
    grid: ['.......', '.......', '..cm...', '.ullm..', '.clul..', '..mc...', 'bbbbbbb', 'BbbbbbB', 'BBbbbBB'],
    goals: [{ t: B }],
    tutorial: { move: [32, 31], text: 'tut.3' }
  },
  { // 4 — cream
    moves: 22, colors: 5,
    grid: ['.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    cream: ['.......', '.11.11.', '1122211', '1122211', '.11211.', '..111..', '...1...', '.......'],
    goals: [{ t: C }],
    tutorial: { kind: 'cream', text: 'tut.4' }
  },
  { // 5 — shaped board, mixer
    moves: 26, colors: 5,
    grid: ['...#...', '...#...', '..m....', '..m....', '.mumm..', '..c....', '...#...', '...#...'],
    cream: ['111.111', '111.111', '1111111', '1111111', '1111111', '1111111', '111.111', '111.111'],
    goals: [{ t: C }],
    tutorial: { move: [29, 30], text: 'tut.5' }
  },
  { // 6 — combine bonuses
    moves: 30, colors: 5,
    grid: ['...##...', '...##...', '...##...', '.HV##...', '...##...', '...##...', '...##...', '...##...'],
    cream: ['111..111', '111..111', '111..111', '111..111', '111..111', '111..111', '111..111', '111..111'],
    goals: [{ t: C }],
    tutorial: { move: [25, 26], text: 'tut.6' }
  },
  { // 7 — start boosters
    moves: 26, colors: 5,
    grid: ['........', '........', '........', 'bb....bb', 'bb....bb', '........', '...bb...', '...bb...'],
    cream: ['11111111', '11111111', '11111111', '........', '........', '........', '........', '........'],
    goals: [{ t: B }, { t: C }],
    unlock: 'boost', tutorial: { kind: 'boost', text: 'tut.7' }
  },
  { // 8 — spoon, funnel
    moves: 28, colors: 5,
    grid: ['........', '........', '........', 'bbbbbbbb', '#bbbbbb#', '##bbbb##', '###bb###', '###bb###'],
    cream: ['........', '11111111', '11111111', '........', '........', '........', '........', '........'],
    goals: [{ t: B }, { t: C }],
    unlock: 'spoon', tutorial: { kind: 'spoon', text: 'tut.8' }
  },
  { // 9 — jars
    moves: 22, colors: 5, jars: 2,
    grid: ['...J...', '.......', '.......', '.......', '.bb.bb.', '.......', '.......', 'b.....b'],
    goals: [{ t: J }, { t: B }],
    tutorial: { kind: 'jar', text: 'tut.9' }
  },
  { // 10 — basket wall with double layer
    moves: 30, colors: 5,
    grid: ['...bb...', '...bb...', '...bb...', '...bb...', '...BB...', '...bb...', '...bb...', '...bb...', '...bb...'],
    cream: ['........', '........', '........', '........', '111..111', '111..111', '111..111', '111..111', '111..111'],
    goals: [{ t: B }, { t: C }],
    tutorial: { kind: 'text', text: 'tut.10' }
  },
  { // 11 — fruit order
    moves: 24, colors: 5,
    grid: ['#......#', '........', '........', '........', '........', '........', '........', '#......#'],
    goals: [{ t: 0, n: 36 }, { t: 1, n: 36 }],
    unlock: 'wheel', tutorial: { kind: 'text', text: 'tut.11' }
  },
  { // 12 — double cream
    moves: 28, colors: 5,
    grid: ['........', '........', '..bbbb..', '........', '........', '..bbbb..', '........', '........'],
    cream: ['........', '.222222.', '.2....2.', '.222222.', '.222222.', '.2....2.', '.222222.', '........'],
    goals: [{ t: C }, { t: B }],
    tutorial: { kind: 'text', text: 'tut.12' }
  },
  { // 13 — jars through a maze
    moves: 30, colors: 5, jars: 2, jarMax: 2,
    grid: ['J......J', '........', 'bb....bb', '........', '..bbbb..', '........', 'b......b', '........'],
    goals: [{ t: J }, { t: B }]
  },
  { // 14 — diamond with double cream
    moves: 30, colors: 5,
    grid: ['###..###', '##....##', '#......#', '........', '........', '#......#', '##....##', '###..###'],
    cream: ['...22...', '..2222..', '.222222.', '22222222', '22222222', '.222222.', '..2222..', '...22...'],
    goals: [{ t: C }],
    unlock: 'honey'
  },
  { // 15 — big mixed board
    moves: 34, colors: 5, jars: 1,
    grid: ['....J....', '.........', '.b.b.b.b.', '.........', 'BB.....BB', '.........', '..b...b..', '.........', 'bb.....bb'],
    cream: ['.........', '.........', '.........', '111111111', '..11111..', '111111111', '.........', '.........', '.........'],
    goals: [{ t: B }, { t: C }, { t: J }]
  }
];

// Levels that introduce the later obstacles (soft text tutorials).
const intro = {
  22: { moves: 24, colors: 5,
    grid: ['........', '........', '........', '.iiiiii.', '.iIiiIi.', '........', '........', '........'],
    goals: [{ t: K }], tutorial: { kind: 'caramel', text: 'tut.13' } },
  32: { moves: 26, colors: 5,
    grid: ['.OO..OO.', '.OO..OO.', '........', '........', '........', '........', '........', '........'],
    goals: [{ t: S }, { t: 1, n: 18 }], tutorial: { kind: 'text', text: 'tut.14' } },
  42: { moves: 24, colors: 5,
    grid: ['........', '........', '........', '........', '........', '........', '........', '........'],
    honey: ['........', '........', '........', '........', '........', '11....11', '111..111', '11111111'],
    goals: [{ t: H }], tutorial: { kind: 'text', text: 'tut.15' } },
  52: { moves: 26, colors: 5,
    grid: ['........', '........', '........', '...T....', '........', '....T...', '........', '........'],
    goals: [{ t: T, n: 3 }, { t: 2, n: 24 }], tutorial: { kind: 'text', text: 'tut.16' } }
};
const INTRO = { caramel: 22, shell: 32, honey: 42, samovar: 52 };

function tierOf(n) { return n >= 20 && n % 10 === 0 ? 'super' : n >= 15 && n % 10 === 5 ? 'hard' : ''; }

// ---- generator ------------------------------------------------------
function rng(seed) {
  let s = seed >>> 0 || 1;
  return n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
}

function shape(r, w, h, kind) {
  const g = [];
  for (let y = 0; y < h; y++) g.push(Array(w).fill('.'));
  const hole = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = '#'; };
  if (kind === 1) { hole(0, 0); hole(w - 1, 0); hole(0, h - 1); hole(w - 1, h - 1); }
  if (kind === 2) { const m = Math.floor(w / 2); hole(m, 0); hole(m, 1); hole(m, h - 1); hole(m, h - 2); if (w % 2 === 0) { hole(m - 1, 0); hole(m - 1, h - 1); } }
  if (kind === 3) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.abs(x - (w - 1) / 2) + Math.abs(y - (h - 1) / 2) > (w + h) / 2.6) hole(x, y); }
  if (kind === 4) { const m = Math.floor(w / 2); for (let y = 0; y < h; y++) { hole(m, y); if (w % 2 === 0) hole(m - 1, y); } }
  if (kind === 5) { for (let y = h - 3; y < h; y++) for (let x = 0; x < w; x++) if (x < y - h + 4 || x > w - 1 - (y - h + 4)) hole(x, y); }
  if (kind === 6) { const cx = Math.floor(w / 2), cy = Math.floor(h / 2); hole(cx, cy); hole(cx - 1, cy); hole(cx, cy - 1); hole(cx - 1, cy - 1); }
  return g;
}

function generate(n, seed, amt) {
  const r = rng(seed);
  const tier = Math.min(1, (n - 16) / 84);
  const w = n % 3 === 0 ? 9 : 8, h = r(3) === 0 ? 8 : 9;
  const kinds = [0, 1, 2, 3, 4, 5, 6, 1, 0];
  const g = shape(r, w, h, kinds[r(kinds.length)]);
  const cream = [];
  for (let y = 0; y < h; y++) cream.push(Array(w).fill('.'));
  const cells = (pred) => { const out = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] !== '#' && pred(x, y)) out.push([x, y]); return out; };
  const goals = [];
  const theme = n % 5;
  let baskets = 0, layers = 0, jars = 0;
  // amt (0..1) grows until the test bot needs enough moves.
  const double = () => r(100) < 15 + 70 * amt;
  if (theme === 0 || theme === 3 || theme === 4) {
    const pattern = r(4), rows = 2 + Math.round(amt * 3);
    const pick = cells((x, y) =>
      pattern === 0 ? y >= h - rows :
      pattern === 1 ? (x <= Math.round(amt) || x >= w - 1 - Math.round(amt) || y >= h - 1 - Math.round(amt)) && y > 1 :
      pattern === 2 ? Math.abs(x - (w - 1) / 2) < 1 + amt * 1.5 && y > 0 :
      (x + y) % (3 - Math.round(amt)) === 0 && y > 1);
    for (const [x, y] of pick) { g[y][x] = double() ? 'B' : 'b'; baskets++; }
    if (baskets) goals.push({ t: B });
  }
  if (theme === 1 || theme === 3 || theme === 4) {
    const pattern = r(4), two = () => r(100) < 10 + 80 * amt;
    const pick = cells((x, y) =>
      pattern === 0 ? y < h - 2 :
      pattern === 1 ? Math.abs(x - (w - 1) / 2) + Math.abs(y - (h - 1) / 2) < (w + h) / (4 - amt * 1.5) :
      pattern === 2 ? y % 2 === 0 || amt > 0.6 :
      x < 3 + Math.round(amt) || x > w - 4 - Math.round(amt));
    for (const [x, y] of pick) { if (g[y][x] === '#' || g[y][x] === 'b' || g[y][x] === 'B') continue; const t2 = two(); cream[y][x] = t2 ? '2' : '1'; layers += t2 ? 2 : 1; }
    if (layers) goals.push({ t: C });
  }
  if (theme === 2 || (theme === 4 && n % 2 === 0)) {
    jars = 2 + Math.round(amt * 3);
    const top = cells((x, y) => y === 0 && g[y][x] === '.');
    const [jx] = top[r(top.length)];
    g[0][jx] = 'J';
    goals.push({ t: J });
  }
  // Later obstacles: the newest one shows up often for ten levels after its
  // introduction, then joins the general mix.
  const open = Object.keys(INTRO).filter(k => n > INTRO[k]);
  const fresh = open.filter(k => n - INTRO[k] <= 10);
  const extra = [];
  if (fresh.length && r(100) < 75) extra.push(fresh[fresh.length - 1]);
  else if (open.length && r(100) < 45 + 25 * amt) extra.push(open[r(open.length)]);
  const honey = [];
  for (let y = 0; y < h; y++) honey.push(Array(w).fill('.'));
  let honeyN = 0;
  for (const kind of extra) {
    if (goals.length >= 2) goals.shift();
    if (kind === 'caramel') {
      const pattern = r(3), cnt = [];
      const pick = cells((x, y) => g[y][x] === '.' && y > 0 && (pattern === 0 ? y >= Math.floor(h / 2) - 1 && y <= Math.floor(h / 2) + 1 :
        pattern === 1 ? (x + y) % 2 === 0 && y >= 2 : (x <= 1 || x >= w - 2)));
      for (const [x, y] of pick) { if (r(100) < 55 + 35 * amt) { g[y][x] = r(100) < 25 + 55 * amt ? 'I' : 'i'; cnt.push(1); } }
      if (cnt.length) goals.push({ t: K });
    } else if (kind === 'shell') {
      const pick = cells((x, y) => g[y][x] === '.' && y < 3 + Math.round(amt * 2));
      let cnt = 0;
      for (const [x, y] of pick) { if (r(100) < 30 + 30 * amt) { g[y][x] = ['o', 'O', 'Q'][Math.min(2, r(2) + Math.round(amt * 1.4))]; cnt++; } }
      if (cnt) goals.push({ t: S });
    } else if (kind === 'honey') {
      const pick = cells((x, y) => g[y][x] === '.' && y >= h - 2 - Math.round(amt * 2) && (x <= 1 + Math.round(amt * 2) || x >= w - 2 - Math.round(amt * 2)) && cream[y][x] === '.');
      for (const [x, y] of pick) { honey[y][x] = '1'; honeyN++; }
      if (honeyN) goals.push({ t: H });
    } else if (kind === 'samovar') {
      const spots = cells((x, y) => g[y][x] === '.' && y >= 2 && y <= h - 3 && x >= 1 && x <= w - 2);
      const count = 1 + (amt > 0.5 ? 1 : 0);
      for (let k = 0; k < count && spots.length; k++) { const [x, y] = spots.splice(r(spots.length), 1)[0]; g[y][x] = 'T'; cream[y][x] = '.'; }
      goals.push({ t: T, n: 2 + Math.round(amt * 4) });
    }
  }
  // Cream never sits under an obstacle that is not a fruit.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ('oOQT'.indexOf(g[y][x]) >= 0) cream[y][x] = '.';
  layers = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cream[y][x] !== '.') layers++;
  const keep = goals.filter(gg => gg.t !== C || layers);
  goals.length = 0; keep.forEach(gg => goals.push(gg));
  if (theme === 2 || goals.length === 0) {
    const c1 = r(5);
    goals.push({ t: c1, n: 20 + Math.round(amt * 40) });
  }
  const lvl = { moves: 0, colors: 5, grid: g.map(row => row.join('')), goals };
  if (layers) lvl.cream = cream.map(row => row.join(''));
  if (honeyN) lvl.honey = honey.map(row => row.join(''));
  if (jars) { lvl.jars = jars - 1; lvl.jarMax = tier > 0.4 ? 2 : 1; }
  lvl.moves = 30;
  return lvl;
}

// Bot moves needed (75th percentile) for a candidate level.
function effort(lv, id) {
  const { play } = require('../tests/bot.js');
  const used = [];
  for (let s = 1; s <= 6; s++) {
    const r = play(Object.assign({}, lv, { moves: 90 }), 900 + id * 17 + s, 1);
    used.push(r.won ? 90 - r.left : 90);
  }
  used.sort((a, b) => a - b);
  return used[4];
}

function build(n) {
  // Bot work target rises from 9 to 20 moves, with a breather after each
  // hard level and extra work on hard and very hard ones.
  let target = 9 + 11 * Math.min(1, (n - 16) / 84);
  if (n % 5 === 1) target -= 2;
  if (tierOf(n) === 'hard') target *= 1.2;
  if (tierOf(n) === 'super') target *= 1.35;
  // A layout that is far too slow for the bot even at its mildest is
  // replaced by another seed.
  for (let variant = 0; variant < 6; variant++) {
    let best = null;
    for (let step = 0; step <= 10; step++) {
      const amt = step / 10;
      const lv = generate(n, 7919 * n + 13 + variant * 104729, amt);
      if (![1000 + n, 1, 2, 3, 4, 5].every(sd => E.hasMove(E.create(lv, sd)))) { if (best) break; continue; }
      const need = effort(lv, n);
      if (need > target * 1.8) break;
      best = lv;
      if (need >= target) break;
    }
    if (best) return best;
  }
  throw new Error('no playable layout for level ' + n);
}

const levels = [];
hand.forEach((lv, k) => levels.push(Object.assign({ id: k + 1 }, lv)));
for (let n = 16; n <= 100; n++) {
  const lv = intro[n] ? intro[n] : build(n);
  levels.push(Object.assign({ id: n }, lv));
}
for (const lv of levels) { const t = tierOf(lv.id); if (t) lv.tier = t; else delete lv.tier; }

// Every level must be playable from its first seed.
for (const lv of levels) {
  const st = E.create(lv, 1000 + lv.id);
  if (!E.hasMove(st)) throw new Error('level ' + lv.id + ' starts without a move');
  for (const g of st.goals) if (!(g.n > 0)) throw new Error('level ' + lv.id + ' has an empty goal');
}

const prev = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '../data/levels.json'), 'utf8')); } catch (e) { return null; } })();
if (prev && process.argv.indexOf('--fresh') < 0) {
  // Keep tuned move counts when the layout did not change.
  for (const lv of levels) {
    const old = prev.levels.find(p => p.id === lv.id);
    if (old && JSON.stringify(old.grid) === JSON.stringify(lv.grid) && old.tuned) { lv.moves = old.moves; lv.tuned = old.tuned; }
  }
}
fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
const out = '{"levels":[\n' + levels.map(l => JSON.stringify(l)).join(',\n') + '\n]}\n';
fs.writeFileSync(path.join(__dirname, '../data/levels.json'), out);
console.log('levels', levels.length);
