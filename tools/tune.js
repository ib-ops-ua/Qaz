// Fits the move limit of every level with the greedy test bot.
// The bot plays each level with a generous limit; the 75th percentile
// of moves it needed is multiplied by a factor that falls from 1.8 on
// level 1 to 1.15 on level 100. Hard and very hard levels are tighter.
// Run: node tools/tune.js   (rewrites data/levels.json)
'use strict';
const fs = require('fs');
const path = require('path');
const { play } = require('../tests/bot.js');

const file = path.join(__dirname, '../data/levels.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const SEEDS = 14;
const report = [];
for (const lv of data.levels) {
  const used = [];
  for (let s = 1; s <= SEEDS; s++) {
    const r = play(Object.assign({}, lv, { moves: 90 }), 5000 + lv.id * 31 + s, 1);
    used.push(r.won ? 90 - r.left : 90);
  }
  used.sort((a, b) => a - b);
  const p75 = used[Math.floor(SEEDS * 0.75)];
  const t = (lv.id - 1) / 99;
  let factor = 1.8 - 0.65 * Math.sqrt(t);
  if (lv.tier === 'hard') factor -= 0.1;
  if (lv.tier === 'super') factor -= 0.16;
  lv.moves = Math.max(lv.id <= 10 ? 20 : lv.id <= 30 ? 17 : 15, Math.min(45, Math.round(p75 * factor + 2)));
  lv.tuned = p75;
  report.push(lv.id + ':' + p75 + '→' + lv.moves);
}
fs.writeFileSync(file, '{"levels":[\n' + data.levels.map(l => JSON.stringify(l)).join(',\n') + '\n]}\n');
console.log(report.join(' '));
