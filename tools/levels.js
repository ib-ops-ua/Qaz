// Builds data/levels.json: 15 hand-made levels that introduce one idea at a
// time, then 85 generated levels with a gentle difficulty curve.
// Run: node tools/levels.js   (then node tools/tune.js to fit move counts)
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('../web/engine.js');

const B = E.G_BASKET, C = E.G_CREAM, J = E.G_JAR;
const names = ['Печиво для Тимка', 'Ягідний крем', 'Лимонад для Русі', 'Серветки Пшінки', 'Теплий пряник',
  'Лісові ягоди', 'Чай з м’ятою', 'Джем для Тимка', 'Ягідний тарт', 'Кошики для двох', 'Фруктовий лід',
  'Полуденок у саду', 'Подвійний крем', 'Солодка пошта', 'Вогники в залі', 'Збираємо кошики', 'Вечір із печивом',
  'На березі озера', 'Скатертина в цвіт', 'Пікнік під ліщиною'];
const more = ['Медові соти', 'Лимонний пиріг', 'Чорничні вафлі', 'М’ятний лимонад', 'Полуничний пиріг', 'Пряники для гостей',
  'Ранкова випічка', 'Кошик із ягодами', 'Сирники для Русі', 'Чай біля озера', 'Варення на зиму', 'Свято врожаю',
  'Яблучний штрудель', 'Ягідне морозиво', 'Тістечка з кремом', 'Пікнік у затінку', 'Горіхове печиво', 'Крихтин рецепт'];

const hand = [
  { // 1 — match beside baskets
    moves: 20, colors: 4,
    grid: ['.......', '.......', '.......', '.......', '.......', 'bbbbbbb', 'bbbbbbb', 'bbbbbbb'],
    goals: [{ t: B }],
    tutorial: { kind: 'basket', text: 'Зсунь фрукт, щоб зібрати трійку біля кошика. Кошик відкриється!' }
  },
  { // 2 — four in a row
    moves: 20, colors: 4,
    grid: ['.......', '.......', '.......', '...m...', '.ssusc.', '...s...', 'bbbbbbb', 'bbbbbbb', 'bbbbbbb'],
    goals: [{ t: B }],
    tutorial: { move: [38, 31], text: 'Чотири в ряд — і вийде лимонад! Він очищає цілий ряд.' }
  },
  { // 3 — square makes a plane
    moves: 22, colors: 4,
    grid: ['.......', '.......', '..cm...', '.ullm..', '.clul..', '..mc...', 'bbbbbbb', 'BbbbbbB', 'BBbbbBB'],
    goals: [{ t: B }],
    tutorial: { move: [32, 31], text: 'Квадрат 2×2 складає літачок. Він сам летить до цілі.' }
  },
  { // 4 — cream
    moves: 22, colors: 5,
    grid: ['.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......'],
    cream: ['.......', '.11.11.', '1122211', '1122211', '.11211.', '..111..', '...1...', '.......'],
    goals: [{ t: C }],
    tutorial: { kind: 'cream', text: 'Збирай трійки на рожевому кремі, щоб його прибрати.' }
  },
  { // 5 — shaped board, mixer
    moves: 26, colors: 5,
    grid: ['...#...', '...#...', '..m....', '..m....', '.mumm..', '..c....', '...#...', '...#...'],
    cream: ['111.111', '111.111', '1111111', '1111111', '1111111', '1111111', '111.111', '111.111'],
    goals: [{ t: C }],
    tutorial: { move: [29, 30], text: 'Кут із п’яти фруктів дає міксер. Він збиває все довкола.' }
  },
  { // 6 — combine bonuses
    moves: 30, colors: 5,
    grid: ['...##...', '...##...', '...##...', '.HV##...', '...##...', '...##...', '...##...', '...##...'],
    cream: ['111..111', '111..111', '111..111', '111..111', '111..111', '111..111', '111..111', '111..111'],
    goals: [{ t: C }],
    tutorial: { move: [25, 26], text: 'Посунь бонус на бонус — разом вони б’ють сильніше!' }
  },
  { // 7 — start boosters
    moves: 26, colors: 5,
    grid: ['........', '........', '........', 'bb....bb', 'bb....bb', '........', '...bb...', '...bb...'],
    cream: ['11111111', '11111111', '11111111', '........', '........', '........', '........', '........'],
    goals: [{ t: B }, { t: C }],
    unlock: 'boost', tutorial: { kind: 'boost', text: 'Перед рівнем можна взяти бонус. Даруємо по три!' }
  },
  { // 8 — spoon, funnel
    moves: 28, colors: 5,
    grid: ['........', '........', '........', 'bbbbbbbb', '#bbbbbb#', '##bbbb##', '###bb###', '###bb###'],
    cream: ['........', '11111111', '11111111', '........', '........', '........', '........', '........'],
    goals: [{ t: B }, { t: C }],
    unlock: 'spoon', tutorial: { kind: 'spoon', text: 'Ложка прибирає одну клітинку і не забирає хід. Спробуй!' }
  },
  { // 9 — jars
    moves: 22, colors: 5, jars: 2,
    grid: ['...J...', '.......', '.......', '.......', '.bb.bb.', '.......', '.......', 'b.....b'],
    goals: [{ t: J }, { t: B }],
    tutorial: { kind: 'jar', text: 'Доправ банку джему донизу — збирай фрукти під нею.' }
  },
  { // 10 — basket wall with double layer
    moves: 30, colors: 5,
    grid: ['...bb...', '...bb...', '...bb...', '...bb...', '...BB...', '...bb...', '...bb...', '...bb...', '...bb...'],
    cream: ['........', '........', '........', '........', '111..111', '111..111', '111..111', '111..111', '111..111'],
    goals: [{ t: B }, { t: C }],
    tutorial: { kind: 'text', text: 'Темний кошик має два шари — потрібно два влучання.' }
  },
  { // 11 — fruit order
    moves: 24, colors: 5,
    grid: ['#......#', '........', '........', '........', '........', '........', '........', '#......#'],
    goals: [{ t: 0, n: 36 }, { t: 1, n: 36 }],
    unlock: 'wheel', tutorial: { kind: 'text', text: 'Нове замовлення: полуниці й чорниці. Коліщатко ріже цілий ряд!' }
  },
  { // 12 — double cream
    moves: 28, colors: 5,
    grid: ['........', '........', '..bbbb..', '........', '........', '..bbbb..', '........', '........'],
    cream: ['........', '.222222.', '.2....2.', '.222222.', '.222222.', '.2....2.', '.222222.', '........'],
    goals: [{ t: C }, { t: B }],
    tutorial: { kind: 'text', text: 'Подвійний крем знімається за два збіги.' }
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
  if (theme === 2 || goals.length === 0) {
    const c1 = r(5);
    goals.push({ t: c1, n: 20 + Math.round(amt * 40) });
  }
  const lvl = { moves: 0, colors: 5, grid: g.map(row => row.join('')), goals };
  if (layers) lvl.cream = cream.map(row => row.join(''));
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
  // Bot work target rises from 9 to 20 moves, with a breather every 5th level.
  let target = 9 + 11 * Math.min(1, (n - 16) / 84);
  if (n % 5 === 1) target -= 2;
  let best = null;
  for (let step = 0; step <= 10; step++) {
    const amt = step / 10;
    const lv = generate(n, 7919 * n + 13, amt);
    const need = effort(lv, n);
    best = lv;
    if (need >= target) break;
  }
  return best;
}

const levels = [];
hand.forEach((lv, k) => levels.push(Object.assign({ id: k + 1, name: names[k] }, lv)));
for (let n = 16; n <= 100; n++) {
  const lv = build(n);
  levels.push(Object.assign({ id: n, name: n <= 20 ? names[n - 1] : more[(n - 21) % more.length] + (n > 38 ? ' ' + ['II', 'III', 'IV', 'V'][Math.floor((n - 39) / 18)] : '') }, lv));
}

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
