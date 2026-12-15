// ============================================================
// MODULE: Screens and game flow
// FILE: web/screens.js
//
// PURPOSE:
// Home (the cafe under the hazel tree and its tasks), the level
// screen (goals, moves, tools), every pop-up window and the flow
// between them: start, turns, victory bonus, out of moves, lives,
// coins, stars, chapters and tutorials.
// ============================================================
(function () {
  'use strict';
  const T = (k, p) => window.PK.T(k, p);
  const PK = window.PK, ctx = PK.ctx, E = PK.E, FX = PK.FX, B = PK.B, META = PK.META, EC = META.economy;
  const S = PK.S = {
    screen: 'home', pops: [], tool: -1, lvl: null, st: null, bumps: {}, goalPos: [], toastMsg: '', toastT: -9,
    banner: null, skipHint: false, fadeT: -9, coinsShown: PK.P.coins, starsShown: PK.P.stars, pan: null,
    building: null, sceneFade: null, homePointer: false, cont: 0
  };
  const P = () => PK.P;
  const L = PK.L, ST = PK.store;
  const TIER_TONE = { '': 'green', hard: 'plum', super: 'berry' };
  const TIER_ICON = { hard: 'i_hard', super: 'i_super' };

  // ---------------------------------------------------------------- helpers
  S.goalSprite = code => (META.goals[String(code)] || {}).sprite || 't_strawberry';
  S.goalSlot = g => S.goalPos[g] || { x: PK.W / 2, y: 40, size: 30 };
  S.bumpGoal = g => { S.bumps[g] = PK.now; };
  S.toast = msg => { S.toastMsg = msg; S.toastT = PK.now; };
  S.canHint = () => S.screen === 'play' && !S.pops.length && !S.banner && S.tool < 0;
  S.levelDef = function (n) {
    const L = PK.LEVELS;
    if (n <= L.length) return L[n - 1];
    const base = L[50 + (n - L.length - 1) % (L.length - 50)];
    return Object.assign({}, base, { id: n, moves: Math.max(15, base.moves - 2), tutorial: null, unlock: null });
  };
  S.open = function (kind, data) { S.pops.push(Object.assign({ kind, t0: PK.now }, data || {})); };
  S.close = function () { S.pops.pop(); };
  S.closeAll = function () { S.pops.length = 0; };

  // ---------------------------------------------------------------- popup frame
  function card(w, h, title, onClose) {
    const p = S.pops[S.pops.length - 1];
    const W = PK.W, H = PK.H;
    w = Math.min(w, W - 24); h = Math.min(h, H - 30);
    const x = (W - w) / 2, y = (H - h) / 2 + 12;
    const k = PK.clamp((PK.now - p.t0) / 0.28, 0, 1), s = PK.ease.back(k);
    ctx.fillStyle = 'rgba(8,30,24,' + (0.62 * Math.min(1, k * 2)) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, y + h / 2); ctx.scale(s, s); ctx.translate(-W / 2, -y - h / 2);
    PK.wood(x, y, w, h, 26);
    PK.paper(x + 8, y + 8, w - 16, h - 16, 20);
    if (title) ribbon(title, W / 2, y + 4, Math.min(w * 0.86, 330));
    return { x, y, w, h, s, after: () => {
      if (onClose) {
        PK.spr('close', x + w - 10, y + 10, 48);
        PK.zone('pop-close', x + w - 36, y - 16, 52, 52, onClose);
      }
      ctx.restore();
    } };
  }
  function ribbon(text, cx, y, w) {
    const h = 48;
    ctx.fillStyle = '#0a5a4c';
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sgn * (w / 2 - 6), y - h / 2 + 8);
      ctx.lineTo(cx + sgn * (w / 2 + 22), y - h / 2 + 8);
      ctx.lineTo(cx + sgn * (w / 2 + 10), y + 2 + 8);
      ctx.lineTo(cx + sgn * (w / 2 + 22), y + h / 2 + 8);
      ctx.lineTo(cx + sgn * (w / 2 - 6), y + h / 2 + 8);
      ctx.fill();
    }
    PK.fillRR(cx - w / 2, y - h / 2 + 3, w, h, 12, '#05403a');
    PK.fillRR(cx - w / 2, y - h / 2, w, h, 12, PK.grad(0, y - h / 2, 0, y + h / 2, ['#3cc4a0', '#16927a', '#0b6d5c']), '#fff0b8', 2);
    PK.text(text, cx, y + 1, 26, '#fffdf0', { weight: 900, maxW: w - 24, stroke: '#064a40', strokeW: 4 });
  }
  function goalRow(goals, cx, y, size, counts) {
    const n = goals.length, gap = size * 1.55, x0 = cx - (n - 1) * gap / 2;
    goals.forEach((g, k) => {
      const x = x0 + k * gap;
      PK.fillRR(x - size * 0.7, y - size * 0.62, size * 1.4, size * 1.24, size * 0.3, 'rgba(160,100,40,0.14)');
      PK.spr(S.goalSprite(g.t), x, y - size * 0.08, size);
      const c = counts ? counts[k] : g.n;
      if (c > 0) PK.text(c, x + size * 0.42, y + size * 0.38, size * 0.48, '#fffdf0', { weight: 900, stroke: '#5a2a08', strokeW: 4 });
      else PK.spr('check', x + size * 0.38, y + size * 0.34, size * 0.6);
    });
  }

  // ---------------------------------------------------------------- top bar
  function topBar(y, inPlay) {
    const W = PK.W, h = 36, gap = 8;
    const lives = PK.lives(), avail = W - 24 - 46;
    const w = Math.min(150, (avail - gap * 2) / 3);
    let x = 12;
    const lifeLabel = L.infinite() ? '∞ ' + PK.clock(L.infLeft()) : lives >= EC.maxLives ? lives + '' : lives + '  ' + PK.clock(PK.nextLifeIn());
    PK.pill('pill-lives', x, y, w, h, L.infinite() ? 'i_inf' : 'life', lifeLabel, () => S.open('lives'), false);
    x += w + gap;
    S.coinsShown += (P().coins - S.coinsShown) * Math.min(1, PK.dt * 8);
    if (Math.abs(P().coins - S.coinsShown) < 0.5) S.coinsShown = P().coins;
    PK.pill('pill-coins', x, y, w, h, 'coin', Math.round(S.coinsShown), () => S.open('bank'), true);
    S.coinPos = { x: x + h * 0.32, y: y + h / 2 };
    x += w + gap;
    PK.pill('pill-stars', x, y, w, h, 'star', S.starsShown, () => S.openTasks(), false);
    S.starPos = { x: x + h * 0.32, y: y + h / 2 };
    PK.roundButton('gear', W - 12 - 21, y + h / 2, 42, 'gear', () => S.open(inPlay ? 'pause' : 'settings'), { iconScale: 0.72 });
  }

  // ================================================================ HOME
  function homeLayout() {
    const W = PK.W, H = PK.H, wide = W > H * 0.9 && W >= 600;
    const ch = PK.chapter(), im = PK.img[ch.scene];
    if (wide) return { wide, im, sx: 0, sy: 0, sw: W, sh: H, panel: { w: Math.min(400, W * 0.42), h: Math.min(330, H - 90) } };
    const sh = Math.round(H * PK.clamp(0.6 - (H / W - 1.6) * 0.04, 0.5, 0.64));
    return { wide, im, sx: 0, sy: 0, sw: W, sh, panel: null };
  }

  // Cover scale with horizontal panning on narrow screens.
  function sceneView(L) {
    const im = L.im, s = Math.max(L.sw / im.width, L.sh / im.height);
    const vw = im.width * s, vh = im.height * s;
    if (!S.pan || S.pan.scene !== PK.chapter().scene) S.pan = { scene: PK.chapter().scene, x: PK.chapter().focus || 0.5, v: 0 };
    const maxOff = Math.max(0, vw - L.sw);
    const ox = L.sx - maxOff * S.pan.x, oy = L.sy - Math.max(0, vh - L.sh) * 0.55;
    return { s, vw, vh, ox, oy, maxOff };
  }

  function drawScene(L) {
    const v = sceneView(L), ch = PK.chapter();
    ctx.save();
    ctx.beginPath(); ctx.rect(L.sx, L.sy, L.sw, L.sh); ctx.clip();
    if (S.sceneFade) {
      const k = (PK.now - S.sceneFade.t0) / 1.2;
      const old = PK.img[S.sceneFade.from];
      ctx.drawImage(L.im, v.ox, v.oy, v.vw, v.vh);
      if (k < 1) {
        const s2 = Math.max(L.sw / old.width, L.sh / old.height);
        ctx.globalAlpha = 1 - PK.ease.inOut(k);
        ctx.drawImage(old, L.sx - Math.max(0, old.width * s2 - L.sw) * 0.5, L.sy - Math.max(0, old.height * s2 - L.sh) * 0.55, old.width * s2, old.height * s2);
        ctx.globalAlpha = 1;
      } else S.sceneFade = null;
    } else ctx.drawImage(L.im, v.ox, v.oy, v.vw, v.vh);
    // Renovated areas: the finished part of the "after" picture fades in.
    if (ch.after) {
      const after = PK.img[ch.after], sx = after.width / L.im.width;
      for (const ti of P().built) {
        const z = ch.tasks[ti] && ch.tasks[ti].zone;
        if (!z) continue;
        let a = 1;
        if (S.building && S.building.task === ti) { a = PK.clamp((PK.now - S.building.t0) / 0.9, 0, 1); if (a <= 0) continue; }
        ctx.globalAlpha = PK.ease.inOut(a);
        ctx.drawImage(after, z[0] * after.width, z[1] * after.height, z[2] * after.width, z[3] * after.height,
          v.ox + z[0] * v.vw, v.oy + z[1] * v.vh, z[2] * v.vw, z[3] * v.vh);
        ctx.globalAlpha = 1;
        void sx;
      }
    }
    // Props for finished tasks.
    for (const ti of P().built) {
      const task = ch.tasks[ti];
      if (!task || !task.props) continue;
      let a = 1, sc = 1;
      if (S.building && S.building.task === ti) {
        const k = (PK.now - S.building.t0) / 0.7;
        if (k < 0) continue;
        sc = Math.max(0.01, PK.ease.back(PK.clamp(k, 0, 1))); a = PK.clamp(k * 3, 0, 1);
      }
      for (const pr of task.props) {
        const x = v.ox + pr[1] * v.vw, y = v.oy + pr[2] * v.vh, size = pr[3] * v.vw * sc;
        ctx.globalAlpha = 0.35 * a;
        ctx.fillStyle = '#3a1a05';
        ctx.beginPath(); ctx.ellipse(x, y + size * 0.42, size * 0.42, size * 0.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        PK.spr(pr[0], x, y, size, a);
      }
    }
    ctx.restore();
    S.view = v;
  }

  function homeDraw() {
    const W = PK.W, H = PK.H, L = homeLayout();
    ctx.fillStyle = '#0d5a49'; ctx.fillRect(0, 0, W, H);
    drawScene(L);
    // Soft vignette under the top bar.
    ctx.fillStyle = PK.grad(0, 0, 0, 90, ['rgba(40,20,5,0.45)', 'rgba(40,20,5,0)']);
    ctx.fillRect(0, 0, W, 90);
    PK.zone('scene-pan', L.sx, L.sy + 56, L.sw, L.sh - 56, null, { pan: true });
    const ch = PK.chapter(), done = P().built.length, total = ch.tasks.length;
    let px, py, pw, ph;
    if (L.wide) { pw = L.panel.w; ph = L.panel.h; px = W - pw - 18; py = H - ph - 18; }
    else { px = 8; py = L.sh - 26; pw = W - 16; ph = H - py - 8; }
    ctx.fillStyle = 'rgba(0,0,0,0)';
    if (!L.wide) PK.gingham(0, L.sh - 8, W, H - L.sh + 8, 16);
    PK.wood(px, py, pw, ph, 24);
    PK.paper(px + 7, py + 7, pw - 14, ph - 14, 19);
    const cx = px + pw / 2, inner = pw - 40;
    const u = Math.min(ph / 290, 1.25);
    let y = py + 30 * u;
    PK.text(T('chapter', { n: P().chapter + 1, name: PK.chText('name') }), cx, y, 22 * u, '#0b5a4c', { weight: 900, maxW: inner });
    y += 34 * u;
    const story = PK.chText(PK.chapterDone() ? 'done' : 'story');
    const sl = PK.wrap(story, inner, 15.5 * u, 700).length;
    PK.para(story, cx, y + (sl - 1) * 9.5 * u, inner, 15.5 * u, '#6b3410');
    y += (24 + sl * 19) * u;
    // Progress bar of the chapter.
    const bw = inner * 0.82, bx = cx - bw / 2 + 14, bh = 20 * u;
    PK.fillRR(bx, y - bh / 2, bw, bh, bh / 2, '#e2c99a', '#a2601f', 1.5);
    if (done) PK.fillRR(bx + 2, y - bh / 2 + 2, Math.max(bh - 4, (bw - 4) * done / total), bh - 4, (bh - 4) / 2, PK.grad(0, y - bh / 2, 0, y + bh / 2, ['#9be35d', '#3fae3a']));
    PK.text(done + ' / ' + total, bx + bw / 2, y + 1, 13 * u, '#4a2208', { weight: 900 });
    PK.spr('t_basket', bx - 18, y, 36 * u);
    y += 34 * u;
    const bH = Math.min(64, 58 * u), gap = 10;
    const lw = (inner - gap) * 0.58, tw = inner - gap - lw;
    const lx = cx - inner / 2;
    const n = P().level, tier = P().run ? '' : PK.L.tierOf(S.levelDef(n));
    const playLabel = P().run ? T('continue') : T('level', { n });
    PK.button('play', playLabel, lx, y, lw, bH, () => S.openStart(), TIER_TONE[tier], { pulse: !S.pops.length, size: 26 * Math.min(1, u), icon: TIER_ICON[tier] });
    if (tier) PK.text(T(tier === 'hard' ? 'tierHard' : 'tierSuper'), lx + lw / 2, y - 9 * u, 12 * u, tier === 'hard' ? '#7a32c2' : '#c8323f', { weight: 900, maxW: lw });
    const canBuild = !PK.chapterDone() && nextTaskCost() <= P().stars;
    PK.button('tasks', T('tasks'), lx + lw + gap, y, tw, bH, () => S.openTasks(), 'teal', { icon: 'star', pulse: canBuild && !S.pops.length, size: 19 * Math.min(1, u) });
    if (P().stars > 0) PK.badge(lx + lw + gap + tw - 6, y + 4, 13, P().stars, '#ff5a5a');
    S.tasksBtn = { x: lx + lw + gap + tw / 2, y: y + bH / 2 };
    y += bH + 18 * u;
    const lives = PK.lives();
    const note = !PK.storage ? T('noStorage') : lives < EC.maxLives ? T('nextLife', { t: PK.clock(PK.nextLifeIn()) }) : T('cafeWaits');
    if (y < py + ph - 12) PK.text(note, cx, Math.min(y, py + ph - 22), 13 * u, '#8a5a2a', { weight: 700, maxW: inner });
    liveIcons(L.wide ? 0 : 0, 64, L.wide ? PK.W - (L.panel.w + 30) : PK.W, (L.wide ? PK.H : L.sh) - 70);
    topBar(10, false);
    if (S.homePointer && canBuild && !S.pops.length) {
      const k = (PK.now * 1.4) % 1;
      PK.spr('hand', S.tasksBtn.x + 18, S.tasksBtn.y + 26 + Math.sin(k * Math.PI * 2) * 8, 54, 1, -0.4);
    }
    if (S.building) {
      const k = PK.now - S.building.t0;
      if (k > 0 && !S.building.fx) {
        S.building.fx = true;
        const task = ch.tasks[S.building.task], v = S.view;
        const spots = task.props || [[null, task.zone[0] + task.zone[2] * 0.3, task.zone[1] + task.zone[3] * 0.5], [null, task.zone[0] + task.zone[2] * 0.7, task.zone[1] + task.zone[3] * 0.4]];
        for (const pr of spots) {
          const x = v.ox + pr[1] * v.vw, yy = v.oy + pr[2] * v.vh;
          FX.sparks(x, yy, 14, 220, 26); FX.ring(x, yy, 10, 80, 0.5, '#fff6b0', 6); FX.confetti(x, yy, 18, 2.2);
        }
        PK.sound('build');
      }
      if (k > 1.4) {
        const finished = P().built.length >= ch.tasks.length;
        S.building = null;
        if (finished) S.open('chapter');
        else if (nextTaskCost() <= P().stars) S.homePointer = true;
      }
    }
  }

  function nextTaskCost() {
    const ch = PK.chapter();
    let best = 99;
    ch.tasks.forEach((t, k) => { if (P().built.indexOf(k) < 0) best = Math.min(best, t.cost); });
    return best;
  }

  S.homePan = function (dx) {
    if (!S.view || S.view.maxOff <= 0) return;
    S.pan.x = PK.clamp(S.pan.x - dx / S.view.maxOff, 0, 1);
  };

  S.openTasks = function () {
    S.homePointer = false;
    if (S.screen !== 'home') return;
    S.open('tasks');
  };

  function buildTask(k) {
    const ch = PK.chapter(), t = ch.tasks[k];
    if (P().stars < t.cost) { S.toast(T('needStars', { n: t.cost - P().stars })); return; }
    P().stars -= t.cost; S.starsShown = P().stars;
    P().built.push(k);
    PK.save();
    S.closeAll();
    // Pan the camera to the new prop.
    if (S.pan) S.pan.target = t.props ? t.props[0][1] : t.zone[0] + t.zone[2] / 2;
    S.building = { task: k, t0: PK.now + 0.35 };
  }

  // ================================================================ PLAY
  function playLayout() {
    const W = PK.W, H = PK.H, st = B.st;
    const wide = W > H * 0.95 && W >= 620;
    if (wide) {
      const side = PK.clamp(W * 0.25, 190, 320), right = PK.clamp(W * 0.1, 78, 104);
      return { wide, side, right, board: { x: side + 10, y: 12, w: W - side - right - 20, h: H - 24 } };
    }
    const hud = PK.clamp(W * 0.25, 92, 124), tools = PK.clamp(W * 0.2, 78, 100);
    const top = 8 + hud + 6, avail = H - top - tools - 8;
    const fr = Math.max(6, Math.min(14, W * 0.025));
    const cs = Math.min((W - 16 - fr * 2) / st.w, (avail - fr * 2) / st.h, 78);
    const need = cs * st.h + fr * 2, spare = Math.max(0, avail - need);
    const band = spare * 0.82;
    return { wide, hud, tools, band, board: { x: 8, y: top + band, w: W - 16, h: need } };
  }

  function playDraw() {
    const W = PK.W, H = PK.H, L = playLayout();
    B.layout(L.board.x, L.board.y, L.board.w, L.board.h);
    // Background: meadow, the GPT scene above the board, cloth below.
    ctx.fillStyle = PK.grad(0, 0, 0, H, ['#7cc35c', '#3f9a4a', '#2a7a40']);
    ctx.fillRect(0, 0, W, H);
    const head = PK.img.header;
    if (L.wide) {
      PK.cover(head, 0, 0, L.side, H, 0.3, 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 0, L.side, H);
      PK.gingham(W - L.right, 0, L.right, H, 14);
    } else {
      const hb = B.rect.y - B.rect.frame + 30;
      PK.cover(head, 0, 0, W, hb, 0.42, 0.62);
      ctx.fillStyle = PK.grad(0, hb - 40, 0, hb, ['rgba(50,120,60,0)', 'rgba(50,120,60,0.55)']);
      ctx.fillRect(0, hb - 40, W, 40);
      PK.gingham(0, H - L.tools - 10, W, L.tools + 10, 14);
      ctx.fillStyle = 'rgba(120,40,20,0.25)'; ctx.fillRect(0, H - L.tools - 10, W, 3);
    }
    B.drawBoard();
    if (L.wide) sideHud(L); else topHud(L);
    S.bubbleArea = L.wide ? { x: 0, w: L.side, top: 12, side: true } : { x: 0, w: W, top: 8 + L.hud + 4, bottom: H - 6 };
    toolsBar(L);
    FX.drawFx();
    FX.drawParts();
    if (S.tool >= 0) {
      const t = META.tools[S.tool];
      S.bubble(T('tool.' + t.id) + ': ' + T('tool.' + t.id + '.hint'), B.rect.y - 14, false);
    }
    B.drawTutorial();
    if (S.toastMsg && PK.now - S.toastT < 1.6) {
      const a = PK.clamp((1.6 - (PK.now - S.toastT)) * 3, 0, 1);
      ctx.globalAlpha = a;
      const tw = Math.min(W - 40, 320), ty = B.rect.y + B.rect.h / 2;
      PK.fillRR(W / 2 - tw / 2, ty - 24, tw, 48, 20, 'rgba(20,60,50,0.9)', '#fff0b8', 2);
      PK.text(S.toastMsg, W / 2, ty + 1, 20, '#fffdf0', { maxW: tw - 20 });
      ctx.globalAlpha = 1;
    }
  }

  function goalCard(x, y, w, h, vertical) {
    const st = B.st, gs = st.goals, n = gs.length;
    PK.wood(x, y, w, h, 18);
    PK.paper(x + 5, y + 5, w - 10, h - 10, 14);
    S.goalPos = [];
    const title = T('level', { n: S.lvl.id });
    if (vertical) {
      PK.text(title, x + w / 2, y + 22, 17, '#0b5a4c', { weight: 900, maxW: w - 20 });
      const top = y + 40, slot = Math.min(56, (h - 50) / n);
      gs.forEach((g, k) => slotDraw(k, g, x + w * 0.34, top + slot * (k + 0.5), Math.min(slot * 0.82, 46), x + w * 0.66));
    } else {
      PK.text(title, x + w / 2, y + 18, 14, '#0b5a4c', { weight: 900, maxW: w - 24 });
      const size = Math.min(h * 0.46, 44, (w - 20) / n * 0.48), gap = (w - 20) / n;
      gs.forEach((g, k) => {
        const cx = x + 10 + gap * (k + 0.5) - size * 0.32;
        slotDraw(k, g, cx, y + h * 0.6, size, cx + size * 0.95);
      });
    }
  }
  function slotDraw(k, g, x, y, size, tx) {
    const b = S.bumps[k] ? PK.now - S.bumps[k] : 9, pop = b < 0.25 ? 1 + Math.sin(b / 0.25 * Math.PI) * 0.25 : 1;
    PK.spr(S.goalSprite(g.t), x, y, size * pop);
    S.goalPos[k] = { x, y, size };
    const c = B.goalsShown[k];
    if (c > 0) PK.text(c, tx, y + 1, size * 0.62 * pop, '#5a2a08', { weight: 900 });
    else PK.spr('check', tx, y, size * 0.75);
  }
  function movesCard(x, y, w, h) {
    const m = B.st.moves, low = m <= 5;
    PK.wood(x, y, w, h, 18);
    PK.fillRR(x + 5, y + 5, w - 10, h - 10, 14, PK.grad(0, y, 0, y + h, ['#16a085', '#0b6d5c']));
    PK.text(T('moves'), x + w / 2, y + h * 0.26, Math.min(17, h * 0.2), '#e8fff4', { weight: 800 });
    const pulse = low ? 1 + Math.sin(PK.now * 8) * 0.07 : 1;
    PK.text(m, x + w / 2, y + h * 0.63, Math.min(44, h * 0.46) * pulse, low ? '#ffb46b' : '#fffdf0', { weight: 900, stroke: '#064a40', strokeW: 4 });
  }
  function topHud(L) {
    const W = PK.W, y = 8, h = L.hud;
    const mw = Math.min(110, W * 0.26);
    goalCard(8, y, W - 24 - mw, h, false);
    movesCard(W - 8 - mw, y, mw, h);
  }
  function sideHud(L) {
    const w = L.side - 20, H = PK.H;
    const gh = Math.min(70 + B.st.goals.length * 56, H * 0.5);
    const mh = Math.min(110, H * 0.2);
    const y0 = H - gh - mh - 30;
    movesCard(10, y0, w, mh);
    goalCard(10, y0 + mh + 10, w, gh, true);
  }

  function toolsBar(L) {
    const W = PK.W, H = PK.H;
    const items = META.tools.length + 1;
    let pos;
    if (L.wide) {
      const x = W - L.right / 2, slot = Math.min(96, (H - 20) / items);
      pos = k => [x, 10 + slot * (k + 0.5), Math.min(slot * 0.78, L.right * 0.78)];
    } else {
      const y = H - L.tools / 2 - 6, slot = W / items;
      pos = k => [slot * (k + 0.5), y, Math.min(slot * 0.8, L.tools * 0.72)];
    }
    const [gx, gy, gd] = pos(0);
    PK.roundButton('pause', gx, gy, gd * 0.82, 'gear', () => { if (!B.busy) S.open('pause'); }, { iconScale: 0.7 });
    META.tools.forEach((t, k) => {
      const [x, y, d] = pos(k + 1);
      const key = PK.toolKeys[k], open = PK.unlocked(key);
      if (!open) {
        PK.roundButton('tool' + k, x, y, d, 'lock', () => S.toast(T('unlocksAt', { n: META.unlocks[key].level })), { disabled: true, iconScale: 0.5 });
        return;
      }
      PK.roundButton('tool' + k, x, y, d, t.sprite, () => S.pickTool(k), { active: S.tool === k, iconScale: 0.78 });
      const c = P().tools[k];
      PK.badge(x + d * 0.34, y + d * 0.3, Math.max(11, d * 0.17), c > 0 ? c : '+', c > 0 ? '#ffd84a' : '#8ee06a');
      if (B.tut && B.tut.tool === k && S.tool !== k && !S.pops.length) PK.spr('hand', x + d * 0.3, y - d * 0.55 + Math.sin(PK.now * 6) * 6, d * 0.8, 1, Math.PI);
    });
  }

  // Speech bubble with Krykhta's portrait.
  S.bubble = function (text, yBottom, avatar) {
    const W = PK.W, A = S.bubbleArea || { x: 0, w: W, top: 8, bottom: PK.H - 8 };
    const w = Math.min(A.w - 16, 420), lines = PK.wrap(text, w - (avatar ? 96 : 34), 17, 800);
    const h = Math.max(avatar ? 74 : 46, lines.length * 21 + 24);
    const x = A.x + (A.w - w) / 2;
    let y = yBottom - h;
    if (A.side) y = A.top;
    else if (y < A.top) y = A.bottom - h;
    PK.fillRR(x, y + 4, w, h, 18, 'rgba(60,25,5,0.4)');
    PK.fillRR(x, y, w, h, 18, '#fffaf0', '#a2601f', 2.5);
    let tx = x + w / 2;
    if (avatar) {
      ctx.save(); ctx.beginPath(); ctx.arc(x + 40, y + h / 2, 30, 0, Math.PI * 2); ctx.clip();
      PK.spr('avatar', x + 40, y + h / 2, 62); ctx.restore();
      ctx.beginPath(); ctx.arc(x + 40, y + h / 2, 30, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = '#e08a3a'; ctx.stroke();
      tx = x + 78 + (w - 88) / 2;
    }
    lines.forEach((l, k) => PK.text(l, tx, y + h / 2 + (k - (lines.length - 1) / 2) * 21, 17, '#5a2a08', { weight: 800, maxW: w - (avatar ? 92 : 24) }));
  };

  // ---------------------------------------------------------------- flow
  S.openStart = function () {
    S.homePointer = false;
    if (P().run) return S.resume();
    if (PK.lives() <= 0) return S.open('lives');
    const lv = S.levelDef(P().level);
    S.open('start', { lvl: lv, pick: [false, false, false] });
  };

  S.startLevel = function (lv, pick) {
    S.closeAll();
    const first = !P().seen['lv' + lv.id];
    const seed = lv.tutorial && first ? 1000 + lv.id : ((Date.now() ^ (P().tries * 7919)) >>> 0);
    P().tries++;
    S.lvl = lv;
    const st = E.create(lv, seed);
    S.st = st;
    B.load(st);
    S.screen = 'play'; S.fadeT = PK.now; S.tool = -1; S.cont = 0; S.banner = null; S.bumps = {};
    FX.clear();
    // Board drops in from above.
    for (const id in B.sprites) {
      const sp = B.sprites[id];
      const y0 = sp.y - st.h - 1 - (st.w - sp.x) * 0.15;
      sp.mv = { kind: 'fall', x0: sp.x, y0, x1: sp.x, y1: sp.y, t0: PK.now + 0.15 + sp.x * 0.03, dur: Math.sqrt(2 * (sp.y - y0) / 60) };
    }
    const kinds = L.streakKinds();
    if (pick) pick.forEach((on, k) => { if (on && P().boosts[k] > 0) { P().boosts[k]--; kinds.push([E.LH, E.MIX, E.JELLY][k]); } });
    P().run = { id: lv.id, st: st, cont: 0 };
    PK.save();
    const intro = () => {
      if (kinds.length) {
        B.run(E.prelevel(st, kinds), () => { saveRun(); setupTutorial(lv, first); });
      } else setupTutorial(lv, first);
    };
    B.busy = true;
    setTimeout(intro, 900);
  };

  S.resume = function () {
    const r = P().run;
    const lv = S.levelDef(r.id);
    S.lvl = lv; S.st = r.st; S.cont = r.cont || 0;
    B.load(r.st);
    S.screen = 'play'; S.fadeT = PK.now; S.tool = -1; S.banner = null; S.bumps = {};
    FX.clear();
    if (E.won(r.st)) { victory(); return; }
    if (r.st.moves <= 0) S.open('fail');
  };

  function setupTutorial(lv, first) {
    B.busy = false;
    B.tut = null;
    const u = lv.unlock;
    if (u && !P().seen['u' + u]) {
      P().seen['u' + u] = 1;
      const gift = META.unlocks[u].gift;
      if (u === 'boost') P().boosts = P().boosts.map(c => c + gift);
      else P().tools[PK.toolKeys.indexOf(u)] += gift;
      PK.save();
    }
    if (!lv.tutorial || !first) return;
    const t = lv.tutorial;
    if (t.move) B.tut = { move: t.move, text: t.text };
    else if (t.kind === 'basket' || t.kind === 'cream' || t.kind === 'jar') {
      const m = E.goalMove(B.st);
      B.tut = m ? { move: m, text: t.text } : { text: t.text };
    } else if (t.kind === 'spoon') B.tut = { tool: 0, text: t.text };
    else B.tut = { text: t.text, soft: true };
  }

  function saveRun() {
    if (!P().run) return;
    P().run.st = B.st; P().run.cont = S.cont;
    PK.save();
  }

  S.swap = function (a, b) {
    const r = E.swap(B.st, a, b);
    if (!r.ok) return;
    if (B.tut && (B.tut.move || B.tut.soft)) B.tut = null;
    markSeen();
    B.run(r.steps, afterTurn);
  };
  S.tapPower = function (c) {
    const r = E.tap(B.st, c);
    if (!r.ok) return;
    if (B.tut && B.tut.soft) B.tut = null;
    markSeen();
    B.run(r.steps, afterTurn);
  };
  function markSeen() { if (!P().seen['lv' + S.lvl.id]) { P().seen['lv' + S.lvl.id] = 1; PK.save(); } }

  S.pickTool = function (k) {
    if (B.busy) return;
    if (S.tool === k) { S.tool = -1; return; }
    if (P().tools[k] <= 0) { S.open('shop', { focus: k }); return; }
    if (k === 3) {
      P().tools[k]--;
      const r = E.tool(B.st, 3, 0);
      B.run(r.steps, afterTurn);
      return;
    }
    S.tool = k;
    PK.sound('click');
  };
  S.useTool = function (c) {
    const k = S.tool;
    if (k < 0 || P().tools[k] <= 0) { S.tool = -1; return; }
    const r = E.tool(B.st, k, c);
    S.tool = -1;
    if (!r.ok) return;
    P().tools[k]--;
    if (B.tut && B.tut.tool === k) B.tut = null;
    PK.sound('click');
    B.run(r.steps, afterTurn);
  };

  function afterTurn() {
    saveRun();
    const st = B.st;
    if (E.won(st)) { victory(); return; }
    if (st.moves <= 0) { setTimeout(() => { if (S.screen === 'play' && B.st === st && !S.pops.length) S.open('fail'); }, 350); return; }
  }

  // Victory: banner, leftover moves turn into lemonade, then rewards.
  function victory() {
    P().run = null;
    const lv = S.lvl, st = B.st;
    const bonusMoves = st.moves;
    const coins = Math.round(Math.min(EC.winMax, EC.winBase + EC.winPerMove * bonusMoves) * (EC.coinsByTier[L.tierOf(lv)] || 1));
    S.lastWin = L.onWin(lv, coins);
    S.banner = { t0: PK.now, text: T('yummy') };
    PK.sound('win');
    FX.confetti(PK.W * 0.25, PK.H * 0.55, 40, 1.4);
    FX.confetti(PK.W * 0.75, PK.H * 0.55, 40, 1.4);
    setTimeout(() => {
      S.banner = null;
      const res = E.celebrate(st);
      if (!res.steps.length) { finishWin(coins); return; }
      S.skipHint = true;
      B.run(res.steps, () => { S.skipHint = false; finishWin(coins); });
    }, 1300);
  }
  function finishWin(coins) {
    S.banner = null;
    S.open('win', { coins, res: S.lastWin });
  }

  S.goHome = function (fromWin) {
    S.closeAll();
    S.screen = 'home'; S.fadeT = PK.now; S.tool = -1; B.tut = null; B.st = null;
    FX.clear();
    if (fromWin) {
      const W = PK.W, H = PK.H;
      setTimeout(() => {
        FX.fly('star', W / 2, H * 0.45, S.starPos.x, S.starPos.y, 90, 0.8, 0, () => {
          S.starsShown = P().stars; PK.sound('star'); FX.sparks(S.starPos.x, S.starPos.y, 10, 160, 22);
          if (nextTaskCost() <= P().stars && !PK.chapterDone()) S.homePointer = true;
        }, 34);
        for (let k = 0; k < 6; k++) FX.fly('coin', W / 2 + (Math.random() - 0.5) * 80, H * 0.5, S.coinPos.x, S.coinPos.y, 40, 0.7, 0.2 + k * 0.06, () => PK.sound('coin', 1 + Math.random() * 0.2, 0.4), 26);
      }, 250);
    } else S.starsShown = P().stars;
  };

  function quitLevel() {
    if (P().run && B.st && B.st.used > 0) { PK.loseLife(); L.onLose(); }
    P().run = null; PK.save();
    S.goHome(false);
  }

  // ================================================================ EVENTS ON HOME
  // Round icons over the scene: daily gift, star chest, piggy bank and the
  // win streak on the left; the race and the coin bank on the right.
  function liveIcons(x0, y0, w, h) {
    const d = Math.min(58, Math.max(44, w * 0.13)), lx = x0 + d / 2 + 10, rx = x0 + w - d / 2 - 10;
    let ly = y0 + d / 2 + 6, ry = ly;
    const step = d + 26;
    const icon = (id, x, y, sprite, label, fn, o) => {
      o = o || {};
      PK.roundButton(id, x, y, d, sprite, fn, { iconScale: 0.78, active: o.active, dark: '#3a1a05' });
      if (label !== null && label !== undefined) PK.text(label, x, y + d / 2 + 9, 12.5, '#fffdf0', { weight: 900, stroke: '#3a1a05', strokeW: 3.5, maxW: d + 26 });
      if (o.dot) { ctx.beginPath(); ctx.arc(x + d * 0.36, y - d * 0.34, 8, 0, Math.PI * 2); ctx.fillStyle = '#ff3b4a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    };
    if (PK.unlocked('daily')) { icon('live-daily', lx, ly, L.dailyReady() ? 'i_gift' : 'i_calendar', null, () => S.open('daily'), { dot: L.dailyReady(), active: L.dailyReady() }); ly += step; }
    if (PK.unlocked('chest')) {
      const ready = L.chestReady();
      icon('live-chest', lx, ly, ready ? 'i_chest_open' : 'i_chest', ready ? T('open') : Math.min(P().chestStars, META.live.chest.every) + '/' + META.live.chest.every, () => S.open('chest'), { dot: ready, active: ready });
      ly += step;
    }
    if (L.piggyOpen()) { icon('live-piggy', lx, ly, L.piggyReady() ? 'i_piggy_full' : 'i_piggy', P().piggy + '', () => S.open('piggy'), { dot: P().piggy >= META.live.piggy.max }); ly += step; }
    if (PK.unlocked('streak') && P().streak > 0) { icon('live-streak', lx, ly, 'i_streak' + L.streakLevel(), '×' + P().streak, () => S.open('streak')); ly += step; }
    if (L.raceOpen()) {
      const r = P().race;
      if (r) icon('live-race', rx, ry, 'i_flag', L.raceOver() ? T('raceEnd') : '#' + L.racePlace() + ' · ' + PK.clock(L.raceLeft()), () => S.open('race'), { dot: L.raceOver(), active: L.raceOver() });
      else icon('live-race', rx, ry, 'i_clock', PK.clock(Math.max(0, P().raceNext - Date.now())), () => S.toast(T('raceSoon')));
      ry += step;
    }
    icon('live-bank', rx, ry, 'i_coins2', T('bank'), () => S.open('bank'));
  }

  // Pop-ups that ask for attention when the player comes home.
  S.homeNudges = function () {
    if (S.screen !== 'home' || S.pops.length || S.building) return;
    if (P().race && L.raceOver()) { S.open('race'); return; }
    if (L.dailyReady() && !S.dailyShown) { S.dailyShown = true; S.open('daily'); }
  };

  function rewardRow(g, cx, y, size) {
    const items = [];
    if (g.coins) items.push(['coin', '+' + g.coins]);
    if (g.tool !== undefined) items.push([META.tools[g.tool].sprite, '+' + (g.n || 1)]);
    if (g.boost !== undefined) items.push([META.boosts[g.boost].sprite, '+' + (g.n || 1)]);
    if (g.tools) g.tools.forEach((n, k) => { if (n) items.push([META.tools[k].sprite, '+' + n]); });
    if (g.boosts) g.boosts.forEach((n, k) => { if (n) items.push([META.boosts[k].sprite, '+' + n]); });
    if (g.infMin) items.push(['i_inf', g.infMin + ' ' + T('min')]);
    const gap = size * 1.75, x0 = cx - (items.length - 1) * gap / 2;
    items.forEach(([spr, label], k) => {
      PK.spr(spr, x0 + k * gap, y, size);
      PK.text(label, x0 + k * gap, y + size * 0.66, size * 0.36, '#5a2a08', { weight: 900, stroke: '#fffaf0', strokeW: 3 });
    });
  }

  // ================================================================ POPUPS
  const POP = {};

  POP.daily = function () {
    const R = META.live.daily.rewards, next = L.dailyNext(), ready = L.dailyReady();
    const c = card(400, 470, T('daily'), () => S.close());
    const cx = PK.W / 2;
    PK.text(T('dailyInfo'), cx, c.y + 52, 14, '#6b3410', { weight: 800, maxW: c.w - 50 });
    const cw = (c.w - 50) / 4, ch = 104;
    R.forEach((g, k) => {
      const col = k < 4 ? k : k - 4, row = k < 4 ? 0 : 1;
      const wide = k === 6;
      const x = c.x + 25 + (row ? (col * cw) + (wide ? 0 : 0) : col * cw), y = c.y + 78 + row * (ch + 10);
      const ww = wide ? cw * 2 - 6 : cw - 6;
      const done = k < next || (!ready && k === next), today = ready && k === next;
      PK.fillRR(x + 3, y, ww, ch, 14, today ? 'rgba(255,210,80,0.55)' : done ? 'rgba(120,200,120,0.25)' : 'rgba(160,100,40,0.12)', today ? '#e0a030' : null, 2.5);
      PK.text(T('dayN', { n: k + 1 }), x + 3 + ww / 2, y + 14, 12.5, '#6b3410', { weight: 900, maxW: ww - 8 });
      const spr = g.coins ? (wide ? 'i_chest_open' : 'coin') : g.tool !== undefined ? META.tools[g.tool].sprite : META.boosts[g.boost].sprite;
      PK.spr(spr, x + 3 + ww / 2, y + 52, wide ? 56 : 44, done ? 0.45 : 1);
      PK.text(g.coins ? '+' + g.coins : '+' + (g.n || 1), x + 3 + ww / 2, y + 88, 14, '#5a2a08', { weight: 900 });
      if (done) PK.spr('check', x + ww - 10, y + 16, 26);
    });
    if (ready) PK.button('daily-claim', T('claim'), cx - 110, c.y + c.h - 84, 220, 58, () => {
      const g = L.dailyClaim();
      if (!g) return;
      PK.sound('coin'); FX.confetti(cx, c.y + 160, 30, 1.2);
      S.close(); S.open('gift', { g, title: T('daily') });
    }, 'green', { size: 26, pulse: true });
    else PK.text(T('dailyCome'), cx, c.y + c.h - 56, 15, '#6b3410', { weight: 800, maxW: c.w - 40 });
    c.after();
  };

  // Generic "you got" window.
  POP.gift = function (p) {
    const c = card(360, 330, p.title || T('reward'), null);
    const cx = PK.W / 2;
    const glowR = 64 + Math.sin(PK.now * 3) * 6;
    const g = ctx.createRadialGradient(cx, c.y + 130, 10, cx, c.y + 130, glowR + 30);
    g.addColorStop(0, 'rgba(255,240,150,0.9)'); g.addColorStop(1, 'rgba(255,240,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, c.y + 130, glowR + 30, 0, Math.PI * 2); ctx.fill();
    rewardRow(p.g, cx, c.y + 130, 54);
    PK.button('gift-ok', T('great'), cx - 90, c.y + c.h - 78, 180, 56, () => S.close(), 'green', { size: 24 });
    c.after();
  };

  POP.chest = function () {
    const C = META.live.chest, have = P().chestStars, ready = L.chestReady();
    const c = card(360, 380, T('chest'), () => S.close());
    const cx = PK.W / 2;
    PK.spr(ready ? 'i_chest_open' : 'i_chest', cx, c.y + 110, 110 + (ready ? Math.sin(PK.now * 5) * 6 : 0));
    PK.text(T('chestInfo', { n: C.every }), cx, c.y + 186, 14, '#6b3410', { weight: 800, maxW: c.w - 50 });
    const bw = c.w - 90, bx = cx - bw / 2, by = c.y + 220;
    PK.fillRR(bx, by, bw, 22, 11, '#e2c99a', '#a2601f', 1.5);
    PK.fillRR(bx + 2, by + 2, Math.max(18, (bw - 4) * Math.min(1, have / C.every)), 18, 9, PK.grad(0, by, 0, by + 22, ['#ffe36a', '#f0a810']));
    PK.spr('star', bx - 4, by + 11, 34);
    PK.text(Math.min(have, C.every) + ' / ' + C.every, cx, by + 12, 14, '#4a2208', { weight: 900 });
    if (ready) PK.button('chest-open', T('open'), cx - 100, c.y + c.h - 80, 200, 58, () => {
      const g = L.chestOpen();
      if (!g) return;
      PK.sound('build'); S.close(); S.open('gift', { g, title: T('chest') });
    }, 'gold', { size: 26, pulse: true });
    else PK.button('chest-play', T('playForStars'), cx - 120, c.y + c.h - 80, 240, 56, () => { S.close(); S.openStart(); }, 'green', { size: 20 });
    c.after();
  };

  POP.piggy = function () {
    const G = META.live.piggy, have = P().piggy, ready = L.piggyReady(), full = have >= G.max;
    const c = card(380, 430, T('piggy'), () => S.close());
    const cx = PK.W / 2;
    PK.spr(ready ? 'i_piggy_full' : 'i_piggy', cx, c.y + 108, 120);
    PK.text(T('piggyInfo', { n: G.perWin }), cx, c.y + 186, 14, '#6b3410', { weight: 800, maxW: c.w - 50 });
    const bw = c.w - 90, bx = cx - bw / 2, by = c.y + 218;
    PK.fillRR(bx, by, bw, 24, 12, '#e2c99a', '#a2601f', 1.5);
    PK.fillRR(bx + 2, by + 2, Math.max(20, (bw - 4) * have / G.max), 20, 10, PK.grad(0, by, 0, by + 24, ['#ffe36a', '#f0a810']));
    const mk = bx + 2 + (bw - 4) * G.min / G.max;
    ctx.fillStyle = '#7a3d12'; ctx.fillRect(mk - 1, by - 4, 2, 32);
    PK.spr('coin', bx - 4, by + 12, 34);
    PK.text(have + ' / ' + G.max, cx, by + 13, 14, '#4a2208', { weight: 900 });
    if (full) PK.text(T('piggyFull'), cx, by + 44, 14, '#b0402a', { weight: 900, maxW: c.w - 40 });
    if (ready) PK.button('piggy-break', T('piggyBreak', { p: ST.price('piggy') }), cx - 130, c.y + c.h - 86, 260, 60, () => {
      ST.buy('piggy', (ok, got) => { if (!ok) return; PK.sound('coin'); S.closeAll(); S.open('gift', { g: { coins: got }, title: T('piggy') }); });
    }, 'gold', { size: 21 });
    else PK.text(T('piggyMin', { n: G.min }), cx, c.y + c.h - 58, 15, '#6b3410', { weight: 800, maxW: c.w - 40 });
    c.after();
  };

  POP.streak = function () {
    const c = card(380, 360, T('streakTitle'), () => S.close());
    const cx = PK.W / 2, n = P().streak;
    PK.spr('i_streak' + Math.max(1, L.streakLevel()), cx, c.y + 100, 104);
    PK.spr('mood_cool', c.x + 68, c.y + 104, 92);
    PK.text('×' + n, cx + 62, c.y + 132, 30, '#c8323f', { weight: 900, stroke: '#fffaf0', strokeW: 4 });
    PK.para(T('streakInfo', { n: META.live.streak.superAt }), cx, c.y + 196, c.w - 60, 15, '#4a2208');
    const kinds = L.streakKinds();
    kinds.forEach((v, k) => PK.spr(B.spriteOf(v), cx + (k - (kinds.length - 1) / 2) * 56, c.y + 262, 48));
    PK.button('streak-ok', T('ok'), cx - 80, c.y + c.h - 70, 160, 50, () => S.close(), 'green', { size: 22 });
    c.after();
  };

  POP.race = function () {
    const r = P().race;
    if (!r) { S.close(); return; }
    const over = L.raceOver(), rows = L.raceTable(), R = META.live.race;
    const c = card(400, 520, T('race'), over ? null : () => S.close());
    const cx = PK.W / 2;
    PK.text(over ? T('raceDone') : T('raceInfo', { n: R.target, t: PK.clock(L.raceLeft()) }), cx, c.y + 54, 14, '#6b3410', { weight: 800, maxW: c.w - 50 });
    const rh = 58, top = c.y + 80;
    rows.forEach((row, k) => {
      const y = top + k * rh;
      PK.fillRR(c.x + 24, y, c.w - 48, rh - 8, 14, row.me ? 'rgba(255,210,80,0.5)' : 'rgba(160,100,40,0.12)', row.me ? '#e0a030' : null, 2);
      if (k < 3) PK.spr('i_cup' + (k + 1), c.x + 50, y + rh / 2 - 4, 38); else PK.text(k + 1, c.x + 50, y + rh / 2 - 4, 18, '#6b3410', { weight: 900 });
      if (row.me) { ctx.save(); ctx.beginPath(); ctx.arc(c.x + 96, y + rh / 2 - 4, 20, 0, Math.PI * 2); ctx.clip(); PK.spr('avatar', c.x + 96, y + rh / 2 - 4, 42); ctx.restore(); }
      else PK.spr(row.face, c.x + 96, y + rh / 2 - 4, 42);
      PK.text(row.me ? T('you') : T(row.face), c.x + 124, y + rh / 2 - 4, 15, '#4a2208', { weight: 900, align: 'left', maxW: 110 });
      const bw = c.w - 300, bx = c.x + c.w - 40 - bw;
      PK.fillRR(bx, y + rh / 2 - 13, bw, 18, 9, '#e2c99a', '#a2601f', 1);
      PK.fillRR(bx + 2, y + rh / 2 - 11, Math.max(14, (bw - 4) * row.score / R.target), 14, 7, PK.grad(0, y, 0, y + 20, ['#9be35d', '#3fae3a']));
      PK.text(row.score + '/' + R.target, bx + bw / 2, y + rh / 2 - 3, 11, '#11402a', { weight: 900 });
    });
    const py = top + rows.length * rh + 8;
    R.prizes.forEach((pz, k) => {
      const x = cx + (k - 1) * 110;
      PK.spr('i_cup' + (k + 1), x - 26, py + 20, 30);
      PK.spr('coin', x + 6, py + 20, 24);
      PK.text(pz.coins, x + 34, py + 21, 14, '#5a2a08', { weight: 900 });
    });
    if (over) PK.button('race-claim', T('claim'), cx - 110, c.y + c.h - 80, 220, 58, () => {
      const res = L.raceClaim();
      S.close();
      if (res.prize) { PK.sound('win'); S.open('gift', { g: { coins: res.prize.coins, boost: res.prize.boost ? 0 : undefined, n: res.prize.boost }, title: T('place', { n: res.place }) }); }
      else S.toast(T('place', { n: res.place }));
    }, 'green', { size: 26, pulse: true });
    else PK.button('race-play', T('play'), cx - 100, c.y + c.h - 78, 200, 56, () => { S.close(); S.openStart(); }, 'green', { size: 24 });
    c.after();
  };

  // Real-money coin packs and the starter bundle.
  POP.bank = function () {
    const list = ST.products.filter(p => (p.kind === 'coins' || p.kind === 'bundle') && ST.available(p));
    const rh = 76, c = card(400, 120 + list.length * rh + (ST.test() ? 26 : 0), T('bank'), () => S.close());
    const cx = PK.W / 2;
    PK.spr('coin', cx - 40, c.y + 52, 30);
    PK.text(P().coins, cx + 2, c.y + 53, 20, '#5a2a08', { weight: 900, align: 'left' });
    list.forEach((p, k) => {
      const y = c.y + 78 + k * rh;
      PK.fillRR(c.x + 22, y, c.w - 44, rh - 10, 14, p.kind === 'bundle' ? 'rgba(255,210,80,0.4)' : 'rgba(160,100,40,0.12)', p.kind === 'bundle' ? '#e0a030' : null, 2);
      PK.spr(p.icon, c.x + 58, y + (rh - 10) / 2, 54);
      PK.text(p.kind === 'bundle' ? T('starter') : p.coins + '', c.x + 94, y + (p.kind === 'bundle' ? 18 : 22), 17, '#4a2208', { weight: 900, align: 'left', maxW: c.w - 260 });
      if (p.kind === 'bundle') {
        const ls = PK.wrap(T('starterInfo', { n: p.coins }), c.w - 270, 11.5, 800).slice(0, 2);
        ls.forEach((l, j) => PK.text(l, c.x + 94, y + 38 + j * 13, 11.5, '#8a5a2a', { weight: 800, align: 'left', maxW: c.w - 266 }));
      } else PK.text(T('coinsWord'), c.x + 94, y + 44, 12.5, '#8a5a2a', { weight: 800, align: 'left', maxW: c.w - 260 });
      if (p.tag) PK.text(T(p.tag), c.x + c.w - 98, y + 6, 11, '#c8323f', { weight: 900, maxW: 120 });
      PK.button('iap-' + p.id, ST.price(p.id), c.x + c.w - 160, y + 12, 128, 44, () => {
        ST.buy(p.id, (ok, got) => { if (!ok) return; PK.sound('coin'); S.close(); S.open('gift', { g: p.kind === 'bundle' ? { coins: p.coins, tools: p.tools, boosts: p.boosts, infMin: p.infMin } : { coins: got }, title: T('thanks') }); });
      }, 'gold', { size: 17 });
    });
    if (ST.test()) PK.text(T('testStore'), cx, c.y + c.h - 30, 12, '#b0402a', { weight: 800, maxW: c.w - 40 });
    c.after();
  };

  // Shown only when no real store is connected: nothing is charged.
  POP.payTest = function (p) {
    const pr = ST.product(p.id);
    const c = card(360, 320, T('testBuy'), null);
    const cx = PK.W / 2;
    PK.spr(pr.icon || 'i_piggy_full', cx, c.y + 96, 80);
    PK.text(ST.price(p.id), cx, c.y + 156, 24, '#5a2a08', { weight: 900 });
    PK.para(T('testBuyInfo'), cx, c.y + 194, c.w - 50, 13.5, '#b0402a');
    PK.button('pay-cancel', T('cancel'), c.x + 26, c.y + c.h - 74, (c.w - 66) / 2, 50, () => { S.close(); p.cb(false, 0); }, 'light', { size: 19 });
    PK.button('pay-ok', T('testOk'), c.x + 40 + (c.w - 66) / 2, c.y + c.h - 74, (c.w - 66) / 2, 50, () => { S.close(); p.cb(true, ST.deliver(p.id)); }, 'green', { size: 19 });
    c.after();
  };


  POP.start = function (p) {
    const lv = p.lvl, open = PK.unlocked('boost'), tier = L.tierOf(lv), streakOn = PK.unlocked('streak');
    const h = (open ? 414 : 374) + (tier ? 34 : 0) + (streakOn ? 62 : 0);
    const c = card(380, h, T('level', { n: lv.id }), () => S.close());
    const cx = PK.W / 2;
    let y = c.y + 50;
    if (tier) {
      const col = tier === 'hard' ? '#7a32c2' : '#c8323f';
      PK.fillRR(c.x + 40, y - 6, c.w - 80, 30, 15, col);
      PK.spr(TIER_ICON[tier], c.x + 58, y + 9, 34);
      PK.text(T(tier === 'hard' ? 'tierHard' : 'tierSuper') + ' · +' + L.starsFor(lv) + '★', cx + 8, y + 10, 15, '#fffdf0', { weight: 900, maxW: c.w - 140 });
      y += 34;
    }
    y += 4;
    PK.fillRR(c.x + 28, y, c.w - 56, 104, 16, 'rgba(160,100,40,0.12)', 'rgba(160,100,40,0.35)', 1.5);
    PK.text(T('goal'), cx, y + 18, 17, '#0b5a4c', { weight: 900 });
    const pre = E.create(lv, 1);
    goalRow(pre.goals, cx, y + 64, 46);
    y += 122;
    PK.text(T('startBoosts'), cx, y + 4, 16, '#0b5a4c', { weight: 900 });
    y += 46;
    META.boosts.forEach((b, k) => {
      const x = cx + (k - 1) * 84, d = 66;
      if (!open) {
        PK.roundButton('boost' + k, x, y, d, 'lock', () => S.toast(T('unlocksAt', { n: META.unlocks.boost.level })), { disabled: true, iconScale: 0.5 });
        return;
      }
      const cnt = P().boosts[k];
      PK.roundButton('boost' + k, x, y, d, b.sprite, () => {
        if (cnt <= 0) { S.open('shop', { boost: k }); return; }
        p.pick[k] = !p.pick[k]; PK.sound('click');
      }, { active: p.pick[k], iconScale: 0.74 });
      if (p.pick[k]) PK.spr('check', x + d * 0.34, y - d * 0.32, 30);
      PK.badge(x + d * 0.34, y + d * 0.3, 13, cnt > 0 ? cnt : '+', cnt > 0 ? '#ffd84a' : '#8ee06a');
    });
    if (!open) PK.text(T('unlocksAt', { n: META.unlocks.boost.level }), cx, y + 46, 13, '#8a5a2a', { weight: 700 });
    if (lv.tutorial && lv.tutorial.kind === 'boost' && open && !P().seen['bt' + lv.id]) {
      PK.spr('hand', cx + 20, y + 50 + Math.sin(PK.now * 6) * 5, 52, 1, -0.3);
    }
    y += open ? 60 : 64;
    if (streakOn) {
      const kinds = L.streakKinds();
      PK.fillRR(c.x + 28, y - 6, c.w - 56, 54, 14, 'rgba(255,120,60,0.14)', 'rgba(200,80,40,0.4)', 1.5);
      PK.spr('i_streak' + Math.max(1, L.streakLevel()), c.x + 56, y + 21, 42, P().streak ? 1 : 0.5);
      if (kinds.length) {
        PK.text(T('streakN', { n: P().streak }), c.x + 84, y + 21, 14, '#a83a10', { weight: 900, align: 'left', maxW: 120 });
        kinds.forEach((v, k) => PK.spr(B.spriteOf(v), c.x + c.w - 52 - k * 38, y + 21, 34));
      } else PK.text(T('streakHint'), c.x + 84, y + 21, 13, '#a83a10', { weight: 800, align: 'left', maxW: c.w - 130 });
      PK.zone('start-streak', c.x + 28, y - 6, c.w - 56, 54, () => S.open('streak'));
      y += 62;
    }
    PK.button('go', T('play'), cx - 110, Math.min(y, c.y + c.h - 78), 220, 60, () => { P().seen['bt' + lv.id] = 1; S.startLevel(lv, p.pick); }, TIER_TONE[tier], { size: 28, pulse: true });
    c.after();
  };

  POP.tasks = function () {
    const ch = PK.chapter(), list = ch.tasks.map((t, k) => ({ t, k })).filter(o => P().built.indexOf(o.k) < 0);
    const rows = Math.max(1, list.length), rh = 62;
    const c = card(400, 150 + rows * rh, PK.chText('name'), () => S.close());
    const cx = PK.W / 2;
    let y = c.y + 50;
    const doneLine = T('tasksDone', { a: P().built.length, b: ch.tasks.length, c: P().stars });
    PK.text(doneLine, cx - 14, y, 16, '#6b3410', { weight: 800, maxW: c.w - 80 });
    PK.spr('star', cx - 14 + Math.min(c.w - 80, PK.ctx.measureText(doneLine).width) / 2 + 16, y, 26);
    y += 26;
    if (!list.length) PK.para(PK.chText('done'), cx, y + 40, c.w - 60, 17, '#0b5a4c');
    list.forEach((o, k) => {
      const ry = y + k * rh;
      PK.fillRR(c.x + 22, ry, c.w - 44, rh - 8, 14, k % 2 ? 'rgba(160,100,40,0.10)' : 'rgba(160,100,40,0.16)');
      PK.spr(o.t.props ? o.t.props[0][0] : o.t.icon, c.x + 50, ry + (rh - 8) / 2, 42);
      const tw = c.w - 78 - 112, lines = PK.wrap(PK.taskName(o.k), tw, 15, 800);
      lines.slice(0, 2).forEach((l, j) => PK.text(l, c.x + 78, ry + (rh - 8) / 2 + (j - (Math.min(2, lines.length) - 1) / 2) * 17, 15, '#4a2208', { align: 'left', weight: 800, maxW: tw }));
      const can = P().stars >= o.t.cost;
      PK.button('task' + o.k, o.t.cost + '', c.x + c.w - 112, ry + 6, 84, rh - 20, () => buildTask(o.k), can ? 'green' : 'off', { icon: 'star', size: 20, pulse: can && k === 0 });
    });
    if (!PK.chapterDone() && list.length && nextTaskCost() > P().stars) {
      PK.button('tasks-play', T('playForStars'), cx - 130, c.y + c.h - 70, 260, 52, () => { S.close(); S.openStart(); }, 'green', { size: 20 });
    }
    c.after();
  };

  POP.chapter = function () {
    const ch = PK.chapter();
    const c = card(390, 420, T('chapterDone'), null);
    const cx = PK.W / 2;
    const glowR = 70 + Math.sin(PK.now * 3) * 6;
    const g = ctx.createRadialGradient(cx, c.y + 130, 10, cx, c.y + 130, glowR + 30);
    g.addColorStop(0, 'rgba(255,240,150,0.9)'); g.addColorStop(1, 'rgba(255,240,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, c.y + 130, glowR + 30, 0, Math.PI * 2); ctx.fill();
    PK.spr('t_basket', cx, c.y + 130, 120);
    PK.para(PK.chText('done'), cx, c.y + 230, c.w - 60, 17, '#4a2208');
    PK.text(T('reward'), cx, c.y + 280, 16, '#0b5a4c', { weight: 900 });
    PK.spr('coin', cx - 110, c.y + 316, 36); PK.text('+' + EC.chapterCoins, cx - 70, c.y + 317, 20, '#5a2a08', { weight: 900 });
    META.tools.forEach((t, k) => PK.spr(t.sprite, cx - 10 + k * 40, c.y + 316, 34));
    PK.button('chapter-ok', T('next'), cx - 100, c.y + c.h - 76, 200, 56, () => {
      P().coins += EC.chapterCoins;
      P().tools = P().tools.map(v => v + 1);
      const last = P().chapter >= META.chapters.length - 1;
      if (!last) {
        S.sceneFade = { from: ch.scene, t0: PK.now };
        P().chapter++; P().built = [];
        S.pan = null;
      }
      PK.save();
      S.close();
      PK.sound('coin');
    }, 'green', { size: 26, pulse: true });
    c.after();
  };

  // Red banner with swallow-tail ends, for the big word on the win card.
  function banner(text, cx, y, w) {
    const h = 56;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sgn * (w / 2 - 10), y - h / 2 + 12);
      ctx.lineTo(cx + sgn * (w / 2 + 30), y - h / 2 + 12);
      ctx.lineTo(cx + sgn * (w / 2 + 16), y + 12);
      ctx.lineTo(cx + sgn * (w / 2 + 30), y + h / 2 + 12);
      ctx.lineTo(cx + sgn * (w / 2 - 10), y + h / 2 + 12);
      ctx.fillStyle = '#9e1e22'; ctx.fill();
    }
    PK.fillRR(cx - w / 2, y - h / 2 + 4, w, h, 14, '#6e1016');
    PK.fillRR(cx - w / 2, y - h / 2, w, h, 14, PK.grad(0, y - h / 2, 0, y + h / 2, ['#ff6a5a', '#e02f32', '#b01e26']), '#ffd98a', 2);
    PK.text(text, cx, y + 2, 40, '#ffe14a', { weight: 900, maxW: w - 20, stroke: '#6a2a08', strokeW: 7 });
  }

  POP.win = function (p) {
    if (!S.lvl) { S.close(); return; }
    const c = card(380, 480, T('level', { n: S.lvl.id }), null);
    const cx = PK.W / 2 + 14, cy = c.y + 196;
    // Tablecloth hanging under the card, with flowers and nuts on the corners.
    PK.gingham(c.x + 26, c.y + c.h - 10, c.w - 52, 30, 9);
    ctx.save(); ctx.translate(PK.W / 2, c.y + c.h + 20);
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#7a1a10'; ctx.fillRect(-(c.w - 52) / 2, -2, c.w - 52, 3); ctx.restore(); ctx.globalAlpha = 1;
    PK.spr('deco_flower', c.x + 22, c.y + c.h - 10, 64, 1, -0.3);
    PK.spr('deco_nut', c.x + 58, c.y + c.h + 2, 40, 1, 0.2);
    PK.spr('deco_flower', c.x + c.w - 22, c.y + c.h - 10, 64, 1, 0.3);
    PK.spr('deco_flower', c.x + 20, c.y + 22, 54, 1, -0.6);
    PK.spr('deco_flower', c.x + c.w - 20, c.y + 22, 54, 1, 0.6);
    // Sun rays and the star.
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(PK.now * 0.35);
    for (let k = 0; k < 14; k++) {
      ctx.rotate(Math.PI / 7);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -130); ctx.lineTo(14, -130); ctx.closePath();
      ctx.fillStyle = 'rgba(255,214,90,0.28)'; ctx.fill();
    }
    ctx.restore();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 110);
    g.addColorStop(0, 'rgba(255,248,200,0.9)'); g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 110, 0, Math.PI * 2); ctx.fill();
    const k = PK.clamp((PK.now - p.t0 - 0.2) / 0.5, 0, 1);
    PK.spr('star_big', cx, cy, 160 * PK.ease.elastic(k));
    for (let j = 0; j < 4; j++) {
      const a = j * 1.7 + PK.now * 0.8, r = 96 + 8 * Math.sin(PK.now * 3 + j);
      PK.spr('fx_spark', cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 18 + 6 * Math.sin(PK.now * 5 + j), 0.9);
    }
    const res = p.res || { stars: 1 };
    if (res.stars) PK.text('+' + res.stars, cx + 78, cy + 50, 36, '#fffdf0', { weight: 900, stroke: '#6a2a08', strokeW: 7 });
    banner(T('great'), PK.W / 2, c.y + 78, Math.min(c.w - 90, 280));
    PK.spr('i_coins1', cx - 44, c.y + 320, 62);
    PK.text('+' + p.coins, cx + 22, c.y + 322, 34, '#fffdf0', { weight: 900, stroke: '#6a2a08', strokeW: 7 });
    const extra = [];
    if (res.piggy) extra.push(['i_piggy', '+' + res.piggy]);
    if (res.race) extra.push(['i_flag', res.race + '/' + META.live.race.target]);
    if (P().streak > 0 && PK.unlocked('streak')) extra.push(['i_streak' + L.streakLevel(), '×' + P().streak]);
    extra.forEach(([spr, txt], j) => {
      const x = cx + (j - (extra.length - 1) / 2) * 92;
      PK.spr(spr, x - 18, c.y + 366, 30); PK.text(txt, x + 14, c.y + 367, 15, '#5a2a08', { weight: 900 });
    });
    // Krykhta dances on the left edge of the card.
    const hop = Math.abs(Math.sin(PK.now * 4)) * 8;
    PK.spr('kr_wave', c.x + 34, c.y + 250 - hop, 150, 1, Math.sin(PK.now * 4) * 0.05);
    PK.button('win-next', T('next'), PK.W / 2 - 110, c.y + c.h - 86, 220, 62, () => S.goHome(true), 'green', { size: 30, pulse: true });
    c.after();
  };

  POP.fail = function () {
    if (!B.st) { S.close(); return; }
    const st = B.st, cost = EC.continueCost[Math.min(S.cont, EC.continueCost.length - 1)];
    const canBuy = S.cont < EC.continueCost.length;
    const c = card(380, P().streak > 0 ? 420 : 380, T('outOfMoves'), null);
    const cx = PK.W / 2;
    PK.text(T('leftToCollect'), cx, c.y + 62, 17, '#6b3410', { weight: 800 });
    const left = st.goals.filter(g => g.n > 0);
    goalRow(left, cx, c.y + 118, 50);
    if (canBuy) {
      PK.text(T('moreMoves', { n: EC.continueMoves }), cx, c.y + 180, 18, '#0b5a4c', { weight: 900, maxW: c.w - 40 });
      const can = P().coins >= cost;
      PK.button('cont', cost + '', cx - 110, c.y + 208, 220, 58, () => {
        if (P().coins < cost) { S.open('bank'); return; }
        P().coins -= cost; S.cont++;
        st.moves += EC.continueMoves;
        saveRun();
        S.close(); PK.sound('coin');
      }, can ? 'green' : 'off', { icon: 'coin', size: 26 });
      if (!can) PK.text(T('noCoins'), cx, c.y + 280, 14, '#b0402a', { weight: 800 });
    }
    if (P().streak > 0) {
      PK.spr('i_streak' + L.streakLevel(), c.x + 46, c.y + c.h - 100, 34);
      PK.text(T('streakLose', { n: P().streak }), cx + 14, c.y + c.h - 100, 13.5, '#b0402a', { weight: 900, maxW: c.w - 100 });
    }
    PK.button('giveup', T('giveUp'), cx - 90, c.y + c.h - 72, 180, 50, () => {
      PK.loseLife(); L.onLose(); P().run = null; PK.save();
      S.close(); S.open('lost'); PK.sound('lose');
    }, 'berry', { size: 22 });
    c.after();
  };

  POP.lost = function () {
    const c = card(360, 320, T('level', { n: S.lvl.id }), null);
    const cx = PK.W / 2;
    PK.text(T('failed'), cx, c.y + 66, 26, '#b0402a', { weight: 900 });
    PK.spr('mood_think', c.x + 64, c.y + 126, 96);
    PK.spr('life', cx - 26, c.y + 130, 64, 0.5);
    PK.text('−1', cx + 26, c.y + 132, 30, '#b0402a', { weight: 900 });
    const lives = PK.lives();
    if (lives > 0) PK.button('retry', T('retry'), cx - 100, c.y + 180, 200, 56, () => { S.close(); S.open('start', { lvl: S.lvl, pick: [false, false, false] }); }, 'green', { size: 26, pulse: true });
    else PK.text(T('nextLife', { t: PK.clock(PK.nextLifeIn()) }), cx, c.y + 205, 16, '#6b3410', { weight: 800 });
    PK.button('lost-home', T('home'), cx - 80, c.y + c.h - 66, 160, 46, () => S.goHome(false), 'light', { size: 20 });
    c.after();
  };

  POP.lives = function () {
    const lives = PK.lives();
    const c = card(360, 330, T('lives'), () => S.close());
    const cx = PK.W / 2;
    for (let k = 0; k < EC.maxLives; k++) PK.spr('life', cx + (k - 2) * 50, c.y + 90, 46, k < lives ? 1 : 0.25);
    PK.text(L.infinite() ? T('infLives', { t: PK.clock(L.infLeft()) }) : lives >= EC.maxLives ? T('livesFull') : T('nextIn', { t: PK.clock(PK.nextLifeIn()) }), cx, c.y + 145, 18, '#6b3410', { weight: 800 });
    PK.text(T('lifeRule'), cx, c.y + 175, 14, '#8a5a2a', { weight: 700, maxW: c.w - 40 });
    if (lives < EC.maxLives) {
      const can = P().coins >= EC.refillCost;
      PK.button('refill', T('refill', { n: EC.refillCost }), cx - 125, c.y + 210, 250, 56, () => {
        if (P().coins < EC.refillCost) return;
        P().coins -= EC.refillCost; P().lost = []; PK.save(); PK.sound('coin'); S.close();
      }, can ? 'green' : 'off', { icon: 'coin', size: 20 });
    } else PK.button('lives-ok', T('ok'), cx - 90, c.y + 215, 180, 52, () => S.close(), 'green', { size: 24 });
    c.after();
  };

  POP.shop = function (p) {
    const items = META.tools.map((t, k) => ({ kind: 'tool', k, t, price: EC.toolPrice[k], open: PK.unlocked(PK.toolKeys[k]), have: P().tools[k] }))
      .concat(META.boosts.map((t, k) => ({ kind: 'boost', k, t, price: EC.boostPrice[k], open: PK.unlocked('boost'), have: P().boosts[k] })));
    const c = card(400, 560, T('shop'), () => S.close());
    const cx = PK.W / 2;
    PK.spr('coin', cx - 40, c.y + 56, 32);
    PK.text(P().coins, cx + 4, c.y + 57, 22, '#5a2a08', { weight: 900, align: 'left' });
    const cols = 2, cw = (c.w - 50) / cols, rh = 98;
    items.forEach((it, n) => {
      const col = n % cols, row = Math.floor(n / cols);
      const x = c.x + 25 + col * cw, y = c.y + 84 + row * rh;
      const focus = (p.focus === it.k && it.kind === 'tool') || (p.boost === it.k && it.kind === 'boost');
      PK.fillRR(x + 4, y, cw - 8, rh - 10, 14, focus ? 'rgba(255,210,80,0.35)' : 'rgba(160,100,40,0.12)', focus ? '#e0a030' : null, 2);
      PK.spr(it.t.sprite, x + 34, y + 34, 50, it.open ? 1 : 0.4);
      PK.text(it.kind === 'tool' ? T('tool.' + it.t.id) : T('p.' + it.t.id), x + 64, y + 22, 14, '#4a2208', { align: 'left', weight: 800, maxW: cw - 76 });
      PK.text(T('have', { n: it.have }), x + 64, y + 44, 13, '#8a5a2a', { align: 'left', weight: 700, maxW: cw - 76 });
      if (!it.open) { PK.text(T('locked'), x + cw / 2, y + 72, 13, '#8a5a2a', { weight: 800, maxW: cw - 20 }); return; }
      const can = P().coins >= it.price;
      PK.button('buy' + it.kind + it.k, it.price + '', x + 12, y + 56, cw - 32, 30, () => {
        if (P().coins < it.price) { S.toast(T('noCoins')); return; }
        P().coins -= it.price;
        if (it.kind === 'tool') P().tools[it.k]++; else P().boosts[it.k]++;
        PK.save(); PK.sound('coin');
      }, can ? 'gold' : 'off', { icon: 'coin', size: 16, iconSize: 22 });
    });
    PK.button('shop-bank', T('bank'), cx - 90, c.y + c.h - 62, 180, 44, () => S.open('bank'), 'gold', { icon: 'i_coins2', size: 18 });
    PK.text(T('coinsInfo'), cx, c.y + c.h - 76, 12, '#8a5a2a', { weight: 700, maxW: c.w - 40 });
    c.after();
  };

  POP.pause = function () {
    const c = card(340, 360, T('pause'), () => S.close());
    const cx = PK.W / 2;
    PK.button('resume', T('continue'), cx - 120, c.y + 60, 240, 56, () => S.close(), 'green', { size: 24 });
    PK.button('snd', T(P().sound ? 'soundOn' : 'soundOff'), cx - 120, c.y + 128, 240, 50, () => { P().sound = !P().sound; PK.save(); }, 'light', { size: 20 });
    PK.button('help', T('howTo'), cx - 120, c.y + 190, 240, 50, () => S.open('help'), 'light', { size: 20 });
    PK.button('quit', T('quitLevel'), cx - 120, c.y + 252, 240, 50, () => {
      if (B.st && B.st.used > 0) S.open('quit'); else quitLevel();
    }, 'berry', { size: 20 });
    c.after();
  };

  POP.quit = function () {
    const c = card(340, 280, T('quitAsk'), () => S.close());
    const cx = PK.W / 2;
    PK.para(T('quitWarn'), cx, c.y + 90, c.w - 60, 18, '#4a2208');
    PK.button('stay', T('keepPlaying'), cx - 120, c.y + 140, 240, 52, () => { S.closeAll(); }, 'green', { size: 22 });
    PK.button('leave', T('leave'), cx - 100, c.y + 205, 200, 46, () => quitLevel(), 'berry', { icon: 'life', size: 18 });
    c.after();
  };

  POP.settings = function () {
    const c = card(340, 400, T('settings'), () => S.close());
    const cx = PK.W / 2;
    PK.button('snd', T(P().sound ? 'soundOn' : 'soundOff'), cx - 120, c.y + 64, 240, 52, () => { P().sound = !P().sound; PK.save(); }, 'light', { size: 20 });
    PK.button('lang', T('language') + ': ' + PK.langName(PK.lang), cx - 120, c.y + 128, 240, 52, () => S.open('lang', { page: -1 }), 'light', { size: 20 });
    PK.button('help', T('howTo'), cx - 120, c.y + 192, 240, 52, () => S.open('help'), 'light', { size: 20 });
    PK.text(PK.storage ? T('saved') : T('noStorage'), cx, c.y + 276, 13, '#8a5a2a', { weight: 700, maxW: c.w - 40 });
    PK.text(T('title') + ' · 4.1', cx, c.y + 300, 13, '#8a5a2a', { weight: 700, maxW: c.w - 40 });
    PK.button('set-ok', T('done'), cx - 90, c.y + c.h - 70, 180, 50, () => S.close(), 'green', { size: 22 });
    c.after();
  };

  // Language list, paged so it works without scrolling: "device language"
  // first, then all 70 languages by their own names.
  POP.lang = function (p) {
    const c = card(400, 620, T('language'), () => S.close());
    const cx = PK.W / 2, rh = 46, cols = 2;
    const rows = Math.max(3, Math.floor((c.h - 150) / rh)), per = rows * cols;
    const list = [{ code: 'auto', name: T('langAuto') + ' · ' + PK.langName(PK.deviceLang()) }].concat(PK.LANGS);
    // Page 0 holds one item less: the "device" row is two cells wide.
    const pages = Math.ceil((list.length + 1) / per);
    const cur = P().lang || 'auto';
    if (p.page < 0) p.page = Math.floor((Math.max(0, list.findIndex(l => l.code === cur)) + 1) / per);
    const cw = (c.w - 48) / cols, top = c.y + 56;
    const from = p.page === 0 ? 0 : p.page * per - 1, to = p.page === 0 ? per - 1 : from + per;
    list.slice(from, to).forEach((l, k) => {
      // "Device language" takes the whole first row.
      const slot = p.page === 0 ? (k === 0 ? 0 : k + 1) : k;
      const col = slot % cols, row = Math.floor(slot / cols);
      if (l.code === 'auto') {
        const on = cur === 'auto';
        PK.button('lang-auto', l.name, c.x + 27, top, c.w - 54, rh - 8, () => { P().lang = 'auto'; PK.save(); PK.applyLang(); }, on ? 'green' : 'light', { size: 17 });
        return;
      }
      const x = c.x + 24 + col * cw, y = top + row * rh;
      const on = l.code === cur;
      PK.button('lang-' + l.code, l.name, x + 3, y, cw - 6, rh - 8, () => { P().lang = l.code; PK.save(); PK.applyLang(); }, on ? 'green' : 'light', { size: 17 });
    });
    const by = c.y + c.h - 70;
    PK.button('lang-prev', '\u2066‹\u2069', c.x + 24, by, 64, 50, () => { p.page = (p.page + pages - 1) % pages; }, 'teal', { size: 30 });
    PK.text('\u2066' + (p.page + 1) + ' / ' + pages + '\u2069', cx, by + 25, 18, '#6b3410', { weight: 900 });
    PK.button('lang-next', '\u2066›\u2069', c.x + c.w - 88, by, 64, 50, () => { p.page = (p.page + 1) % pages; }, 'teal', { size: 30 });
    c.after();
  };

  POP.help = function () {
    const c = card(410, 560, T('howTo'), () => S.close());
    const cx = PK.W / 2;
    PK.para(T('helpIntro'), cx, c.y + 70, c.w - 50, 15, '#4a2208');
    META.powers.forEach((pw, k) => {
      const y = c.y + 120 + k * 82;
      PK.fillRR(c.x + 20, y, c.w - 40, 72, 14, 'rgba(160,100,40,0.12)');
      PK.spr(pw.sprite, c.x + 54, y + 36, 54);
      PK.text(T(pw.key) + ' — ' + T(pw.key + '.how'), c.x + 92, y + 20, 16, '#0b5a4c', { align: 'left', weight: 900, maxW: c.w - 120 });
      const lines = PK.wrap(T(pw.key + '.does'), c.w - 124, 13, 700);
      lines.slice(0, 2).forEach((l, j) => PK.text(l, c.x + 92, y + 42 + j * 16, 13, '#4a2208', { align: 'left', weight: 700, maxW: c.w - 120 }));
    });
    PK.para(T('helpOutro'), cx, c.y + c.h - 50, c.w - 50, 14, '#6b3410');
    c.after();
  };

  POP.welcome = function () {
    const c = card(380, 420, T('hello'), null);
    const cx = PK.W / 2;
    PK.spr('avatar', cx, c.y + 120, 140);
    ctx.beginPath(); ctx.arc(cx, c.y + 120, 68, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = '#e08a3a'; ctx.stroke();
    PK.para(T('welcome'), cx, c.y + 255, c.w - 60, 17, '#4a2208');
    PK.button('welcome-go', T('letsGo'), cx - 110, c.y + c.h - 84, 220, 60, () => { P().seen.welcome = 1; PK.save(); S.close(); S.openStart(); }, 'green', { size: 28, pulse: true });
    c.after();
  };

  // Called every frame before drawing.
  S.update = function (dt) {
    S.tickT = (S.tickT || 0) + dt;
    if (S.tickT > 1) { S.tickT = 0; L.tick(); S.homeNudges(); }
    if (S.pan && S.pan.target !== undefined) {
      S.pan.x += (S.pan.target - S.pan.x) * Math.min(1, dt * 4);
      if (Math.abs(S.pan.target - S.pan.x) < 0.002) S.pan.target = undefined;
    }
  };

  // ================================================================ draw root
  S.draw = function () {
    PK.zones = [];
    if (S.screen === 'home') homeDraw(); else playDraw();
    FX.drawFlyers();
    for (let k = 0; k < S.pops.length; k++) {
      const top = k === S.pops.length - 1;
      if (!top) continue;
      const zonesBefore = PK.zones.length;
      PK.zones.length = 0;
      const p = S.pops[k];
      POP[p.kind](p);
      void zonesBefore;
    }
    if (S.banner) drawBanner();
    if (S.skipHint && B.busy) {
      PK.text(T('tapSkip'), PK.W / 2, PK.H - 40, 18, '#fffdf0', { weight: 900, stroke: '#064a40', strokeW: 4 });
      PK.zone('skip', 0, 0, PK.W, PK.H, () => B.fastForward());
    }
    if (S.screen === 'home') FX.drawParts();
    const f = PK.now - S.fadeT;
    if (f < 0.35) { ctx.fillStyle = 'rgba(6,40,32,' + (1 - f / 0.35) + ')'; ctx.fillRect(0, 0, PK.W, PK.H); }
  };

  function drawBanner() {
    const k = PK.clamp((PK.now - S.banner.t0) / 0.45, 0, 1), W = PK.W, H = PK.H;
    ctx.fillStyle = 'rgba(8,30,24,' + 0.45 * k + ')'; ctx.fillRect(0, 0, W, H);
    const s = PK.ease.back(k), cy = H * 0.42;
    ctx.save(); ctx.translate(W / 2, cy); ctx.scale(s, s);
    PK.spr('mood_yum', 0, -100, 150);
    const bw = Math.min(W - 30, 360);
    ribbon('', 0, 14, bw);
    PK.text(S.banner.text, 0, 12, 46, '#fff5b8', { weight: 900, stroke: '#7a3d12', strokeW: 7 });
    ctx.restore();
  }
})();
