// Rule checks for web/engine.js. Run: node tests/engine.js
'use strict';
const assert = require('assert');
const E = require('../web/engine.js');

let passed = 0;
function test(name, fn) { fn(); passed++; }

const L = (grid, extra = {}) => Object.assign({ grid, moves: 20, colors: 5, goals: [{ t: 0, n: 5 }], fixed: true }, extra);

// Every open cell that can be reached from the top must hold an item,
// and the settled board never contains a ready match.
function settled(st) {
  for (let x = 0; x < st.w; x++) {
    let open = true;
    for (let y = 0; y < st.h; y++) {
      const i = y * st.w + x;
      if (!st.exists[i]) continue;
      if (st.basket[i] > 0 || st.caramel[i] > 0 || st.item[i] === E.SAMOVAR) { open = false; continue; }
      if (open) assert.notStrictEqual(st.item[i], -1, 'hole at ' + i);
    }
  }
  assert.strictEqual(E.findGroups(st).length, 0, 'ready match left');
}

test('horizontal 4 makes a row lemonade at the swapped cell', () => {
  const st = E.create(L(['ssus', 'lusl', 'cmcm', 'lmlc']), 7);
  const r = E.swap(st, 6, 2);
  assert.ok(r.ok);
  const made = r.steps[1].ev.filter(e => e.e === 'make');
  assert.strictEqual(made.length, 1);
  assert.strictEqual(made[0].v, E.LH);
  assert.strictEqual(made[0].i, 2);
});

test('vertical 4 makes a column lemonade', () => {
  const st = E.create(L(['sl', 'sm', 'uc', 'sl', 'mc']), 7);
  const r = E.swap(st, 4, 5);
  assert.ok(!r.ok);
  const st2 = E.create(L(['sl', 'sm', 'us', 'sl', 'mc']), 7);
  const r2 = E.swap(st2, 5, 4);
  assert.ok(r2.ok);
  assert.strictEqual(r2.steps[1].ev.find(e => e.e === 'make').v, E.LV);
});

test('L shape makes a mixer at the corner', () => {
  const st = E.create(L(['sum', 'scl', 'uss', 'slc', 'lcu']), 3);
  const r = E.swap(st, 9, 6);
  assert.ok(r.ok);
  const made = r.steps[1].ev.filter(e => e.e === 'make');
  assert.strictEqual(made[0].v, E.MIX);
  assert.strictEqual(made[0].i, 6);
});

test('2x2 square makes a plane', () => {
  const st = E.create(L(['ssl', 'usm', 'smc', 'lcu']), 5);
  const r = E.swap(st, 6, 3);
  assert.ok(r.ok);
  const made = r.steps[1].ev.filter(e => e.e === 'make');
  assert.strictEqual(made[0].v, E.PLANE);
});

test('five in a row makes jelly', () => {
  const st = E.create(L(['ssuss', 'lmsmc', 'cucul']), 5);
  const r = E.swap(st, 7, 2);
  assert.ok(r.ok);
  const made = r.steps[1].ev.filter(e => e.e === 'make');
  assert.strictEqual(made[0].v, E.JELLY);
});

test('invalid swap costs nothing', () => {
  const st = E.create(L(['sulm', 'ulmc', 'lmcs']), 5);
  const before = E.digest(st);
  const r = E.swap(st, 0, 1);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(E.digest(st), before);
});

test('match beside a basket breaks one layer and counts the goal', () => {
  const st = E.create(L(['sus', 'bsb', 'lml'], { goals: [{ t: E.G_BASKET }] }), 9);
  assert.strictEqual(st.goals[0].n, 2);
  const r = E.swap(st, 4, 1);
  assert.ok(r.ok);
  assert.strictEqual(st.goals[0].n, 0);
  assert.ok(E.won(st));
});

test('cream under a match loses a layer', () => {
  const st = E.create(L(['ssus', 'lusl', 'cmcm'], { cream: ['2222', '....', '....'], goals: [{ t: E.G_CREAM }] }), 9);
  assert.strictEqual(st.goals[0].n, 8);
  E.swap(st, 6, 2);
  assert.ok(st.goals[0].n <= 4);
});

test('lemonade tap clears its row and baskets in it', () => {
  const st = E.create(L(['bHlub', 'umlcm', 'lcuml'], { goals: [{ t: E.G_BASKET }] }), 4);
  const r = E.tap(st, 1);
  assert.ok(r.ok);
  assert.strictEqual(st.goals[0].n, 0);
  assert.strictEqual(st.moves, 19);
  settled(st);
});

test('jelly swapped with a fruit clears that fruit everywhere', () => {
  const st = E.create(L(['Ysulm', 'ulmcs', 'lmcsu', 'scsum'], { goals: [{ t: 0, n: 30 }] }), 11);
  const r = E.swap(st, 0, 1);
  assert.ok(r.ok);
  assert.ok(r.steps.some(s => s.t === 'clear' && s.ev.some(e => e.e === 'beam')));
  assert.ok(st.goals[0].n <= 30 - 4);
});

test('two lemonades clear a cross', () => {
  const st = E.create(L(['ulmcs', 'cHVml', 'lmcsu', 'scsum'], { goals: [{ t: 0, n: 30 }] }), 2);
  const r = E.swap(st, 6, 7);
  assert.ok(r.ok);
  assert.ok(r.steps.some(s => s.t === 'clear' && s.ev.some(e => e.e === 'combo' && e.k === 100)));
  settled(st);
});

test('jar is immune, falls and leaves at the bottom', () => {
  const st = E.create(L(['Jm', 'Vc', 'sl', 'um', 'lc'], { goals: [{ t: E.G_JAR }] }), 5);
  assert.strictEqual(st.goals[0].n, 1);
  const r = E.tap(st, 2);
  assert.ok(r.ok);
  assert.strictEqual(st.goals[0].n, 0);
  assert.ok(r.steps.some(s => s.t === 'clear' && s.ev.some(e => e.e === 'exit')));
});

test('spoon removes one basket layer without spending a move', () => {
  const st = E.create(L(['Bsu', 'ulm', 'mcl'], { goals: [{ t: E.G_BASKET }] }), 5);
  E.tool(st, 0, 0);
  assert.strictEqual(st.basket[0], 1);
  assert.strictEqual(st.moves, 20);
});

test('random play keeps the board consistent', () => {
  const lvl = {
    grid: ['#.......#', '.........', '..bb.bb..', '.........', '...J.....', '.........', '..B...B..', '.........', '#.......#'],
    cream: ['.........', '.1111111.', '.........', '..22222..', '.........', '.........', '.........', '.........', '.........'],
    moves: 400, colors: 5, jars: 3,
    goals: [{ t: E.G_BASKET }, { t: E.G_CREAM }, { t: E.G_JAR }, { t: 1, n: 999 }]
  };
  for (let seed = 1; seed <= 60; seed++) {
    const st = E.create(lvl, seed);
    settled(st);
    for (let turn = 0; turn < 60 && st.moves > 0; turn++) {
      const powers = [];
      for (let i = 0; i < st.n; i++) if (E.isPower(st.item[i])) powers.push(i);
      let r;
      if (powers.length && turn % 3 === 0) r = E.tap(st, powers[seed % powers.length]);
      else {
        const m = E.findMove(st);
        assert.ok(m, 'no move after shuffle');
        r = E.swap(st, m[0], m[1]);
      }
      assert.ok(r.ok);
      settled(st);
      for (const g of st.goals) assert.ok(g.n >= 0);
    }
  }
});

test('caramel locks a fruit: no swap, no fall, two hits free it', () => {
  const st = E.create(L(['suls', 'IlmI', 'cmcu'], { goals: [{ t: E.G_CARAMEL }] }), 9);
  assert.strictEqual(st.goals[0].n, 4);
  assert.ok(!E.canSwap(st, 4, 5));
  E.tool(st, 0, 4);
  assert.strictEqual(st.caramel[4], 1);
  assert.notStrictEqual(st.item[4], -1, 'fruit stays inside');
  E.tool(st, 0, 4);
  assert.strictEqual(st.caramel[4], 0);
  assert.strictEqual(st.goals[0].n, 2);
});

test('matching a caramel fruit cracks the caramel and keeps the fruit', () => {
  const st = E.create(L(['sui', 'lsm', 'cul'], { goals: [{ t: E.G_CARAMEL }] }), 3);
  st.item[2] = 0;
  assert.ok(!E.canSwap(st, 2, 5));
  const r = E.swap(st, 1, 4);
  assert.ok(r.ok);
  const ev = r.steps[1].ev;
  assert.ok(ev.some(e => e.e === 'caramel' && e.i === 2));
  assert.ok(!ev.some(e => e.e === 'pop' && e.i === 2));
  assert.strictEqual(st.caramel[2], 0);
});

test('nut shell falls, cracks from neighbours and counts for its goal', () => {
  const st = E.create(L(['ulm', 'O_c', 'ssl', 'mcu'], { goals: [{ t: E.G_SHELL }] }), 4);
  E.tool(st, 3, 0); // whisk does not move shells
  assert.ok(E.isShell(st.item[3]) || E.isShell(st.item[6]) || E.isShell(st.item[9]));
  const shell = st.item.findIndex(v => E.isShell(v));
  E.tool(st, 0, shell);
  const s2 = st.item.findIndex(v => E.isShell(v));
  assert.strictEqual(st.item[s2], E.SHELL);
  E.tool(st, 0, s2);
  assert.strictEqual(st.item.findIndex(v => E.isShell(v)), -1);
  assert.strictEqual(st.goals[0].n, 0);
});

test('samovar boils after three hits and pours out two bonuses', () => {
  const st = E.create(L(['ulmc', 'sTlu', 'cmsl', 'lucm'], { goals: [{ t: E.G_BOIL, n: 1 }] }), 8);
  E.tool(st, 0, 5); E.tool(st, 0, 5);
  assert.strictEqual(st.charge[5], 2);
  const r = E.tool(st, 0, 5);
  const ev = r.steps[0].ev;
  assert.ok(ev.some(e => e.e === 'boil'));
  assert.strictEqual(ev.filter(e => e.e === 'make' && e.from === 5).length, 2);
  assert.strictEqual(st.goals[0].n, 0);
  assert.strictEqual(st.item[5], E.SAMOVAR);
});

test('honey spreads after a move that cleared none, not after one that did', () => {
  const lvl = L(['ssls', 'umcu', 'lcmc', 'mulm'], { honey: ['....', '....', '....', '...1'], goals: [{ t: E.G_HONEY }] });
  const st = E.create(lvl, 2);
  const r = E.swap(st, 2, 3);
  assert.ok(r.ok);
  assert.strictEqual(st.goals[0].n, 2);
  assert.ok(r.steps.some(s => s.t === 'clear' && s.ev.some(e => e.e === 'honey' && e.spread)));
  const st2 = E.create(L(['umcu', 'lcmc', 'mulm', 'ssls'], { honey: ['....', '....', '....', '1...'], goals: [{ t: E.G_HONEY }] }), 2);
  const r2 = E.swap(st2, 14, 15);
  assert.ok(r2.ok);
  assert.strictEqual(st2.goals[0].n, 0);
});

test('golden jelly clears two kinds of fruit', () => {
  const st = E.create(L(['Zsul', 'lmcs', 'cusm', 'smlc']), 6);
  const r = E.tap(st, 0);
  assert.ok(r.ok);
  const beam = r.steps.find(s => s.t === 'clear' && s.ev.some(e => e.e === 'beam')).ev.find(e => e.e === 'beam');
  const kinds = new Set(beam.list.map(i => E.create(L(['Zsul', 'lmcs', 'cusm', 'smlc']), 6).item[i]));
  assert.strictEqual(kinds.size, 2);
});

test('random play with the new obstacles keeps the board consistent', () => {
  const lvl = {
    grid: ['#.......#', '..o...O..', '..i.T.I..', '.........', '.Q.....o.', '...i.i...', '..b...b..', '.........', '#.......#'],
    honey: ['.........', '.........', '.........', '.........', '.........', '.........', '.........', '1.......1', '.........'],
    moves: 400, colors: 5,
    goals: [{ t: E.G_SHELL }, { t: E.G_CARAMEL }, { t: E.G_HONEY }, { t: E.G_BOIL, n: 50 }, { t: 1, n: 999 }]
  };
  for (let seed = 1; seed <= 40; seed++) {
    const st = E.create(lvl, seed);
    settled(st);
    for (let turn = 0; turn < 50 && st.moves > 0; turn++) {
      const powers = [];
      for (let i = 0; i < st.n; i++) if (E.isPower(st.item[i]) && !st.caramel[i]) powers.push(i);
      let r;
      if (powers.length && turn % 3 === 0) r = E.tap(st, powers[seed % powers.length]);
      else {
        const m = E.findMove(st);
        assert.ok(m, 'no move after shuffle');
        r = E.swap(st, m[0], m[1]);
      }
      assert.ok(r.ok);
      settled(st);
      for (const g of st.goals) assert.ok(g.n >= 0);
      let h = 0; for (let i = 0; i < st.n; i++) h += st.honey[i];
      assert.strictEqual(st.goals[2].n, h, 'honey goal tracks the board');
    }
  }
});

test('a gap under a basket fills by a diagonal slide', () => {
  const st = E.create(L(['sBl', 'ulm', 'csu'], { goals: [{ t: E.G_BASKET }] }), 3);
  assert.strictEqual(st.basket[1], 2);
  const r = E.tool(st, 0, 4);
  assert.ok(r.ok);
  for (let i = 0; i < st.n; i++) if (i !== 1) assert.notStrictEqual(st.item[i], -1, 'gap left at ' + i);
  assert.ok(r.steps.some(s => s.t === 'fall' && s.moves.some(m => m.to === 4 && Math.abs((m.from % 3) - 1) === 1)), 'diagonal move into the gap');
});

console.log('PASS engine ' + passed + ' tests');
