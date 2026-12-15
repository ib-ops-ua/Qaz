// ============================================================
// MODULE: Main loop and input
// FILE: web/main.js
//
// PURPOSE:
// Starts the game after assets load, runs the frame loop and turns
// pointer events into button presses, board drags and scene panning.
// ============================================================
(function () {
  'use strict';
  const PK = window.PK, S = PK.S, B = PK.B, FX = PK.FX, ctx = PK.ctx;
  let last = 0, ready = false;

  function frame(ts) {
    const t = ts / 1000;
    PK.dt = last ? Math.min(0.05, Math.max(0, t - last)) : 0.016;
    last = t;
    PK.now += PK.dt;
    requestAnimationFrame(frame);
    if (!ready) return;
    try {
      FX.update(PK.dt);
      if (S.screen === 'play') B.update(PK.dt);
      S.update(PK.dt);
      ctx.setTransform(PK.DPR, 0, 0, PK.DPR, 0, 0);
      S.draw();
    } catch (err) {
      // Keep the loop alive; report once per message.
      if (!frame.seen) frame.seen = {};
      if (!frame.seen[err.message]) { frame.seen[err.message] = 1; console.error(err); }
    }
  }

  function hit(x, y) {
    for (let k = PK.zones.length - 1; k >= 0; k--) {
      const z = PK.zones[k];
      if (x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h) return z;
    }
    return null;
  }
  function pos(e) {
    const r = PK.cv.getBoundingClientRect();
    return [(e.clientX - r.left) * PK.W / r.width, (e.clientY - r.top) * PK.H / r.height];
  }

  let pointer = null;
  function down(e) {
    if (!ready || (pointer && pointer.id !== e.pointerId)) return;
    PK.unlockAudio();
    const [x, y] = pos(e);
    const z = hit(x, y);
    pointer = { id: e.pointerId, x, y, lx: x, z };
    try { PK.cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (z && !(z.opts && z.opts.pan)) { PK.press = { id: z.id, inside: true }; return; }
    if (S.screen === 'play' && !S.pops.length && !S.skipHint && !S.banner) B.down(x, y);
  }
  function move(e) {
    if (!pointer || pointer.id !== e.pointerId) return;
    const [x, y] = pos(e);
    const z = pointer.z;
    if (z && z.opts && z.opts.pan) { S.homePan(x - pointer.lx); pointer.lx = x; return; }
    if (z) { PK.press = { id: z.id, inside: x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h }; return; }
    if (S.screen === 'play') B.move(x, y);
  }
  function up(e) {
    if (!pointer || pointer.id !== e.pointerId) return;
    const [x, y] = pos(e);
    const z = pointer.z;
    pointer = null;
    PK.press = null;
    if (z && !(z.opts && z.opts.pan)) {
      const now = hit(x, y);
      if (now && now.id === z.id && z.fn) { PK.sound('click'); z.fn(); }
      return;
    }
    if (S.screen === 'play' && !S.pops.length) B.up(x, y);
  }
  function cancel() { pointer = null; PK.press = null; B.drag = null; }

  function boot() {
    const box = document.getElementById('loading');
    box.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = PK.T('title');
    box.appendChild(b);
    box.appendChild(document.createTextNode(PK.T('loading')));
    PK.resize();
    window.addEventListener('resize', PK.resize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', PK.resize);
    const cv = PK.cv;
    cv.addEventListener('pointerdown', e => { e.preventDefault(); down(e); });
    cv.addEventListener('pointermove', e => { e.preventDefault(); move(e); });
    cv.addEventListener('pointerup', e => { e.preventDefault(); up(e); });
    cv.addEventListener('pointercancel', cancel);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { cancel(); if (document.hidden) PK.save(); });
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (S.pops.length) S.close(); else if (S.screen === 'play' && !B.busy) S.open('pause'); }
    });
    requestAnimationFrame(frame);
    PK.loadAssets().then(() => {
      document.getElementById('loading').hidden = true;
      ready = true;
      if (PK.P.run) S.resume();
      else if (!PK.P.seen.welcome) S.open('welcome');
    }).catch(err => {
      document.getElementById('loading').textContent = PK.T('loadError');
      console.error(err);
    });
  }
  boot();
})();
