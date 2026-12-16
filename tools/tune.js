// Fits the move limit of every level to a target win rate.
// A greedy test bot that plays a little like a casual player (one move
// ahead, with some randomness) plays each level many times with a
// generous limit. The limit is set to the number of moves that the
// target share of those games needed, so about that share of first
// tries is won. Targets fall from 95% on the first levels to about 55%
// near level 100; hard levels aim at 40%, very hard ones at 28%.
// A second, much clumsier bot guards against spikes: it must still win
// a fair share (the target minus 30 points, at least 15%) of its games.
// Hard and very hard levels that the good bot still clears in fewer
// moves than the floor get tougher baskets instead: every fourth single
// basket (or cream layer) becomes a double one, up to six rounds.
// Run: node tools/tune.js   (rewrites data/levels.json)
'use strict';
const fs = require('fs');
const path = require('path');
const { play } = require('../tests/bot.js');

const file = path.join(__dirname, '../data/levels.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const SEEDS = 24, SKILL = 0.6, CAP = 90;

function target(lv) {
  if (lv.id <= 10) return 0.95;
  if (lv.tier === 'hard') return 0.4;
  if (lv.tier === 'super') return 0.28;
  if (lv.id <= 30) return 0.9 - (lv.id - 10) / 20 * 0.18;      // 90% → 72%
  return 0.72 - (lv.id - 30) / 70 * 0.17;                        // 72% → 55%
}

function needed(lv, skill, q) {
  const used = [];
  for (let s = 1; s <= SEEDS; s++) {
    const r = play(Object.assign({}, lv, { moves: CAP }), 5000 + lv.id * 31 + s, skill);
    used.push(r.won ? CAP - r.left : CAP + 10);
  }
  used.sort((a, b) => a - b);
  return { need: used[Math.min(SEEDS - 1, Math.max(0, Math.ceil(q * SEEDS) - 1))], used };
}

// Turns every fourth single basket into a double one, or, when none are
// left, every third single cream layer into a double one; false if there
// is nothing left to toughen.
function harden(lv) {
  let k = 0;
  lv.grid = lv.grid.map(r => r.replace(/b/g, () => (k++ % 4 === 0 ? 'B' : 'b')));
  if (k > 0) return true;
  if (!lv.cream) return false;
  lv.cream = lv.cream.map(r => r.replace(/1/g, () => (k++ % 3 === 0 ? '2' : '1')));
  return k > 0;
}

const report = [];
for (const lv of data.levels) {
  const q = target(lv), floor = lv.id <= 10 ? 18 : 14;
  let a, b;
  for (let round = 0; ; round++) {
    a = needed(lv, SKILL, q); b = needed(lv, 0.2, Math.max(0.15, q - 0.3));
    if (!lv.tier || a.need >= floor || round >= 6 || !harden(lv)) break;
  }
  const used = a.used, need = Math.max(a.need, b.need);
  lv.moves = Math.max(floor, Math.min(45, need));
  lv.tuned = used[Math.floor(SEEDS * 0.75)];
  report.push(lv.id + (lv.tier ? lv.tier[0] : '') + ':' + lv.moves);
}
fs.writeFileSync(file, '{"levels":[\n' + data.levels.map(l => JSON.stringify(l)).join(',\n') + '\n]}\n');
console.log(report.join(' '));
