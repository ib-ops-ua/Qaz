// Greedy test player used to balance levels. It looks one move ahead
// and values goal progress, bonuses on the board and jars moving down.
'use strict';
const E = require('../web/engine.js');

const clone = E.clone;

function value(st) {
  let v = 0;
  for (const g of st.goals) v -= g.n * (g.t === E.G_JAR ? 12 : g.t === E.G_BOIL ? 6 : g.t === E.G_HONEY ? 1.5 : g.t < 5 ? 0.6 : 1);
  for (let i = 0; i < st.n; i++) {
    const it = st.item[i];
    if (E.isPower(it)) v += it === E.JELLY ? 5 : 2.5;
    if (it === E.JAR) v += Math.floor(i / st.w) * 0.8;
  }
  return v;
}

function candidates(st) {
  const out = [];
  for (let i = 0; i < st.n; i++) {
    if (E.isPower(st.item[i])) out.push(['tap', i]);
    const x = i % st.w;
    if (x < st.w - 1 && E.canSwap(st, i, i + 1)) out.push(['swap', i, i + 1]);
    if (i + st.w < st.n && E.canSwap(st, i, i + st.w)) out.push(['swap', i, i + st.w]);
  }
  return out;
}

function play(level, seed, skill = 1) {
  const st = E.create(level, seed);
  let noise = seed * 2654435761 >>> 0;
  while (st.moves > 0 && !E.won(st)) {
    const list = candidates(st);
    if (!list.length) break;
    let best = null, bestV = -Infinity;
    for (const c of list) {
      const t = clone(st);
      const r = c[0] === 'tap' ? E.tap(t, c[1]) : E.swap(t, c[1], c[2]);
      if (!r.ok) continue;
      noise ^= noise << 13; noise >>>= 0; noise ^= noise >>> 17; noise ^= noise << 5; noise >>>= 0;
      const v = value(t) + (E.won(t) ? 1000 : 0) + (noise % 1000) / 1000 * (2.5 / skill);
      if (v > bestV) { bestV = v; best = c; }
    }
    if (!best) break;
    if (best[0] === 'tap') E.tap(st, best[1]); else E.swap(st, best[1], best[2]);
  }
  return { won: E.won(st), left: st.moves };
}

module.exports = { play, clone };
