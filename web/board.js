// ============================================================
// MODULE: Board view
// FILE: web/board.js
//
// PURPOSE:
// Draws the board and plays the steps returned by the rules engine
// (swap, clear waves, falls, shuffles). Handles drags, taps, hints
// and the tutorial overlay. The rules state is always ahead of the
// picture: this view keeps its own copy of what is on screen.
// ============================================================
(function () {
  'use strict';
  const PK = window.PK, ctx = PK.ctx, E = PK.E, FX = PK.FX;
  const B = PK.B = {
    st: null, rect: { x: 0, y: 0, cs: 40 }, sprites: {}, vb: [], vc: [], shake: [], goalsShown: [],
    play: null, busy: false, sel: -1, drag: null, idle: 0, hint: null, tut: null, wave: 0, skip: false, jars: false
  };
  const T_LINE = 0.045, T_FLY = 0.5, T_CHARGE = 0.3, T_BEAM = 0.035;
  const SWIRL_MAX = 3; // mixer (2) and two mixers (3) whirl; bigger blasts are jelly + jelly
  B.swirls = [];
  function swirlOf(e) {
    const x = e.i % B.st.w, y = Math.floor(e.i / B.st.w);
    for (const z of B.swirls) {
      if (e.d < z.d - 1e-6 || e.d > z.d + 1) continue;
      if (Math.max(Math.abs(x - z.cx), Math.abs(y - z.cy)) <= z.r) return z;
    }
    return null;
  }

  const FRUIT = ['t_strawberry', 't_blueberry', 't_lemon', 't_mint', 't_cookie'];
  B.spriteOf = function (v) {
    if (v >= 0 && v <= 4) return FRUIT[v];
    if (v === E.LH || v === E.LV) return 't_lemonade';
    if (v === E.MIX) return 't_mixer';
    if (v === E.PLANE) return 't_plane';
    if (v === E.JELLY) return 't_jelly';
    if (v === E.SUPER) return 't_super';
    if (v === E.JAR) return 't_jar';
    if (E.isShell(v)) return 't_shell' + (v - E.SHELL + 1);
    if (v === E.SAMOVAR) return 't_samovar';
    return null;
  };

  // ---------------------------------------------------------------- setup
  B.load = function (st) {
    B.st = st;
    B.sprites = {};
    for (let i = 0; i < st.n; i++) if (st.item[i] !== E.EMPTY) B.sprites[st.ids[i]] = { id: st.ids[i], v: st.item[i], x: i % st.w, y: Math.floor(i / st.w), s: 1 };
    B.vb = st.basket.slice();
    B.vc = st.cream.slice();
    B.vk = st.caramel.slice(); B.vh = st.honey.slice(); B.vq = st.charge.slice();
    B.shake = st.basket.map(() => -9);
    B.honeyIn = st.honey.map(() => -9);
    B.goalsShown = st.goals.map(g => g.n);
    B.play = null; B.busy = false; B.sel = -1; B.drag = null; B.idle = 0; B.hint = null; B.skip = false;
    B.jars = st.goals.some(g => g.t === E.G_JAR);
    B.top = [];
    for (let x = 0; x < st.w; x++) {
      let t = 0;
      while (t < st.h && !st.exists[t * st.w + x]) t++;
      B.top.push(t);
    }
  };

  // Keep the picture identical to the rules after every turn.
  B.sync = function () {
    const st = B.st, seen = {};
    for (let i = 0; i < st.n; i++) {
      if (st.item[i] === E.EMPTY) continue;
      const id = st.ids[i];
      seen[id] = 1;
      let sp = B.sprites[id];
      if (!sp || sp.die) sp = B.sprites[id] = { id, v: st.item[i], s: 1 };
      sp.v = st.item[i]; sp.x = i % st.w; sp.y = Math.floor(i / st.w); sp.mv = null;
    }
    for (const id in B.sprites) if (!seen[id] && !B.sprites[id].die) delete B.sprites[id];
    B.vb = st.basket.slice(); B.vc = st.cream.slice();
    B.vk = st.caramel.slice(); B.vh = st.honey.slice(); B.vq = st.charge.slice();
    B.goalsShown = st.goals.map(g => g.n);
  };

  // ---------------------------------------------------------------- geometry
  B.layout = function (x, y, w, h) {
    const st = B.st;
    const frame = Math.max(6, Math.min(14, w * 0.025));
    const cs = Math.min((w - frame * 2) / st.w, (h - frame * 2) / st.h, 78);
    const bw = cs * st.w, bh = cs * st.h;
    B.rect = { x: x + (w - bw) / 2, y: y + (h - bh) / 2, cs, w: bw, h: bh, frame };
    // Clip path for items: the union of existing cells.
    const p = new Path2D();
    for (let i = 0; i < st.n; i++) if (st.exists[i]) p.rect(B.rect.x + (i % st.w) * cs - 0.5, B.rect.y + Math.floor(i / st.w) * cs - 0.5, cs + 1, cs + 1);
    B.clipPath = p;
  };
  B.px = i => B.rect.x + (i % B.st.w + 0.5) * B.rect.cs;
  B.py = i => B.rect.y + (Math.floor(i / B.st.w) + 0.5) * B.rect.cs;
  B.cellAt = function (x, y) {
    const r = B.rect, st = B.st;
    if (!st) return -1;
    const cx = Math.floor((x - r.x) / r.cs), cy = Math.floor((y - r.y) / r.cs);
    if (cx < 0 || cy < 0 || cx >= st.w || cy >= st.h) return -1;
    const i = cy * st.w + cx;
    return st.exists[i] ? i : -1;
  };

  // ---------------------------------------------------------------- drawing
  function frameUnion(grow, fill, dy) {
    const r = B.rect, st = B.st, cs = r.cs;
    ctx.fillStyle = fill;
    for (let i = 0; i < st.n; i++) {
      if (!st.exists[i]) continue;
      const x = r.x + (i % st.w) * cs, y = r.y + Math.floor(i / st.w) * cs;
      PK.rr(x - grow, y - grow + (dy || 0), cs + grow * 2, cs + grow * 2, grow + cs * 0.12);
      ctx.fill();
    }
  }

  B.drawBoard = function () {
    const r = B.rect, st = B.st, cs = r.cs, fr = r.frame;
    ctx.save();
    if (FX.shake > 0) ctx.translate((Math.random() - 0.5) * FX.shake * 10, (Math.random() - 0.5) * FX.shake * 10);
    frameUnion(fr + 1, 'rgba(70,30,5,0.55)', 6);
    frameUnion(fr, PK.grad(0, r.y - fr, 0, r.y + r.h + fr, ['#f2b066', '#cf8238', '#a9601f']));
    frameUnion(fr * 0.45, '#5b2c0c');
    // Cells: one even colour under the fruit, no chequer pattern.
    ctx.fillStyle = '#0d7062';
    for (let i = 0; i < st.n; i++) {
      if (!st.exists[i]) continue;
      ctx.fillRect(r.x + (i % st.w) * cs - 0.5, r.y + Math.floor(i / st.w) * cs - 0.5, cs + 1, cs + 1);
    }
    // Cream under the fruit.
    for (let i = 0; i < st.n; i++) {
      if (!st.exists[i] || !B.vc[i]) continue;
      const x = B.px(i), y = B.py(i);
      if (B.vc[i] >= 2) {
        PK.fillRR(x - cs * 0.5 + 1, y - cs * 0.5 + 1, cs - 2, cs - 2, cs * 0.22, '#c43e72');
        PK.spr('t_cream', x, y - cs * 0.02, cs * 1.02);
        PK.fillRR(x - cs * 0.44, y - cs * 0.44, cs * 0.88, cs * 0.88, cs * 0.2, null, 'rgba(255,255,255,0.85)', 2);
      } else PK.spr('t_cream', x, y, cs * 1.0);
    }
    // Honey puddles (they grow in when they spread).
    for (let i = 0; i < st.n; i++) {
      if (!st.exists[i] || !B.vh[i]) continue;
      const k = PK.clamp((PK.now - B.honeyIn[i]) / 0.45, 0, 1);
      PK.spr('t_honeytile', B.px(i), B.py(i), cs * 1.02 * PK.ease.back(k), 0.95);
    }
    // Exit arrows for jam jars.
    if (B.jars) {
      for (let x = 0; x < st.w; x++) {
        let b = -1;
        for (let y = st.h - 1; y >= 0; y--) if (st.exists[y * st.w + x]) { b = y * st.w + x; break; }
        if (b < 0) continue;
        const ax = B.px(b), ay = B.py(b) + cs * 0.5 + fr * 0.5 + 3, s = Math.min(fr * 1.2, cs * 0.2) + 4 + Math.sin(PK.now * 4 + x) * 1.5;
        ctx.beginPath(); ctx.moveTo(ax - s, ay - s * 0.5); ctx.lineTo(ax + s, ay - s * 0.5); ctx.lineTo(ax, ay + s * 0.6); ctx.closePath();
        ctx.fillStyle = '#ffe36a'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#7a3d12'; ctx.stroke();
      }
    }
    // Baskets.
    for (let i = 0; i < st.n; i++) {
      if (!st.exists[i] || !B.vb[i]) continue;
      const age = PK.now - B.shake[i], wob = age < 0.3 ? Math.sin(age * 50) * (0.3 - age) * 0.5 : 0;
      const x = B.px(i), y = B.py(i);
      PK.spr('t_basket', x, y, cs * 0.98, 1, wob);
      if (B.vb[i] >= 2) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
        ctx.fillStyle = '#d8324a';
        ctx.fillRect(-cs * 0.46, -cs * 0.06, cs * 0.92, cs * 0.13);
        ctx.fillRect(-cs * 0.065, -cs * 0.42, cs * 0.13, cs * 0.82);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(-cs * 0.46, -cs * 0.06, cs * 0.92, cs * 0.03);
        ctx.beginPath(); ctx.ellipse(-cs * 0.1, -cs * 0.08, cs * 0.12, cs * 0.07, -0.5, 0, Math.PI * 2);
        ctx.ellipse(cs * 0.1, -cs * 0.08, cs * 0.12, cs * 0.07, 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4a5e'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#8a1424'; ctx.stroke();
        ctx.restore();
      }
    }
    // Selection and hint glow.
    if (B.sel >= 0 && !B.busy) glow(B.sel, '#ffd84a', 1);
    // Items.
    ctx.save();
    ctx.clip(B.clipPath);
    const list = Object.values(B.sprites);
    for (const sp of list) drawItem(sp, false);
    // Caramel glaze over locked fruit.
    for (let i = 0; i < st.n; i++) {
      if (!st.exists[i] || !B.vk[i]) continue;
      const age = PK.now - B.shake[i], wob = age < 0.3 ? Math.sin(age * 50) * (0.3 - age) * 0.4 : 0;
      PK.spr(B.vk[i] >= 2 ? 't_caramel2' : 't_caramel1', B.px(i), B.py(i), cs * 1.0, 1, wob);
    }
    ctx.restore();
    for (const sp of list) if (sp.die && sp.die.kind === 'exit') drawItem(sp, true);
    ctx.restore();
  };

  function glow(i, color, a) {
    const cs = B.rect.cs, x = B.px(i), y = B.py(i);
    ctx.globalAlpha = a;
    PK.fillRR(x - cs * 0.48, y - cs * 0.48, cs * 0.96, cs * 0.96, cs * 0.22, 'rgba(255,230,120,0.25)', color, 3);
    ctx.globalAlpha = 1;
  }

  // Current animated position of an item, in pixels.
  function place(sp) {
    const cs = B.rect.cs;
    let x = sp.x, y = sp.y, s = sp.s || 1, a = 1, rot = 0;
    if (sp.mv) {
      const m = sp.mv, k = PK.clamp((PK.now - m.t0) / m.dur, 0, 1);
      if (m.kind === 'fall') {
        const e = k * k;
        x = PK.lerp(m.x0, m.x1, e); y = PK.lerp(m.y0, m.y1, e);
        if (k >= 1 && !sp.land) sp.land = PK.now;
      } else if (m.kind === 'arc') {
        const e = PK.ease.inOut(k);
        x = PK.lerp(m.x0, m.x1, e); y = PK.lerp(m.y0, m.y1, e) - Math.sin(k * Math.PI) * 1.2;
        s *= 1 - Math.sin(k * Math.PI) * 0.3;
      } else if (m.kind === 'bounce') {
        const e = Math.sin(k * Math.PI) * 0.42;
        x = PK.lerp(m.x0, m.x1, e); y = PK.lerp(m.y0, m.y1, e);
      } else {
        const e = PK.ease.inOut(k);
        x = PK.lerp(m.x0, m.x1, e); y = PK.lerp(m.y0, m.y1, e);
      }
      // A refused swap (bounce) ends back where it started.
      if (k >= 1) { const back = m.kind === 'bounce'; sp.x = back ? m.x0 : m.x1; sp.y = back ? m.y0 : m.y1; sp.mv = null; }
    }
    if (sp.land) {
      const k = (PK.now - sp.land) / 0.16;
      if (k < 1) s *= 1 - Math.sin(k * Math.PI) * 0.08; else sp.land = 0;
    }
    if (sp.born) {
      const k = (PK.now - sp.born) / 0.32;
      if (k < 1) s *= PK.ease.back(PK.clamp(k, 0, 1)); else sp.born = 0;
    }
    if (sp.die) {
      const d = sp.die, k = PK.clamp((PK.now - d.t0) / d.dur, 0, 1);
      if (d.kind === 'pop') { s *= k < 0.3 ? 1 + k * 0.6 : (1.18 * (1 - (k - 0.3) / 0.7)); a = 1 - k * 0.3; }
      else if (d.kind === 'merge') { x = PK.lerp(x, d.tx, PK.ease.in(k)); y = PK.lerp(y, d.ty, PK.ease.in(k)); s *= 1 - k * 0.4; a = 1 - k; }
      else if (d.kind === 'fire') { s *= 1 + k * 0.5; a = 1 - k; }
      else if (d.kind === 'exit') { y += PK.ease.in(k) * 1.2; s *= 1 - k * 0.3; a = 1 - k; }
      else if (d.kind === 'swirl') {
        // Pulled into the mixer bowl: circle the centre while sinking into it.
        const e = PK.ease.in(k), ang = d.a0 + e * 5.5 + k * 1.5, rad = d.r0 * (1 - e);
        x = d.cx + Math.cos(ang) * rad; y = d.cy + Math.sin(ang) * rad;
        s *= 1 - e * 0.85; a = 1 - Math.max(0, (k - 0.65) / 0.35); rot = k * 7;
      }
      if (k >= 1) { delete B.sprites[sp.id]; return null; }
    }
    if (B.hint && !B.busy && !sp.die && (B.hint[0] === sp.cell || B.hint[1] === sp.cell)) rot = Math.sin(PK.now * 14) * 0.12 * Math.max(0, Math.sin(PK.now * 2.2));
    return { x: B.rect.x + (x + 0.5) * cs, y: B.rect.y + (y + 0.5) * cs, s, a, rot };
  }

  function drawItem(sp, outside) {
    const isExit = !!(sp.die && sp.die.kind === 'exit');
    if (isExit !== outside) return;
    sp.cell = sp.mv ? -1 : sp.y * B.st.w + sp.x;
    const p = place(sp);
    if (!p) return;
    const cs = B.rect.cs, v = sp.v, name = B.spriteOf(v);
    if (!name) return;
    if (E.isPower(v)) {
      const pulse = 0.85 + Math.sin(PK.now * 4 + sp.id) * 0.15;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cs * 0.55);
      g.addColorStop(0, 'rgba(255,245,170,' + (0.75 * pulse * p.a) + ')');
      g.addColorStop(1, 'rgba(255,220,100,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, cs * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    const size = cs * (E.isFruit(v) ? 0.9 : 0.92) * p.s;
    if (v === E.LH) {
      PK.spr(name, p.x, p.y, size * 0.86, p.a, p.rot);
      arrows(p.x, p.y, cs * p.s, false, p.a);
    } else if (v === E.LV) {
      PK.spr(name, p.x, p.y, size * 0.86, p.a, p.rot);
      arrows(p.x, p.y, cs * p.s, true, p.a);
    } else if (v === E.SAMOVAR) {
      const i = sp.y * B.st.w + sp.x, q = B.vq[i] || 0;
      PK.spr(q >= 2 ? 't_samovar_hot' : name, p.x, p.y + (q >= 2 ? Math.sin(PK.now * 30) * cs * 0.015 : 0), size, p.a, p.rot);
      for (let k = 0; k < 3; k++) {
        const dx = (k - 1) * cs * 0.2, dy = cs * 0.4;
        ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, cs * 0.07, 0, Math.PI * 2);
        ctx.fillStyle = k < q ? '#ffcf3a' : 'rgba(40,20,5,0.55)'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#5a2a08'; ctx.stroke();
      }
    } else if (v === E.PLANE) {
      FX.plane(p.x, p.y + Math.sin(PK.now * 3 + sp.id) * cs * 0.025, size * 1.02, p.a, p.rot, false, 14);
    } else PK.spr(name, p.x, p.y, size, p.a, p.rot);
  }

  function arrows(x, y, cs, vertical, a) {
    ctx.save(); ctx.translate(x, y); if (vertical) ctx.rotate(Math.PI / 2);
    ctx.globalAlpha = a;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * cs * 0.49, 0); ctx.lineTo(sgn * cs * 0.33, -cs * 0.12); ctx.lineTo(sgn * cs * 0.33, cs * 0.12); ctx.closePath();
      ctx.fillStyle = '#fff48a'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#8a4a0a'; ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- playback
  B.run = function (steps, done, opts) {
    B.play = { steps, i: -1, done, t: 0, dur: 0, evs: null, ei: 0 };
    B.busy = true; B.sel = -1; B.hint = null; B.idle = 0; B.wave = 0;
    B.skip = false;
    B.quiet = opts && opts.quiet;
    next();
  };
  B.fastForward = function () {
    if (!B.play) return;
    B.skip = true;
  };

  function next() {
    const p = B.play;
    p.i++;
    if (p.i >= p.steps.length) {
      B.play = null; B.busy = false;
      B.sync();
      if (p.done) p.done();
      return;
    }
    const s = p.steps[p.i];
    p.t = 0;
    if (B.skip) { applyQuiet(s); return next(); }
    if (s.t === 'swap') {
      for (const [id, from, to] of [[s.ida, s.a, s.b], [s.idb, s.b, s.a]]) {
        const sp = B.sprites[id];
        if (sp) sp.mv = { kind: 'slide', x0: from % B.st.w, y0: Math.floor(from / B.st.w), x1: to % B.st.w, y1: Math.floor(to / B.st.w), t0: PK.now, dur: 0.16 };
      }
      PK.sound('swap');
      p.dur = 0.16;
    } else if (s.t === 'clear') {
      p.evs = s.ev.slice().sort((a, b) => a.d - b.d);
      p.ei = 0;
      p.dur = Math.max(0.12, s.dur + 0.14);
      // Mixer zones are known up front so every hit inside can join the whirl,
      // whatever order events with equal times arrive in.
      B.swirls = s.ev.filter(e => e.e === 'blast' && e.r <= SWIRL_MAX).map(e => ({ cx: e.i % B.st.w, cy: Math.floor(e.i / B.st.w), r: e.r, d: e.d }));
      for (const z of B.swirls) p.dur = Math.max(p.dur, z.d + 0.62);
      if (s.ev.some(e => e.e === 'pop' || e.e === 'merge')) {
        B.wave++;
        // Long cascades get a word of praise and a small buzz.
        if (!B.quiet && (B.wave === 4 || B.wave === 7) && PK.S && PK.S.toast) { PK.S.toast(PK.T(B.wave === 4 ? 'yummy' : 'great')); PK.buzz(B.wave === 4 ? 25 : 45); }
      }
    } else if (s.t === 'fall') {
      let longest = 0;
      const g = 60;
      for (const m of s.moves) {
        const sp = B.sprites[m.id];
        if (!sp) continue;
        const x0 = m.from % B.st.w, y0 = Math.floor(m.from / B.st.w), x1 = m.to % B.st.w, y1 = Math.floor(m.to / B.st.w);
        const dur = Math.sqrt(2 * Math.max(0.3, y1 - y0) / g) + 0.02;
        sp.mv = { kind: 'fall', x0, y0, x1, y1, t0: PK.now, dur };
        longest = Math.max(longest, dur);
      }
      for (const n of s.spawns) {
        const x1 = n.cell % B.st.w, y1 = Math.floor(n.cell / B.st.w), y0 = B.top[n.col] - n.depth;
        const dur = Math.sqrt(2 * (y1 - y0) / g) + 0.02;
        B.sprites[n.id] = { id: n.id, v: n.v, x: x1, y: y0, s: 1, mv: { kind: 'fall', x0: x1, y0, x1, y1, t0: PK.now, dur } };
        longest = Math.max(longest, dur);
      }
      p.dur = longest + 0.03;
    } else if (s.t === 'shuffle') {
      for (const m of s.moves) {
        const sp = B.sprites[m.id];
        if (!sp) continue;
        sp.mv = { kind: 'arc', x0: m.from % B.st.w, y0: Math.floor(m.from / B.st.w), x1: m.to % B.st.w, y1: Math.floor(m.to / B.st.w), t0: PK.now, dur: 0.55 };
      }
      for (const r of s.recolor) {
        const id = B.st.ids[r.i], sp = B.sprites[id];
        if (sp) sp.v = r.v;
      }
      if (PK.S && PK.S.toast) PK.S.toast(PK.T('shuffling'));
      PK.sound('swap', 0.7);
      p.dur = 0.6;
    }
  }

  // Skip mode: update the view state without effects.
  function applyQuiet(s) {
    if (s.t === 'clear') {
      for (const e of s.ev) {
        if (e.e === 'basket') B.vb[e.i] = e.hp;
        else if (e.e === 'cream') B.vc[e.i] = e.hp;
        else if (e.e === 'caramel') B.vk[e.i] = e.hp;
        else if (e.e === 'honey') B.vh[e.i] = e.hp;
        else if (e.e === 'charge') B.vq[e.i] = e.hp % 3;
        else if (e.e === 'goal') { B.goalsShown[e.g] = Math.max(0, B.goalsShown[e.g] - 1); }
      }
    }
  }

  B.update = function (dt) {
    const p = B.play;
    if (!p) {
      if (B.st && !B.busy && !B.tut && PK.S && PK.S.canHint()) {
        B.idle += dt;
        if (B.idle > 6 && !B.hint) {
          const m = E.findMove(B.st);
          if (m) B.hint = m;
          else for (let i = 0; i < B.st.n; i++) if (E.isPower(B.st.item[i])) { B.hint = [i, i]; break; }
        }
      }
      return;
    }
    if (B.skip) { applyQuiet(p.steps[p.i]); FX.clear(); next(); return; }
    p.t += dt;
    const s = p.steps[p.i];
    if (s && s.t === 'clear') {
      while (p.ei < p.evs.length && p.evs[p.ei].d <= p.t) apply(p.evs[p.ei++]);
    }
    if (p.t >= p.dur) {
      if (s && s.t === 'clear') while (p.ei < p.evs.length) apply(p.evs[p.ei++]);
      next();
    }
  };

  function cellPx(i) { return [B.px(i), B.py(i)]; }

  function apply(e) {
    const cs = B.rect.cs;
    const sp = e.id ? B.sprites[e.id] : null;
    switch (e.e) {
      case 'pop': {
        const z = swirlOf(e);
        if (z) {
          const x0 = e.i % B.st.w, y0 = Math.floor(e.i / B.st.w);
          if (sp) sp.die = { kind: 'swirl', t0: PK.now, dur: 0.55, cx: z.cx, cy: z.cy, a0: Math.atan2(y0 - z.cy, x0 - z.cx), r0: Math.hypot(x0 - z.cx, y0 - z.cy) };
          if (e.v >= 0 && e.v <= 4) FX.spin(B.px(e.i), B.py(e.i), B.rect.x + (z.cx + 0.5) * cs, B.rect.y + (z.cy + 0.5) * cs, 4, cs * 3, cs * 0.09, { color: FX.JUICE[e.v] });
          break;
        }
        if (sp) sp.die = { kind: 'pop', t0: PK.now, dur: 0.24 };
        const [x, y] = cellPx(e.i);
        if (e.v >= 0 && e.v <= 4) { FX.burst(x, y, FX.JUICE[e.v], 7, cs * 4, cs * 0.09); FX.sparks(x, y, 2, cs * 2.2, cs * 0.3); }
        PK.sound('pop', 1 + Math.min(10, B.wave - 1) * 0.07, 0.6);
        break;
      }
      case 'merge': {
        if (sp && e.to >= 0) sp.die = { kind: 'merge', t0: PK.now, dur: 0.16, tx: e.to % B.st.w, ty: Math.floor(e.to / B.st.w) };
        else if (sp) sp.die = { kind: 'pop', t0: PK.now, dur: 0.24 };
        PK.sound('pop', 1 + Math.min(10, B.wave - 1) * 0.07, 0.5);
        break;
      }
      case 'fire': {
        // A mixer hands over to its whirlpool, which draws the spinning mixer itself.
        if (sp) sp.die = { kind: 'fire', t0: PK.now, dur: e.v === E.MIX ? 0.08 : 0.18 };
        const [x, y] = cellPx(e.i);
        if (e.v !== E.MIX) FX.flash(x, y, cs * 0.9, 0.25);
        break;
      }
      case 'exit': {
        if (sp) sp.die = { kind: 'exit', t0: PK.now, dur: 0.4 };
        const [x, y] = cellPx(e.i);
        FX.sparks(x, y + cs * 0.4, 8, cs * 3, cs * 0.35);
        PK.sound('jar');
        break;
      }
      case 'make': {
        const x = e.i % B.st.w, y = Math.floor(e.i / B.st.w);
        const old = Object.values(B.sprites).find(s2 => !s2.die && !s2.mv && s2.x === x && s2.y === y && s2.id !== e.id);
        if (old) old.die = { kind: 'fire', t0: PK.now, dur: 0.15 };
        B.sprites[e.id] = { id: e.id, v: e.v, x, y, s: 1, born: PK.now };
        const [px, py] = cellPx(e.i);
        if (e.from !== undefined) { const [fx, fy] = cellPx(e.from); FX.beam(fx, fy, px, py, 0, 0.25); }
        FX.ring(px, py, cs * 0.2, cs * 0.9, 0.35, '#fff6b0', 5);
        FX.sparks(px, py, 5, cs * 2.5, cs * 0.35);
        PK.sound(e.fromMoves ? 'click' : 'make', e.fromMoves ? 1.4 : 1);
        break;
      }
      case 'basket': {
        B.vb[e.i] = e.hp; B.shake[e.i] = PK.now;
        const [x, y] = cellPx(e.i);
        const z = swirlOf(e);
        if (z) { FX.spin(x, y, B.rect.x + (z.cx + 0.5) * cs, B.rect.y + (z.cy + 0.5) * cs, e.hp ? 4 : 9, cs * 3.2, cs * 0.35, { sprite: 'fx_wicker' }); PK.sound('basket', 1.2, 0.5); break; }
        FX.debris(x, y, 'fx_wicker', e.hp ? 4 : 10, cs * 3.5, cs * 0.35);
        PK.sound('basket', e.hp ? 1.2 : 1);
        break;
      }
      case 'cream': {
        B.vc[e.i] = e.hp;
        const [x, y] = cellPx(e.i);
        const z = swirlOf(e);
        if (z) { FX.spin(x, y, B.rect.x + (z.cx + 0.5) * cs, B.rect.y + (z.cy + 0.5) * cs, 4, cs * 3, cs * 0.4, { sprite: 'fx_cream' }); break; }
        FX.debris(x, y, 'fx_cream', 5, cs * 3, cs * 0.4);
        PK.sound('cream');
        break;
      }
      case 'caramel': {
        B.vk[e.i] = e.hp; B.shake[e.i] = PK.now;
        const [x, y] = cellPx(e.i);
        FX.debris(x, y, 'fx_chip', e.hp ? 4 : 8, cs * 3, cs * 0.3);
        FX.flash(x, y, cs * 0.8, 0.2);
        PK.sound('basket', 1.5, 0.6);
        break;
      }
      case 'honey': {
        B.vh[e.i] = e.hp;
        const [x, y] = cellPx(e.i);
        if (e.spread) { B.honeyIn[e.i] = PK.now; FX.ring(x, y, cs * 0.2, cs * 0.7, 0.4, '#ffc12e', 5); PK.sound('cream', 0.7); }
        else { FX.burst(x, y, '#ffb21e', 6, cs * 3, cs * 0.1); PK.sound('cream', 1.2, 0.6); }
        break;
      }
      case 'shell': {
        if (sp && e.hp > 0) sp.v = E.SHELL + e.hp - 1;
        const [x, y] = cellPx(e.i);
        FX.debris(x, y, 'fx_chip', e.hp ? 5 : 11, cs * 3.5, cs * 0.35);
        FX.shake = Math.max(FX.shake, 0.1);
        PK.sound('basket', 0.8);
        break;
      }
      case 'crack': {
        if (sp) sp.die = { kind: 'pop', t0: PK.now, dur: 0.22 };
        break;
      }
      case 'charge': {
        B.vq[e.i] = e.hp % 3;
        const [x, y] = cellPx(e.i);
        FX.ring(x, y, cs * 0.3, cs * 0.8, 0.3, '#ffd76a', 5);
        PK.sound('click', 0.8 + e.hp * 0.15);
        break;
      }
      case 'boil': {
        const [x, y] = cellPx(e.i);
        FX.flash(x, y, cs * 1.6, 0.35);
        FX.ring(x, y, cs * 0.3, cs * 1.8, 0.45, '#ffffff', 9);
        FX.burst(x, y - cs * 0.3, '#ffffff', 10, cs * 3, cs * 0.12);
        FX.shake = Math.max(FX.shake, 0.2);
        PK.sound('make', 0.7);
        PK.buzz(20);
        break;
      }
      case 'goal': {
        const [x, y] = cellPx(e.i);
        const to = PK.S.goalSlot(e.g);
        const name = PK.S.goalSprite(e.v);
        FX.fly(name, x, y, to.x, to.y, cs * 0.8, 0.5 + Math.random() * 0.12, 0.05, () => {
          B.goalsShown[e.g] = Math.max(0, B.goalsShown[e.g] - 1);
          PK.S.bumpGoal(e.g);
          PK.sound('goal', 1 + Math.random() * 0.2, 0.5);
        }, to.size);
        break;
      }
      case 'line': {
        const x = B.rect.x + (e.x + 0.5) * cs, y = B.rect.y + (e.y + 0.5) * cs;
        FX.streak(x, y, !!e.vert, cs / T_LINE, Math.max(B.st.w, B.st.h) * cs, { x: B.rect.x - 20, y: B.rect.y - 20, w: B.rect.w + 40, h: B.rect.h + 40 });
        FX.pop('p_lem_splash', x, y, cs * 0.6, cs * 1.5, 0.4);
        FX.debris(x, y, 'p_lem_bits', 3, cs * 4, cs * 0.5);
        FX.shake = Math.max(FX.shake, 0.25);
        PK.sound('line'); PK.buzz(15);
        break;
      }
      case 'blast': {
        const [x, y] = cellPx(e.i);
        if (e.r <= SWIRL_MAX) {
          // The mixer stirs instead of exploding: a whirlpool that pulls fruit in.
          FX.swirl(x, y, cs * (e.r + 0.55), 0.8, cs);
          FX.spin(x + cs * 0.4, y, x, y, 10, cs * 4, cs * 0.12, { color: '#fff3d6' });
          FX.spin(x - cs * 0.4, y, x, y, 8, cs * 4, cs * 0.12, { color: '#ffb3cc' });
          FX.shake = Math.max(FX.shake, 0.12);
          PK.sound('mix');
          PK.buzz(25);
          break;
        }
        const big = e.r >= 3;
        FX.flash(x, y, cs * (e.r + 1), 0.4);
        FX.ring(x, y, cs * 0.3, cs * (e.r + 0.6), 0.45, '#fff3b0', big ? 14 : 9);
        FX.sparks(x, y, big ? 22 : 12, cs * 6, cs * 0.45);
        FX.shake = Math.max(FX.shake, big ? 0.8 : 0.5);
        PK.sound('blast');
        PK.buzz(big ? 60 : 30);
        break;
      }
      case 'fly': {
        const [x0, y0] = cellPx(e.i), [x1, y1] = cellPx(e.to);
        FX.flight('t_plane', x0, y0, x1, y1, T_FLY, cs * 0.95, e.carry >= 0 ? B.spriteOf(e.carry) : null);
        FX.pop('p_poof', x0, y0, cs * 0.6, cs * 1.3, 0.4, 0, 0.5);
        FX.pop('p_poof', x1, y1, cs * 0.5, cs * 1.5, 0.45, T_FLY, 0.5);
        PK.sound('plane'); PK.buzz(15);
        break;
      }
      case 'beam': {
        const [x0, y0] = cellPx(e.i);
        FX.flash(x0, y0, cs * 1.4, T_CHARGE + 0.1);
        FX.pop('p_glow', x0, y0, cs * 0.8, cs * 2.8, T_CHARGE + 0.35, 0, 1.5, true);
        FX.pop('p_confetti', x0, y0, cs * 0.8, cs * 2.4, 0.7, T_CHARGE, 0.6);
        FX.ring(x0, y0, cs * 1.2, cs * 0.2, T_CHARGE, e.gold ? '#ffd23a' : '#ff9ae6', 6);
        e.list.forEach((t, k) => { const [x1, y1] = cellPx(t); FX.beam(x0, y0, x1, y1, T_CHARGE + k * T_BEAM * (e.gold ? 0.6 : 1), 0.28); });
        PK.sound('jelly'); PK.buzz(40);
        break;
      }
      case 'combo': {
        const [x, y] = cellPx(e.i);
        FX.flash(x, y, cs * 2, 0.35);
        FX.ring(x, y, cs * 0.3, cs * 1.6, 0.35, '#ffffff', 10);
        PK.sound('make', 0.8);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- input
  function neighbor(a, b) {
    const w = B.st.w;
    return Math.abs(a % w - b % w) + Math.abs(Math.floor(a / w) - Math.floor(b / w)) === 1;
  }
  B.allowed = function (a, b) {
    if (!B.tut || !B.tut.move) return true;
    const [x, y] = B.tut.move;
    return (a === x && b === y) || (a === y && b === x);
  };

  B.down = function (x, y) {
    if (!B.st || B.busy) return false;
    const c = B.cellAt(x, y);
    if (c < 0) return false;
    B.idle = 0; B.hint = null;
    if (PK.S.tool >= 0) { PK.S.useTool(c); return true; }
    if (B.tut && B.tut.move && B.tut.move.indexOf(c) < 0) return true;
    B.drag = { cell: c, x, y, moved: false };
    return true;
  };
  B.move = function (x, y) {
    const d = B.drag;
    if (!d || d.moved || B.busy) return;
    const dx = x - d.x, dy = y - d.y, m = Math.max(Math.abs(dx), Math.abs(dy));
    if (m < B.rect.cs * 0.32) return;
    d.moved = true;
    const w = B.st.w, cx = d.cell % w;
    let j;
    if (Math.abs(dx) > Math.abs(dy)) j = dx > 0 ? (cx < w - 1 ? d.cell + 1 : -1) : (cx > 0 ? d.cell - 1 : -1);
    else j = dy > 0 ? d.cell + w : d.cell - w;
    if (j < 0 || j >= B.st.n || !B.st.exists[j]) return;
    B.sel = -1;
    attempt(d.cell, j);
  };
  B.up = function (x, y) {
    const d = B.drag;
    B.drag = null;
    if (!d || d.moved || B.busy) return;
    const c = B.cellAt(x, y);
    if (c !== d.cell) return;
    if (B.sel >= 0 && B.sel !== c && neighbor(B.sel, c)) { const a = B.sel; B.sel = -1; attempt(a, c); return; }
    if (B.st.caramel[c]) { B.sel = -1; B.shake[c] = PK.now; PK.sound('bad', 1.2, 0.5); return; }
    if (E.isPower(B.st.item[c]) && (!B.tut || !B.tut.move)) { B.sel = -1; PK.S.tapPower(c); return; }
    if (!E.movable(B.st.item[c])) { B.sel = -1; return; }
    B.sel = B.sel === c ? -1 : c;
    PK.sound('click', 1.2, 0.4);
  };

  function attempt(a, b) {
    if (!B.allowed(a, b)) { bounce(a, b); return; }
    if (!E.canSwap(B.st, a, b)) { bounce(a, b); return; }
    PK.S.swap(a, b);
  }

  // Refused swap: both items nudge toward each other and return.
  function bounce(a, b) {
    const w = B.st.w;
    for (const [i, j] of [[a, b], [b, a]]) {
      const sp = Object.values(B.sprites).find(s => !s.die && !s.mv && s.x === i % w && s.y === Math.floor(i / w));
      if (sp) sp.mv = { kind: 'bounce', x0: i % w, y0: Math.floor(i / w), x1: j % w, y1: Math.floor(j / w), t0: PK.now, dur: 0.26 };
    }
    PK.sound('bad');
  }

  // ---------------------------------------------------------------- tutorial
  B.drawTutorial = function () {
    const t = B.tut;
    if (!t || B.busy) return;
    const cs = B.rect.cs;
    if (t.move) {
      const [a, b] = t.move;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, PK.W, PK.H);
      for (const i of [a, b]) PK.rrPath(B.px(i) - cs * 0.52, B.py(i) - cs * 0.52, cs * 1.04, cs * 1.04, cs * 0.2);
      ctx.fillStyle = 'rgba(10,30,25,0.55)';
      ctx.fill('evenodd');
      ctx.restore();
      for (const i of [a, b]) glow(i, '#fff2a0', 0.6 + Math.sin(PK.now * 6) * 0.4);
      const k = (PK.now % 1.6) / 1.6, e = PK.ease.inOut(PK.clamp(k * 1.4, 0, 1));
      const hx = PK.lerp(B.px(a), B.px(b), e) + cs * 0.25, hy = PK.lerp(B.py(a), B.py(b), e) + cs * 0.35;
      PK.spr('hand', hx, hy, cs * 1.1, k > 0.85 ? (1 - k) / 0.15 : 1, -0.3);
    }
    if (t.text) PK.S.bubble(PK.T(t.text), B.rect.y - 12, true);
  };
})();
