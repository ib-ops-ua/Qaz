// ============================================================
// PROJECT: Смачний пікнік · Під ліщиною
// MODULE: Match-3 rules (portable client)
// FILE: web/engine.js
//
// PURPOSE:
// Pure board rules: matching, bonuses, combos, obstacles, goals,
// gravity, shuffles. No drawing, no timers, no storage.
//
// IMPORTANT:
// src/engine.gd is a line-by-line port of this file. Both must
// consume the random generator in exactly the same order, so any
// rule change has to be made in both files. tests/parity.js and
// tests/parity.gd compare their results on shared fixtures.
//
// TESTS: tests/engine.js, tests/parity.js
// ============================================================
(function (root) {
  'use strict';

  // ---- item codes -------------------------------------------------
  // 0..4 fruits: strawberry, blueberry, lemon, mint, cookie.
  var EMPTY = -1;
  var LH = 10;     // lemonade, clears its row
  var LV = 11;     // lemonade, clears its column
  var MIX = 12;    // mixer, clears a round area
  var PLANE = 13;  // napkin plane, flies to the most useful target
  var JELLY = 14;  // rainbow jelly, clears one kind of fruit
  var SUPER = 15;  // golden jelly (win-streak reward), clears two kinds
  var JAR = 20;    // jam jar, must reach the bottom of its column
  var SHELL = 21;  // hazelnut shell: 21..23 = 1..3 layers left; falls, never swaps
  var SAMOVAR = 24; // fixed; three hits make it boil and pour out bonuses

  // Goal codes: fruits use their item code.
  var G_JAR = 20, G_BASKET = 30, G_CREAM = 31, G_CARAMEL = 32, G_SHELL = 33, G_HONEY = 34, G_BOIL = 35;

  // Activation kinds beyond the single power-ups.
  var HIT = 1;                 // single cell (spoon)
  var C_LL = 100, C_LM = 101, C_MM = 102, C_PP = 103, C_PL = 104, C_PM = 105;
  var C_JL = 107, C_JM = 108, C_JP = 109, C_JJ = 110;

  // ---- timings (seconds) used only to order animation ------------
  var T_LINE = 0.045;   // lemonade travel per cell
  var T_RING = 0.05;    // mixer wave per ring
  var T_CHAIN = 0.06;   // delay before a hit bonus fires
  var T_FLY = 0.5;      // plane flight
  var T_BEAM = 0.035;   // jelly beam stagger
  var T_CHARGE = 0.3;   // jelly charge before beams

  function isFruit(v) { return v >= 0 && v <= 4; }
  function isPower(v) { return v >= 10 && v <= 15; }
  function isShell(v) { return v >= SHELL && v <= SHELL + 2; }
  function movable(v) { return isFruit(v) || isPower(v); }

  // xorshift32; identical sequence in GDScript (masked shifts there).
  function rngNext(st) {
    var x = st.seed;
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    st.seed = x;
    return x;
  }
  function rngInt(st, n) { return rngNext(st) % n; }

  // ---- creation ----------------------------------------------------
  // level: {grid:[strings], cream:[strings]?, moves, colors, goals:[{t,n}], jars?:extra}
  var CH_FRUIT = { s: 0, u: 1, l: 2, m: 3, c: 4 };
  var CH_POWER = { H: LH, V: LV, X: MIX, P: PLANE, Y: JELLY, Z: SUPER };
  var CH_SHELL = { o: 1, O: 2, Q: 3 };

  function create(level, seed) {
    var h = level.grid.length, w = 0, x, y, i;
    for (y = 0; y < h; y++) w = Math.max(w, level.grid[y].length);
    var n = w * h;
    var st = {
      w: w, h: h, n: n, seed: (seed >>> 0) || 0x9E3779B9, nextId: 1,
      colors: level.colors || 5, moves: level.moves,
      exists: [], item: [], ids: [], basket: [], cream: [], moved: [],
      caramel: [], honey: [], charge: [],
      goals: [], jarQueue: level.jars || 0, jarMax: level.jarMax || 1,
      used: 0, honeyCut: 0
    };
    var random = [];
    for (i = 0; i < n; i++) {
      st.exists.push(0); st.item.push(EMPTY); st.ids.push(0);
      st.basket.push(0); st.cream.push(0); st.moved.push(0);
      st.caramel.push(0); st.honey.push(0); st.charge.push(0);
    }
    for (y = 0; y < h; y++) {
      var row = level.grid[y];
      for (x = 0; x < w; x++) {
        i = y * w + x;
        var ch = x < row.length ? row.charAt(x) : '#';
        if (ch === '#' || ch === ' ') continue;
        st.exists[i] = 1;
        if (ch === '.') random.push(i);
        else if (ch === 'b') st.basket[i] = 1;
        else if (ch === 'B') st.basket[i] = 2;
        else if (ch === 'J') st.item[i] = JAR;
        else if (ch === 'i' || ch === 'I') { st.caramel[i] = ch === 'i' ? 1 : 2; random.push(i); }
        else if (CH_SHELL[ch] !== undefined) st.item[i] = SHELL + CH_SHELL[ch] - 1;
        else if (ch === 'T') st.item[i] = SAMOVAR;
        else if (CH_FRUIT[ch] !== undefined) st.item[i] = CH_FRUIT[ch];
        else if (CH_POWER[ch] !== undefined) st.item[i] = CH_POWER[ch];
        // '_' leaves an empty cell that gravity may fill later.
      }
    }
    if (level.cream) {
      for (y = 0; y < h; y++) {
        var cr = level.cream[y] || '';
        for (x = 0; x < w; x++) {
          var c2 = x < cr.length ? cr.charAt(x) : '.';
          i = y * w + x;
          if (st.exists[i] && (c2 === '1' || c2 === '2')) st.cream[i] = c2 === '1' ? 1 : 2;
        }
      }
    }
    if (level.honey) {
      for (y = 0; y < h; y++) {
        var hr = level.honey[y] || '';
        for (x = 0; x < w; x++) {
          i = y * w + x;
          if (st.exists[i] && x < hr.length && hr.charAt(x) === '1') st.honey[i] = 1;
        }
      }
    }
    for (var k = 0; k < random.length; k++) fillCell(st, random[k]);
    if (!level.fixed) {
      var tries = 0;
      while (!hasMove(st) && tries < 30) { reroll(st, random); tries++; }
    }
    for (i = 0; i < n; i++) if (st.item[i] !== EMPTY) st.ids[i] = st.nextId++;
    // Goals: counts for obstacles come from the layout so they never drift.
    for (var g = 0; g < level.goals.length; g++) {
      var t = level.goals[g].t, cnt = level.goals[g].n || 0;
      if (t === G_BASKET) { cnt = 0; for (i = 0; i < n; i++) if (st.basket[i] > 0) cnt++; }
      if (t === G_CREAM) { cnt = 0; for (i = 0; i < n; i++) cnt += st.cream[i]; }
      if (t === G_JAR) { cnt = st.jarQueue; for (i = 0; i < n; i++) if (st.item[i] === JAR) cnt++; }
      if (t === G_CARAMEL) { cnt = 0; for (i = 0; i < n; i++) cnt += st.caramel[i]; }
      if (t === G_SHELL) { cnt = 0; for (i = 0; i < n; i++) if (isShell(st.item[i])) cnt++; }
      if (t === G_HONEY) { cnt = 0; for (i = 0; i < n; i++) cnt += st.honey[i]; }
      st.goals.push({ t: t, n: cnt, total: cnt });
    }
    return st;
  }

  // Pick a fruit that does not complete a line or a 2x2 square.
  function fillCell(st, i) {
    var r = rngInt(st, st.colors);
    for (var k = 0; k < st.colors; k++) {
      st.item[i] = (r + k) % st.colors;
      if (!matchAt(st, i)) return;
    }
    st.item[i] = r;
  }

  function reroll(st, cells) {
    for (var k = 0; k < cells.length; k++) st.item[cells[k]] = EMPTY;
    for (k = 0; k < cells.length; k++) fillCell(st, cells[k]);
  }

  function at(st, x, y) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return EMPTY;
    var i = y * st.w + x;
    return st.exists[i] ? st.item[i] : EMPTY;
  }

  // True when the fruit at i is part of a line of 3 or a 2x2 square.
  function matchAt(st, i) {
    var v = st.item[i];
    if (!isFruit(v)) return false;
    var x = i % st.w, y = (i - x) / st.w, a, b;
    a = 0; while (at(st, x - a - 1, y) === v) a++;
    b = 0; while (at(st, x + b + 1, y) === v) b++;
    if (a + b + 1 >= 3) return true;
    a = 0; while (at(st, x, y - a - 1) === v) a++;
    b = 0; while (at(st, x, y + b + 1) === v) b++;
    if (a + b + 1 >= 3) return true;
    for (var dx = -1; dx <= 0; dx++) {
      for (var dy = -1; dy <= 0; dy++) {
        if (at(st, x + dx, y + dy) === v && at(st, x + dx + 1, y + dy) === v &&
            at(st, x + dx, y + dy + 1) === v && at(st, x + dx + 1, y + dy + 1) === v) return true;
      }
    }
    return false;
  }

  // ---- match groups ------------------------------------------------
  function findGroups(st) {
    var w = st.w, h = st.h, n = st.n, x, y, i, k;
    var parent = [], inH = [], inV = [], sq = [], lenH = [], lenV = [];
    for (i = 0; i < n; i++) { parent.push(-1); inH.push(0); inV.push(0); sq.push(0); lenH.push(0); lenV.push(0); }
    function find(a) { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; }
    function join(a, b) {
      if (parent[a] < 0) parent[a] = a;
      if (parent[b] < 0) parent[b] = b;
      var ra = find(a), rb = find(b);
      if (ra !== rb) { if (ra < rb) parent[rb] = ra; else parent[ra] = rb; }
    }
    var any = false;
    for (y = 0; y < h; y++) {
      x = 0;
      while (x < w) {
        var v = at(st, x, y), e = x + 1;
        while (e < w && at(st, e, y) === v) e++;
        if (isFruit(v) && e - x >= 3) {
          any = true;
          for (k = x; k < e; k++) { i = y * w + k; inH[i] = 1; lenH[i] = e - x; if (k > x) join(i - 1, i); }
        }
        x = e;
      }
    }
    for (x = 0; x < w; x++) {
      y = 0;
      while (y < h) {
        var v2 = at(st, x, y), e2 = y + 1;
        while (e2 < h && at(st, x, e2) === v2) e2++;
        if (isFruit(v2) && e2 - y >= 3) {
          any = true;
          for (k = y; k < e2; k++) { i = k * w + x; inV[i] = 1; lenV[i] = e2 - y; if (k > y) join(i - w, i); }
        }
        y = e2;
      }
    }
    for (y = 0; y < h - 1; y++) {
      for (x = 0; x < w - 1; x++) {
        var q = at(st, x, y);
        if (isFruit(q) && at(st, x + 1, y) === q && at(st, x, y + 1) === q && at(st, x + 1, y + 1) === q) {
          any = true;
          i = y * w + x;
          sq[i] = sq[i + 1] = sq[i + w] = sq[i + w + 1] = 1;
          join(i, i + 1); join(i, i + w); join(i, i + w + 1);
        }
      }
    }
    var groups = [];
    if (!any) return groups;
    var slot = [];
    for (i = 0; i < n; i++) slot.push(-1);
    for (i = 0; i < n; i++) {
      if (parent[i] < 0) continue;
      var r = find(i);
      if (slot[r] < 0) {
        slot[r] = groups.length;
        groups.push({ cells: [], color: st.item[i], maxH: 0, maxV: 0, cross: -1, square: false, power: EMPTY });
      }
      var g = groups[slot[r]];
      g.cells.push(i);
      if (lenH[i] > g.maxH) g.maxH = lenH[i];
      if (lenV[i] > g.maxV) g.maxV = lenV[i];
      if (inH[i] && inV[i] && g.cross < 0) g.cross = i;
      if (sq[i]) g.square = true;
    }
    for (k = 0; k < groups.length; k++) {
      var gg = groups[k], longest = Math.max(gg.maxH, gg.maxV);
      if (longest >= 5) gg.power = JELLY;
      else if (gg.cross >= 0) gg.power = MIX;
      else if (longest === 4) gg.power = gg.maxH === 4 ? LH : LV;
      else if (gg.square) gg.power = PLANE;
    }
    return groups;
  }

  // ---- wave context ------------------------------------------------
  function newWave(st) {
    var fresh = [];
    for (var i = 0; i < st.n; i++) fresh.push(0);
    return { st: st, ev: [], queue: [], seq: 0, fresh: fresh, end: 0, targets: [] };
  }

  function push(ctx, e) {
    ctx.ev.push(e);
    if (e.d > ctx.end) ctx.end = e.d;
  }

  function goalHit(ctx, code, i, d) {
    var gs = ctx.st.goals;
    for (var k = 0; k < gs.length; k++) {
      if (gs[k].t === code && gs[k].n > 0) {
        gs[k].n--;
        push(ctx, { e: 'goal', g: k, i: i, v: code, d: d });
        return;
      }
    }
  }

  function removeItem(ctx, i, d, how, to) {
    var st = ctx.st;
    push(ctx, { e: how, i: i, id: st.ids[i], v: st.item[i], d: d, to: to });
    st.item[i] = EMPTY;
    st.ids[i] = 0;
  }

  function creamHit(ctx, i, d) {
    var st = ctx.st;
    if (st.cream[i] > 0) {
      st.cream[i]--;
      push(ctx, { e: 'cream', i: i, hp: st.cream[i], d: d });
      goalHit(ctx, G_CREAM, i, d);
    }
  }

  function basketHit(ctx, i, d) {
    var st = ctx.st;
    st.basket[i]--;
    push(ctx, { e: 'basket', i: i, hp: st.basket[i], d: d });
    if (st.basket[i] === 0) goalHit(ctx, G_BASKET, i, d);
  }

  function caramelHit(ctx, i, d) {
    var st = ctx.st;
    st.caramel[i]--;
    push(ctx, { e: 'caramel', i: i, hp: st.caramel[i], d: d });
    goalHit(ctx, G_CARAMEL, i, d);
  }

  function honeyHit(ctx, i, d) {
    var st = ctx.st;
    if (st.honey[i] > 0) {
      st.honey[i] = 0;
      st.honeyCut = 1;
      push(ctx, { e: 'honey', i: i, hp: 0, d: d });
      goalHit(ctx, G_HONEY, i, d);
    }
  }

  function shellHit(ctx, i, d) {
    var st = ctx.st, v = st.item[i];
    if (v === SHELL) {
      push(ctx, { e: 'shell', i: i, hp: 0, d: d });
      removeItem(ctx, i, d, 'crack', -1);
      goalHit(ctx, G_SHELL, i, d);
    } else {
      st.item[i] = v - 1;
      push(ctx, { e: 'shell', i: i, id: st.ids[i], hp: v - SHELL, d: d });
    }
  }

  // Fruit that may become a bonus (not locked, not made in this wave).
  function freeFruit(ctx) {
    var st = ctx.st, cells = [];
    for (var i = 0; i < st.n; i++) if (isFruit(st.item[i]) && st.caramel[i] === 0 && !ctx.fresh[i]) cells.push(i);
    return cells;
  }

  // The samovar boils on its third hit and turns two fruit into bonuses.
  function chargeHit(ctx, i, d) {
    var st = ctx.st;
    st.charge[i]++;
    push(ctx, { e: 'charge', i: i, hp: st.charge[i], d: d });
    if (st.charge[i] < 3) return;
    st.charge[i] = 0;
    push(ctx, { e: 'boil', i: i, d: d + 0.1 });
    goalHit(ctx, G_BOIL, i, d + 0.1);
    for (var k = 0; k < 2; k++) {
      var cells = freeFruit(ctx);
      if (!cells.length) break;
      var c = cells[rngInt(st, cells.length)], v = [LH, LV, PLANE][rngInt(st, 3)];
      st.item[c] = v;
      st.ids[c] = st.nextId++;
      ctx.fresh[c] = 1;
      push(ctx, { e: 'make', i: c, id: st.ids[c], v: v, d: d + 0.3 + k * 0.12, from: i });
    }
  }

  function enqueue(ctx, a) {
    a.seq = ctx.seq++;
    var q = ctx.queue, k = q.length;
    while (k > 0 && (q[k - 1].d > a.d || (q[k - 1].d === a.d && q[k - 1].seq > a.seq))) k--;
    q.splice(k, 0, a);
  }

  // Damage one cell. Bonuses that are hit fire a moment later.
  function hit(ctx, i, d) {
    var st = ctx.st;
    if (i < 0 || i >= st.n || !st.exists[i]) return;
    if (st.basket[i] > 0) { basketHit(ctx, i, d); return; }
    if (st.caramel[i] > 0) { caramelHit(ctx, i, d); return; }
    var v = st.item[i];
    if (v === JAR) return;
    if (v === SAMOVAR) { chargeHit(ctx, i, d); return; }
    if (isShell(v)) { shellHit(ctx, i, d); return; }
    if (v !== EMPTY && ctx.fresh[i]) return;
    if (isFruit(v)) {
      removeItem(ctx, i, d, 'pop', -1);
      goalHit(ctx, v, i, d);
    } else if (isPower(v)) {
      var color = -1;
      enqueue(ctx, { k: v, i: i, d: d + T_CHAIN, color: color, id: st.ids[i] });
      removeItem(ctx, i, d, 'fire', -1);
    }
    creamHit(ctx, i, d);
    honeyHit(ctx, i, d);
  }

  function cellAt(st, x, y) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return -1;
    return y * st.w + x;
  }

  function sweepLine(ctx, x, y, vertical, d) {
    var st = ctx.st, len = vertical ? st.h : st.w, p = vertical ? y : x;
    push(ctx, { e: 'line', i: cellAt(st, Math.max(0, Math.min(st.w - 1, x)), Math.max(0, Math.min(st.h - 1, y))), x: x, y: y, vert: vertical ? 1 : 0, d: d });
    for (var k = 0; k < len; k++) {
      var c = vertical ? cellAt(st, x, k) : cellAt(st, k, y);
      if (c >= 0) hit(ctx, c, d + Math.abs(k - p) * T_LINE);
    }
  }

  function blast(ctx, i, r, d, round) {
    var st = ctx.st, x0 = i % st.w, y0 = (i - x0) / st.w;
    push(ctx, { e: 'blast', i: i, r: r, d: d });
    for (var dist = 0; dist <= r; dist++) {
      for (var y = y0 - dist; y <= y0 + dist; y++) {
        for (var x = x0 - dist; x <= x0 + dist; x++) {
          if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) !== dist) continue;
          if (round && Math.abs(x - x0) === r && Math.abs(y - y0) === r) continue;
          var c = cellAt(st, x, y);
          if (c >= 0) hit(ctx, c, d + dist * T_RING);
        }
      }
    }
  }

  function goalLeft(st, code) {
    for (var k = 0; k < st.goals.length; k++) if (st.goals[k].t === code && st.goals[k].n > 0) return true;
    return false;
  }

  // Planes prefer obstacles that still count for a goal, then cream,
  // then cells under a jar, then goal fruit. Ties are broken randomly.
  function pickTarget(ctx, from) {
    var st = ctx.st, best = 0, list = [], i;
    var fx = from % st.w, fy = (from - fx) / st.w;
    var wantB = goalLeft(st, G_BASKET), wantC = goalLeft(st, G_CREAM), wantJ = goalLeft(st, G_JAR);
    var wantK = goalLeft(st, G_CARAMEL), wantS = goalLeft(st, G_SHELL), wantH = goalLeft(st, G_HONEY), wantT = goalLeft(st, G_BOIL);
    for (i = 0; i < st.n; i++) {
      if (!st.exists[i] || i === from) continue;
      var x = i % st.w, y = (i - x) / st.w;
      if (Math.abs(x - fx) + Math.abs(y - fy) === 1) continue;
      if (ctx.targets.indexOf(i) >= 0) continue;
      var v = st.item[i], s = 0;
      if (v === JAR) continue;
      if (st.basket[i] > 0) s = wantB ? 50 : 5;
      else if (isShell(v)) s = wantS ? 50 : 5;
      else if (v === SAMOVAR) s = wantT ? 35 : 0;
      else {
        if (st.caramel[i] > 0 && wantK) s = 45;
        if (st.cream[i] > 0 && wantC && s < 40) s = 40;
        if (st.honey[i] > 0 && wantH && s < 40) s = 40;
        if (wantJ && s < 30) {
          for (var yy = y - 1; yy >= 0; yy--) {
            var up = yy * st.w + x;
            if (st.exists[up] && st.item[up] === JAR) { s = 30; break; }
          }
        }
        if (isFruit(v) && goalLeft(st, v) && s < 20) s = 20;
        if (s === 0 && movable(v)) s = 1;
      }
      if (s === 0) continue;
      if (s > best) { best = s; list = [i]; } else if (s === best) list.push(i);
    }
    if (!list.length) return -1;
    var t = list[rngInt(st, list.length)];
    ctx.targets.push(t);
    return t;
  }

  function mostCommon(st) { return mostCommonBut(st, -1); }

  function mostCommonBut(st, skip) {
    var cnt = [0, 0, 0, 0, 0], best = -1;
    for (var i = 0; i < st.n; i++) if (isFruit(st.item[i])) cnt[st.item[i]]++;
    for (var c = 0; c < 5; c++) if (c !== skip && (best < 0 || cnt[c] > cnt[best])) best = c;
    return best;
  }

  function flyPlane(ctx, i, d, carry) {
    var st = ctx.st, x = i % st.w, y = (i - x) / st.w;
    var nb = [cellAt(st, x, y - 1), cellAt(st, x - 1, y), cellAt(st, x + 1, y), cellAt(st, x, y + 1)];
    for (var k = 0; k < 4; k++) {
      if (nb[k] < 0) continue;
      if ((k === 1 || k === 2) && Math.floor(nb[k] / st.w) !== y) continue;
      hit(ctx, nb[k], d);
    }
    var t = pickTarget(ctx, i);
    if (t < 0) return;
    push(ctx, { e: 'fly', i: i, to: t, carry: carry, d: d });
    if (carry === EMPTY) enqueue(ctx, { k: HIT, i: t, d: d + T_FLY, color: -1 });
    else enqueue(ctx, { k: carry, i: t, d: d + T_FLY, color: -1 });
  }

  function morphAndFire(ctx, i, d, kind) {
    var st = ctx.st, color = mostCommon(st), list = [], k;
    for (k = 0; k < st.n; k++) if (st.item[k] === color && !ctx.fresh[k] && st.caramel[k] === 0) list.push(k);
    push(ctx, { e: 'beam', i: i, list: list, d: d });
    for (k = 0; k < list.length; k++) {
      var c = list[k], v = kind;
      if (kind === LH) v = rngInt(st, 2) === 0 ? LH : LV;
      st.item[c] = v;
      st.ids[c] = st.nextId++;
      push(ctx, { e: 'make', i: c, id: st.ids[c], v: v, d: d + T_CHARGE + k * T_BEAM });
    }
    for (k = 0; k < list.length; k++) {
      var cc = list[k];
      enqueue(ctx, { k: st.item[cc], i: cc, d: d + T_CHARGE + list.length * T_BEAM + 0.25 + k * 0.08, color: -1, id: st.ids[cc] });
      removeItem(ctx, cc, d + T_CHARGE + list.length * T_BEAM + 0.25 + k * 0.08, 'fire', -1);
    }
  }

  function activate(ctx, a) {
    var st = ctx.st, i = a.i, d = a.d, x = i % st.w, y = (i - x) / st.w, k;
    switch (a.k) {
      case HIT: hit(ctx, i, d); break;
      case LH: sweepLine(ctx, x, y, false, d); break;
      case LV: sweepLine(ctx, x, y, true, d); break;
      case MIX: blast(ctx, i, 2, d, true); break;
      case PLANE: flyPlane(ctx, i, d, EMPTY); break;
      case JELLY: {
        var color = a.color >= 0 ? a.color : mostCommon(st), list = [];
        for (k = 0; k < st.n; k++) if (st.item[k] === color && !ctx.fresh[k]) list.push(k);
        push(ctx, { e: 'beam', i: i, list: list, d: d });
        for (k = 0; k < list.length; k++) hit(ctx, list[k], d + T_CHARGE + k * T_BEAM);
        break;
      }
      case SUPER: {
        var c1 = a.color >= 0 ? a.color : mostCommon(st), c2 = mostCommonBut(st, c1), both = [];
        for (k = 0; k < st.n; k++) if ((st.item[k] === c1 || st.item[k] === c2) && !ctx.fresh[k]) both.push(k);
        push(ctx, { e: 'beam', i: i, list: both, d: d, gold: 1 });
        for (k = 0; k < both.length; k++) hit(ctx, both[k], d + T_CHARGE + k * T_BEAM * 0.6);
        break;
      }
      case C_LL: sweepLine(ctx, x, y, false, d); sweepLine(ctx, x, y, true, d); break;
      case C_LM:
        for (k = -1; k <= 1; k++) { sweepLine(ctx, x, y + k, false, d); sweepLine(ctx, x + k, y, true, d); }
        break;
      case C_MM: blast(ctx, i, 3, d, false); break;
      case C_PP:
        hit(ctx, i, d);
        for (k = 0; k < 3; k++) flyPlane(ctx, i, d + k * 0.06, EMPTY);
        break;
      case C_PL: flyPlane(ctx, i, d, a.carry); break;
      case C_PM: flyPlane(ctx, i, d, MIX); break;
      case C_JL: morphAndFire(ctx, i, d, LH); break;
      case C_JM: morphAndFire(ctx, i, d, MIX); break;
      case C_JP: morphAndFire(ctx, i, d, PLANE); break;
      case C_JJ: {
        push(ctx, { e: 'blast', i: i, r: Math.max(st.w, st.h), d: d });
        for (k = 0; k < st.n; k++) {
          var kx = k % st.w, ky = (k - kx) / st.w;
          hit(ctx, k, d + T_CHARGE + Math.max(Math.abs(kx - x), Math.abs(ky - y)) * T_RING);
        }
        break;
      }
    }
  }

  function runQueue(ctx) {
    var guard = 0;
    while (ctx.queue.length && guard < 2000) {
      var a = ctx.queue.shift();
      activate(ctx, a);
      guard++;
    }
  }

  // Clear match groups. Power-ups appear at the swapped cell, else at a
  // freshly fallen cell, else at the corner of an L/T, else the lowest cell.
  function clearGroups(ctx, groups, pref) {
    var st = ctx.st, w = st.w;
    for (var g = 0; g < groups.length; g++) {
      var gr = groups[g], pos = -1, k, c;
      if (gr.power !== EMPTY) {
        for (k = 0; k < pref.length && pos < 0; k++) if (gr.cells.indexOf(pref[k]) >= 0 && st.caramel[pref[k]] === 0) pos = pref[k];
        if (pos < 0 && gr.power === MIX && st.caramel[gr.cross] === 0) pos = gr.cross;
        if (pos < 0) {
          var bestKey = -1;
          for (k = 0; k < gr.cells.length; k++) {
            c = gr.cells[k];
            if (st.caramel[c] > 0) continue;
            var cx = c % w, cy = (c - cx) / w;
            var key = st.moved[c] * 100000 + cy * 100 + (99 - cx);
            if (key > bestKey) { bestKey = key; pos = c; }
          }
        }
      }
      var touched = [];
      for (k = 0; k < gr.cells.length; k++) {
        c = gr.cells[k];
        var col = st.item[c];
        if (st.caramel[c] > 0) caramelHit(ctx, c, 0);
        else {
          removeItem(ctx, c, 0, pos >= 0 ? 'merge' : 'pop', pos);
          goalHit(ctx, col, c, 0);
          creamHit(ctx, c, 0);
          honeyHit(ctx, c, 0);
        }
        var x = c % w, y = (c - x) / w;
        var nb = [cellAt(st, x, y - 1), x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, cellAt(st, x, y + 1)];
        for (var q = 0; q < 4; q++) {
          var t = nb[q];
          if (t >= 0 && st.exists[t] && (st.basket[t] > 0 || isShell(st.item[t]) || st.item[t] === SAMOVAR) && touched.indexOf(t) < 0) touched.push(t);
        }
      }
      touched.sort(function (a, b) { return a - b; });
      for (k = 0; k < touched.length; k++) {
        var tc = touched[k];
        if (st.basket[tc] > 0) basketHit(ctx, tc, 0.05);
        else if (isShell(st.item[tc])) shellHit(ctx, tc, 0.05);
        else if (st.item[tc] === SAMOVAR) chargeHit(ctx, tc, 0.05);
      }
      if (pos >= 0) {
        st.item[pos] = gr.power;
        st.ids[pos] = st.nextId++;
        ctx.fresh[pos] = 1;
        push(ctx, { e: 'make', i: pos, id: st.ids[pos], v: gr.power, d: 0.12 });
      }
    }
  }

  // ---- gravity -----------------------------------------------------
  // Items fall straight down through gaps; baskets block. New fruit
  // enters from above each column segment that is open to the top.
  // A gap that nothing can reach from above (a basket or a hole sits
  // over it) takes an item sliding down from the upper left or right.
  function fixedAt(st, i) {
    return st.basket[i] > 0 || st.caramel[i] > 0 || st.item[i] === SAMOVAR;
  }

  // True when no item can fall into the empty cell i from straight above.
  function blockedAbove(st, i) {
    for (var j = i - st.w; j >= 0; j -= st.w) {
      if (!st.exists[j] || fixedAt(st, j)) return true;
      if (st.item[j] !== EMPTY) return false;
    }
    return false;
  }

  function gravity(st, keep) {
    var w = st.w, h = st.h, moves = [], spawns = [], x, y, i, k;
    if (!keep) for (i = 0; i < st.n; i++) st.moved[i] = 0;
    for (x = 0; x < w; x++) {
      var queue = [];
      for (y = h - 1; y >= 0; y--) {
        i = y * w + x;
        if (!st.exists[i]) continue;
        if (st.basket[i] > 0 || st.caramel[i] > 0 || st.item[i] === SAMOVAR) { queue = []; continue; }
        if (st.item[i] === EMPTY) { queue.push(i); continue; }
        if (queue.length) {
          var to = queue.shift();
          st.item[to] = st.item[i]; st.ids[to] = st.ids[i];
          st.item[i] = EMPTY; st.ids[i] = 0;
          st.moved[to] = 1;
          moves.push({ id: st.ids[to], from: i, to: to });
          queue.push(i);
        }
      }
      for (k = 0; k < queue.length; k++) spawns.push({ cell: queue[k], col: x, depth: queue.length - k });
    }
    var jarSlot = -1;
    if (spawns.length && st.jarQueue > 0) {
      var onBoard = 0;
      for (i = 0; i < st.n; i++) if (st.item[i] === JAR) onBoard++;
      if (onBoard < st.jarMax) jarSlot = rngInt(st, spawns.length);
    }
    for (k = 0; k < spawns.length; k++) {
      var s = spawns[k], v;
      if (k === jarSlot) { v = JAR; st.jarQueue--; } else v = rngInt(st, st.colors);
      st.item[s.cell] = v;
      st.ids[s.cell] = st.nextId++;
      st.moved[s.cell] = 1;
      s.id = st.ids[s.cell];
      s.v = v;
    }
    // Diagonal slides, lowest rows first; an item moves at most once per pass.
    var busy = [];
    for (k = 0; k < moves.length; k++) busy[moves[k].to] = 1;
    for (k = 0; k < spawns.length; k++) busy[spawns[k].cell] = 1;
    for (y = h - 1; y >= 1; y--) {
      for (x = 0; x < w; x++) {
        i = y * w + x;
        if (!st.exists[i] || st.item[i] !== EMPTY || fixedAt(st, i) || !blockedAbove(st, i)) continue;
        for (var side = 0; side < 2; side++) {
          var sx = side === 0 ? x - 1 : x + 1;
          if (sx < 0 || sx >= w) continue;
          var from = (y - 1) * w + sx;
          if (!st.exists[from] || busy[from] || fixedAt(st, from)) continue;
          var fv = st.item[from];
          if (fv === EMPTY) continue;
          st.item[i] = fv; st.ids[i] = st.ids[from];
          st.item[from] = EMPTY; st.ids[from] = 0;
          st.moved[i] = 1; busy[i] = 1;
          moves.push({ id: st.ids[i], from: from, to: i });
          break;
        }
      }
    }
    return { t: 'fall', moves: moves, spawns: spawns };
  }

  function bottomCell(st, x) {
    for (var y = st.h - 1; y >= 0; y--) { var i = y * st.w + x; if (st.exists[i]) return i; }
    return -1;
  }

  // Jars that reach the lowest cell of their column leave the board.
  function collectJars(st, steps) {
    var ctx = newWave(st), got = false;
    for (var x = 0; x < st.w; x++) {
      var b = bottomCell(st, x);
      if (b >= 0 && st.item[b] === JAR) {
        removeItem(ctx, b, 0, 'exit', -1);
        goalHit(ctx, G_JAR, b, 0);
        got = true;
      }
    }
    if (got) steps.push({ t: 'clear', ev: ctx.ev, dur: 0.45 });
    return got;
  }

  function settle(st, steps) {
    for (var guard = 0; guard < 40; guard++) {
      var f = gravity(st, guard > 0);
      var any = f.moves.length > 0 || f.spawns.length > 0;
      if (any) steps.push(f);
      if (!collectJars(st, steps) && !any) break;
    }
  }

  // Run waves until the board is quiet. first = list of activations.
  function resolve(st, first, pref, steps) {
    for (var wave = 0; wave < 60; wave++) {
      var ctx = newWave(st);
      var groups = findGroups(st);
      if (!groups.length && !(wave === 0 && first.length)) break;
      clearGroups(ctx, groups, wave === 0 ? pref : []);
      if (wave === 0) for (var k = 0; k < first.length; k++) enqueue(ctx, first[k]);
      runQueue(ctx);
      steps.push({ t: 'clear', ev: ctx.ev, dur: ctx.end });
      settle(st, steps);
    }
    if (!won(st) && !hasMove(st)) shuffle(st, steps);
  }

  // ---- moves -------------------------------------------------------
  function neighbors(st, a, b) {
    var ax = a % st.w, ay = (a - ax) / st.w, bx = b % st.w, by = (b - bx) / st.w;
    return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
  }

  function canSwap(st, a, b) {
    if (a < 0 || b < 0 || a >= st.n || b >= st.n || !neighbors(st, a, b)) return false;
    if (!st.exists[a] || !st.exists[b] || st.caramel[a] > 0 || st.caramel[b] > 0) return false;
    var u = st.item[a], v = st.item[b];
    if (!movable(u) || !movable(v)) return false;
    if (isPower(u) || isPower(v)) return true;
    if (u === v) return false;
    st.item[a] = v; st.item[b] = u;
    var ok = matchAt(st, a) || matchAt(st, b);
    st.item[a] = u; st.item[b] = v;
    return ok;
  }

  function lemonade(v) { return v === LH || v === LV; }

  function comboKind(u, v) {
    if (u === SUPER) u = JELLY;
    if (v === SUPER) v = JELLY;
    var lu = lemonade(u), lv = lemonade(v);
    if (lu && lv) return C_LL;
    if ((lu && v === MIX) || (lv && u === MIX)) return C_LM;
    if (u === MIX && v === MIX) return C_MM;
    if (u === PLANE && v === PLANE) return C_PP;
    if ((u === PLANE && lv) || (v === PLANE && lu)) return C_PL;
    if ((u === PLANE && v === MIX) || (v === PLANE && u === MIX)) return C_PM;
    if (u === JELLY && v === JELLY) return C_JJ;
    var other = u === JELLY ? v : u;
    if (lemonade(other)) return C_JL;
    if (other === MIX) return C_JM;
    return C_JP;
  }

  function begin(st) {
    st.used++;
    st.honeyCut = 0;
    return [];
  }

  // Honey creeps to one neighbouring cell after a move that cleared none.
  function spreadHoney(st, steps) {
    if (st.honeyCut || !goalLeft(st, G_HONEY)) return;
    var cand = [], w = st.w;
    for (var i = 0; i < st.n; i++) {
      if (!st.exists[i] || st.honey[i] || st.cream[i] || st.basket[i] || st.caramel[i] || st.item[i] === SAMOVAR) continue;
      var x = i % w, y = (i - x) / w;
      var nb = [cellAt(st, x, y - 1), x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, cellAt(st, x, y + 1)];
      for (var q = 0; q < 4; q++) if (nb[q] >= 0 && st.honey[nb[q]]) { cand.push(i); break; }
    }
    if (!cand.length) return;
    var c = cand[rngInt(st, cand.length)];
    st.honey[c] = 1;
    for (var k = 0; k < st.goals.length; k++) {
      if (st.goals[k].t === G_HONEY) { st.goals[k].n++; st.goals[k].total++; break; }
    }
    steps.push({ t: 'clear', ev: [{ e: 'honey', i: c, hp: 1, spread: 1, d: 0 }], dur: 0.45 });
  }

  function swap(st, a, b) {
    if (st.moves <= 0 || !canSwap(st, a, b)) return { ok: false, steps: [] };
    var steps = begin(st);
    st.moves--;
    var u = st.item[a], v = st.item[b];
    steps.push({ t: 'swap', a: a, b: b, ida: st.ids[a], idb: st.ids[b] });
    st.item[a] = v; st.item[b] = u;
    var tmp = st.ids[a]; st.ids[a] = st.ids[b]; st.ids[b] = tmp;
    var first = [];
    if (isPower(u) && isPower(v)) {
      var ctx0 = newWave(st);
      var kind = comboKind(u, v), carry = lemonade(u) ? u : (lemonade(v) ? v : EMPTY);
      removeItem(ctx0, a, 0, 'merge', b);
      removeItem(ctx0, b, 0.12, 'fire', -1);
      push(ctx0, { e: 'combo', i: b, k: kind, d: 0.12 });
      steps.push({ t: 'clear', ev: ctx0.ev, dur: 0.2 });
      first.push({ k: kind, i: b, d: 0, color: -1, carry: carry });
    } else if (isPower(u) || isPower(v)) {
      // The bonus fires where it landed; jelly takes the partner's fruit.
      var p = isPower(u) ? b : a, partner = isPower(u) ? v : u;
      first.push({ k: st.item[p], i: p, d: 0.05, color: (st.item[p] === JELLY || st.item[p] === SUPER) ? partner : -1, id: st.ids[p] });
      var ctx1 = newWave(st);
      removeItem(ctx1, p, 0, 'fire', -1);
      steps.push({ t: 'clear', ev: ctx1.ev, dur: 0.05 });
    }
    resolve(st, first, [b, a], steps);
    spreadHoney(st, steps);
    return { ok: true, steps: steps };
  }

  // Tapping a bonus spends a move and fires it in place.
  function tap(st, i) {
    if (st.moves <= 0 || i < 0 || i >= st.n || !st.exists[i] || !isPower(st.item[i]) || st.caramel[i] > 0) return { ok: false, steps: [] };
    var steps = begin(st);
    st.moves--;
    var first = [{ k: st.item[i], i: i, d: 0.05, color: -1, id: st.ids[i] }];
    var ctx = newWave(st);
    removeItem(ctx, i, 0, 'fire', -1);
    steps.push({ t: 'clear', ev: ctx.ev, dur: 0.05 });
    resolve(st, first, [], steps);
    spreadHoney(st, steps);
    return { ok: true, steps: steps };
  }

  // Tools: 0 spoon (one cell), 1 wheel (row), 2 honey (column), 3 whisk (shuffle).
  // Tools never cost a move.
  function tool(st, kind, i) {
    var steps = begin(st);
    if (kind === 3) { shuffle(st, steps); return { ok: true, steps: steps }; }
    if (i < 0 || i >= st.n || !st.exists[i]) return { ok: false, steps: [] };
    var first = [{ k: kind === 0 ? HIT : (kind === 1 ? LH : LV), i: i, d: 0, color: -1 }];
    resolve(st, first, [], steps);
    return { ok: true, steps: steps };
  }

  // Start-of-level bonuses placed on random fruit (kinds: LH, MIX, JELLY).
  function prelevel(st, kinds) {
    var ctx = newWave(st);
    for (var k = 0; k < kinds.length; k++) {
      var cells = freeFruit(ctx);
      if (!cells.length) break;
      var c = cells[rngInt(st, cells.length)], v = kinds[k];
      if (v === LH) v = rngInt(st, 2) === 0 ? LH : LV;
      st.item[c] = v;
      st.ids[c] = st.nextId++;
      ctx.fresh[c] = 1;
      push(ctx, { e: 'make', i: c, id: st.ids[c], v: v, d: k * 0.25 });
    }
    return [{ t: 'clear', ev: ctx.ev, dur: ctx.end + 0.3 }];
  }

  // Victory bonus: each move left turns a fruit into lemonade, then every
  // bonus on the board fires. Returns the number of converted moves.
  function celebrate(st) {
    var steps = [], bonus = st.moves;
    for (var round = 0; round < 6; round++) {
      var ctx = newWave(st), k, i;
      if (st.moves > 0) {
        var n = st.moves;
        for (k = 0; k < n; k++) {
          var cells = [];
          for (i = 0; i < st.n; i++) if (isFruit(st.item[i]) && st.caramel[i] === 0) cells.push(i);
          if (!cells.length) break;
          var c = cells[rngInt(st, cells.length)];
          st.item[c] = rngInt(st, 2) === 0 ? LH : LV;
          st.ids[c] = st.nextId++;
          push(ctx, { e: 'make', i: c, id: st.ids[c], v: st.item[c], d: k * 0.07, fromMoves: 1 });
          st.moves--;
        }
        st.moves = 0;
      }
      var list = [];
      for (i = 0; i < st.n; i++) if (isPower(st.item[i]) && st.caramel[i] === 0) list.push(i);
      if (!list.length) break;
      var start = ctx.end + 0.25;
      for (k = 0; k < list.length; k++) {
        var p = list[k];
        enqueue(ctx, { k: st.item[p], i: p, d: start + k * 0.1, color: -1, id: st.ids[p] });
        removeItem(ctx, p, start + k * 0.1, 'fire', -1);
      }
      runQueue(ctx);
      steps.push({ t: 'clear', ev: ctx.ev, dur: ctx.end });
      settle(st, steps);
      var rest = [];
      resolve(st, rest, [], steps);
    }
    return { steps: steps, bonus: bonus };
  }

  // ---- board checks ------------------------------------------------
  function hasMove(st) {
    for (var i = 0; i < st.n; i++) if (st.exists[i] && isPower(st.item[i]) && st.caramel[i] === 0) return true;
    return findMove(st) !== null;
  }

  // Best plain swap by match size and bonus value; null if none.
  function findMove(st) {
    var w = st.w, best = null, bestScore = -1;
    for (var i = 0; i < st.n; i++) {
      var x = i % w;
      var cand = [x < w - 1 ? i + 1 : -1, i + w < st.n ? i + w : -1];
      for (var k = 0; k < 2; k++) {
        var j = cand[k];
        if (j < 0 || !canSwap(st, i, j)) continue;
        var u = st.item[i], v = st.item[j], score;
        if (isPower(u) || isPower(v)) score = 30;
        else {
          st.item[i] = v; st.item[j] = u;
          var gs = findGroups(st);
          st.item[i] = u; st.item[j] = v;
          score = 0;
          for (var g = 0; g < gs.length; g++) score += gs[g].cells.length + (gs[g].power !== EMPTY ? 10 : 0);
        }
        if (score > bestScore) { bestScore = score; best = [i, j]; }
      }
    }
    return best;
  }

  function shuffle(st, steps) {
    var cells = [], i, k, tries;
    for (i = 0; i < st.n; i++) if (isFruit(st.item[i]) && st.caramel[i] === 0) cells.push(i);
    var before = [], ids = [];
    for (k = 0; k < cells.length; k++) { before.push(st.item[cells[k]]); ids.push(st.ids[cells[k]]); }
    var order = [];
    for (k = 0; k < cells.length; k++) order.push(k);
    var ok = false;
    for (tries = 0; tries < 40 && !ok; tries++) {
      for (k = order.length - 1; k > 0; k--) {
        var r = rngInt(st, k + 1), t = order[k]; order[k] = order[r]; order[r] = t;
      }
      for (k = 0; k < cells.length; k++) st.item[cells[k]] = before[order[k]];
      ok = findGroups(st).length === 0 && findMove(st) !== null;
    }
    var recolor = [];
    if (!ok) {
      for (tries = 0; tries < 40 && !ok; tries++) {
        reroll(st, cells);
        ok = findGroups(st).length === 0 && findMove(st) !== null;
      }
      for (k = 0; k < cells.length; k++) recolor.push({ i: cells[k], v: st.item[cells[k]] });
    }
    var moves = [];
    for (k = 0; k < cells.length; k++) {
      st.ids[cells[k]] = ids[order[k]];
      moves.push({ id: ids[order[k]], from: cells[order[k]], to: cells[k] });
    }
    steps.push({ t: 'shuffle', moves: moves, recolor: recolor });
  }

  function won(st) {
    for (var k = 0; k < st.goals.length; k++) if (st.goals[k].n > 0) return false;
    return true;
  }

  function lost(st) { return !won(st) && st.moves <= 0; }

  // Deep copy used by hints, tutorials and the test bot.
  function clone(st) {
    var g = [];
    for (var k = 0; k < st.goals.length; k++) g.push({ t: st.goals[k].t, n: st.goals[k].n, total: st.goals[k].total });
    return {
      w: st.w, h: st.h, n: st.n, seed: st.seed, nextId: st.nextId, colors: st.colors, moves: st.moves,
      exists: st.exists.slice(), item: st.item.slice(), ids: st.ids.slice(), basket: st.basket.slice(),
      cream: st.cream.slice(), moved: st.moved.slice(), caramel: st.caramel.slice(), honey: st.honey.slice(), charge: st.charge.slice(),
      goals: g, jarQueue: st.jarQueue, jarMax: st.jarMax, used: st.used, honeyCut: st.honeyCut
    };
  }

  // Swap that advances the goals the most (tutorials and strong hints).
  function goalMove(st) {
    var best = null, bestV = -1;
    for (var i = 0; i < st.n; i++) {
      var cand = [i % st.w < st.w - 1 ? i + 1 : -1, i + st.w < st.n ? i + st.w : -1];
      for (var k = 0; k < 2; k++) {
        var j = cand[k];
        if (j < 0 || !canSwap(st, i, j)) continue;
        var t = clone(st), before = 0, after = 0, g;
        for (g = 0; g < t.goals.length; g++) before += t.goals[g].n;
        swap(t, i, j);
        for (g = 0; g < t.goals.length; g++) after += t.goals[g].n;
        if (before - after > bestV) { bestV = before - after; best = [i, j]; }
      }
    }
    return best;
  }

  // Compact fingerprint for parity tests between clients.
  function digest(st) {
    var parts = [st.moves, st.seed, st.nextId];
    for (var i = 0; i < st.n; i++) parts.push(st.item[i] + ':' + st.basket[i] + ':' + st.cream[i] + ':' + st.caramel[i] + ':' + st.honey[i] + ':' + st.charge[i]);
    for (var k = 0; k < st.goals.length; k++) parts.push(st.goals[k].t + '=' + st.goals[k].n);
    return parts.join(',');
  }

  var api = {
    EMPTY: EMPTY, LH: LH, LV: LV, MIX: MIX, PLANE: PLANE, JELLY: JELLY, SUPER: SUPER, JAR: JAR, SHELL: SHELL, SAMOVAR: SAMOVAR,
    G_JAR: G_JAR, G_BASKET: G_BASKET, G_CREAM: G_CREAM, G_CARAMEL: G_CARAMEL, G_SHELL: G_SHELL, G_HONEY: G_HONEY, G_BOIL: G_BOIL,
    isShell: isShell,
    create: create, swap: swap, tap: tap, tool: tool, prelevel: prelevel, celebrate: celebrate,
    canSwap: canSwap, findMove: findMove, hasMove: hasMove, findGroups: findGroups,
    won: won, lost: lost, digest: digest, clone: clone, goalMove: goalMove, isFruit: isFruit, isPower: isPower, movable: movable,
    rngInt: rngInt
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.M3 = api;
})(this);
