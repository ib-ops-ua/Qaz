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

  // Slow phones: if frames take longer than ~28 ms for three seconds in a
  // row, draw at a lower pixel density (2.5 → 2 → 1.5). Our own code takes
  // about a millisecond a frame; the cost is filling the big canvas.
  const pace = { sum: 0, n: 0 };
  function adapt(gap) {
    if (document.hidden || gap > 0.25) { pace.sum = 0; pace.n = 0; return; }
    pace.sum += gap; pace.n++;
    if (pace.sum < 3) return;
    const avg = pace.sum / pace.n;
    pace.sum = 0; pace.n = 0;
    if (avg > 0.028 && PK.maxDPR > 1.5 && Math.min(PK.maxDPR, window.devicePixelRatio || 1) > 1.5) {
      PK.maxDPR -= 0.5;
      PK.resize();
    }
  }

  function frame(ts) {
    const t = ts / 1000;
    if (last && ready) adapt(t - last);
    PK.dt = last ? Math.min(0.05, Math.max(0, t - last)) : 0.016;
    last = t;
    PK.now += PK.dt;
    requestAnimationFrame(frame);
    if (!ready) return;
    const t0 = performance.now();
    try {
      FX.update(PK.dt);
      if (S.screen === 'play') B.update(PK.dt);
      S.update(PK.dt);
      ctx.setTransform(PK.DPR, 0, 0, PK.DPR, 0, 0);
      S.draw();
      if (PK.showFps) fps(performance.now() - t0);
    } catch (err) {
      // Keep the loop alive; report once per message.
      if (!frame.seen) frame.seen = {};
      if (!frame.seen[err.message]) { frame.seen[err.message] = 1; console.error(err); }
    }
  }

  // Frame counter for testing on a phone (five taps on the version in
  // the settings): frames per second and the time our code takes a frame.
  const meter = { n: 0, t: 0, fps: 0, work: 0, sum: 0 };
  function fps(workMs) {
    meter.n++; meter.sum += workMs; meter.t += PK.dt;
    if (meter.t >= 0.5) { meter.fps = meter.n / meter.t; meter.work = meter.sum / meter.n; meter.n = 0; meter.t = 0; meter.sum = 0; }
    const txt = Math.round(meter.fps) + ' fps · ' + meter.work.toFixed(1) + ' ms · ×' + PK.DPR.toFixed(1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(PK.W / 2 - 80, 2, 160, 20);
    PK.text(txt, PK.W / 2, 12, 12, meter.fps < 50 ? '#ff9a7a' : '#b8ffb0', { weight: 800 });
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
