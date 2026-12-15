// ============================================================
// MODULE: Visual effects
// FILE: web/fx.js
//
// PURPOSE:
// Particles, icons that fly to the HUD, lemonade streaks, mixer
// waves, plane flights, jelly beams, confetti and screen shake.
// Effects never touch game rules; they only read positions.
// ============================================================
(function () {
  'use strict';
  const PK = window.PK, ctx = PK.ctx;
  const FX = PK.FX = { parts: [], flyers: [], fx: [], shake: 0 };

  // Juice colours per fruit (strawberry, blueberry, lemon, mint, cookie).
  FX.JUICE = ['#ff3346', '#3d6cff', '#ffd52e', '#58d23e', '#e0a050'];

  FX.clear = function () { FX.parts.length = 0; FX.flyers.length = 0; FX.fx.length = 0; FX.shake = 0; };

  FX.burst = function (x, y, color, n, speed, size) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, g: speed * 2.2, t: 0,
        life: 0.35 + Math.random() * 0.3, size: size * (0.5 + Math.random() * 0.6), color, kind: 'dot' });
    }
  };
  FX.sparks = function (x, y, n, speed, size) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, t: 0, life: 0.3 + Math.random() * 0.35,
        size: size * (0.5 + Math.random() * 0.7), sprite: 'fx_spark', rot: Math.random() * 6, vr: 4 });
    }
  };
  FX.debris = function (x, y, sprite, n, speed, size) {
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = speed * (0.5 + Math.random() * 0.8);
      FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: speed * 3, t: 0, life: 0.55 + Math.random() * 0.35,
        size: size * (0.6 + Math.random() * 0.6), sprite, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
    }
  };
  FX.confetti = function (x, y, n, spread) {
    const cols = ['#ff4f6a', '#ffd23a', '#3fd14a', '#2f8cff', '#ff8fd0', '#ffffff'];
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread, v = 380 + Math.random() * 420;
      FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, drag: 1.6, t: 0, life: 1.6 + Math.random() * 0.8,
        size: 7 + Math.random() * 6, kind: 'paper', color: cols[k % cols.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16 });
    }
  };
  FX.ring = function (x, y, r0, r1, dur, color, width) {
    FX.fx.push({ kind: 'ring', x, y, r0, r1, t: 0, dur, color: color || '#ffffff', width: width || 6 });
  };
  FX.flash = function (x, y, r, dur) { FX.fx.push({ kind: 'flash', x, y, r, t: 0, dur: dur || 0.3 }); };
  // Bright streak travelling from (x, y) in both directions along an axis.
  FX.streak = function (x, y, vertical, speed, lenMax, clip) {
    FX.fx.push({ kind: 'streak', x, y, vertical, speed, t: 0, dur: lenMax / speed + 0.25, lenMax, clip });
  };
  // Mixer whirlpool: spinning cream spirals and a vibrating mixer in the middle.
  FX.swirl = function (x, y, r, dur, size) { FX.fx.push({ kind: 'swirl', x, y, r, t: 0, dur, size }); };
  // Bits thrown around a centre: tangential speed makes them circle outwards.
  FX.spin = function (x, y, cx, cy, n, speed, size, look) {
    const a0 = Math.atan2(y - cy, x - cx);
    for (let k = 0; k < n; k++) {
      const a = a0 + (Math.random() - 0.5) * 0.8, v = speed * (0.6 + Math.random() * 0.7);
      const p = { x, y, vx: -Math.sin(a) * v + Math.cos(a) * v * 0.25, vy: Math.cos(a) * v + Math.sin(a) * v * 0.25,
        g: 0, drag: 2.2, t: 0, life: 0.45 + Math.random() * 0.3, size: size * (0.5 + Math.random() * 0.6), rot: Math.random() * 6, vr: 10 };
      if (look.sprite) p.sprite = look.sprite; else { p.color = look.color; p.kind = 'dot'; }
      FX.parts.push(p);
    }
  };
  // A sprite that grows and fades in place (glow, puff, splash).
  FX.pop = function (sprite, x, y, s0, s1, dur, delay, spin, add) {
    FX.fx.push({ kind: 'pop', sprite, x, y, s0, s1, t: -(delay || 0), dur, spin: spin || 0, add: !!add });
  };
  // The toy plane with a spinning propeller; it faces left unless flipped.
  FX.plane = function (x, y, w, a, rot, flip, spin) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); if (flip) ctx.scale(-1, 1);
    PK.spr('p_plane', 0, 0, w, a);
    ctx.translate(-w * 0.35, -w * 0.045); ctx.scale(0.34, 1); ctx.rotate(PK.now * spin);
    PK.spr('p_prop', 0, 0, w * 0.5, a);
    ctx.restore();
  };
  FX.beam = function (x0, y0, x1, y1, delay, dur) { FX.fx.push({ kind: 'beam', x0, y0, x1, y1, t: -delay, dur }); };
  FX.flight = function (sprite, x0, y0, x1, y1, dur, size, carry) {
    FX.fx.push({ kind: 'flight', sprite, x0, y0, x1, y1, t: 0, dur, size, carry });
  };
  // An icon that travels to the HUD (goal counter, coins, stars).
  FX.fly = function (sprite, x0, y0, x1, y1, size, dur, delay, onArrive, size1) {
    FX.flyers.push({ sprite, x0, y0, x1, y1, size, size1: size1 || size * 0.8, dur, t: -(delay || 0), onArrive, done: false });
  };

  FX.update = function (dt) {
    for (const p of FX.parts) {
      p.t += dt;
      if (p.drag) { p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * 0.4 * dt; }
      p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
    }
    FX.parts = FX.parts.filter(p => p.t < p.life);
    for (const f of FX.fx) f.t += dt;
    FX.fx = FX.fx.filter(f => f.t < f.dur);
    for (const f of FX.flyers) {
      f.t += dt;
      if (!f.done && f.t >= f.dur) { f.done = true; if (f.onArrive) f.onArrive(); }
    }
    FX.flyers = FX.flyers.filter(f => !f.done);
    FX.shake = Math.max(0, FX.shake - dt * 2.5);
  };

  FX.drawFx = function () {
    for (const f of FX.fx) {
      const k = PK.clamp(f.t / f.dur, 0, 1);
      if (f.t < 0) continue;
      if (f.kind === 'ring') {
        const r = PK.lerp(f.r0, f.r1, PK.ease.out(k));
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.lineWidth = f.width * (1 - k) + 1; ctx.strokeStyle = f.color; ctx.globalAlpha = 1 - k; ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.kind === 'flash') {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * (0.6 + k));
        g.addColorStop(0, 'rgba(255,250,210,' + (0.9 * (1 - k)) + ')');
        g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + k), 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'streak') {
        const head = Math.min(f.lenMax, f.t * f.speed), fade = PK.clamp((f.t * f.speed - f.lenMax) / (f.speed * 0.25), 0, 1);
        ctx.save();
        if (f.clip) { ctx.beginPath(); ctx.rect(f.clip.x, f.clip.y, f.clip.w, f.clip.h); ctx.clip(); }
        for (const dir of [-1, 1]) {
          const hx = f.vertical ? f.x : f.x + dir * head, hy = f.vertical ? f.y + dir * head : f.y;
          const tail = Math.max(0, head - 160);
          const tx = f.vertical ? f.x : f.x + dir * tail, ty = f.vertical ? f.y + dir * tail : f.y;
          const g = ctx.createLinearGradient(tx, ty, hx, hy);
          g.addColorStop(0, 'rgba(255,240,120,0)');
          g.addColorStop(1, 'rgba(255,250,200,' + (0.95 * (1 - fade)) + ')');
          ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = 16;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,' + (1 - fade) + ')';
          ctx.beginPath(); ctx.moveTo(PK.lerp(tx, hx, 0.5), PK.lerp(ty, hy, 0.5)); ctx.lineTo(hx, hy); ctx.stroke();
          if (fade < 1) PK.spr('p_lem_wave', hx, hy, 74, 1 - fade, f.vertical ? dir * Math.PI / 2 : (dir < 0 ? Math.PI : 0));
        }
        ctx.restore();
      } else if (f.kind === 'swirl') {
        const a = Math.sin(k * Math.PI), rot = f.t * 11, R = f.r * (1 - k * 0.35);
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
        g.addColorStop(0, 'rgba(255,246,222,' + 0.55 * a + ')');
        g.addColorStop(0.7, 'rgba(255,214,226,' + 0.35 * a + ')');
        g.addColorStop(1, 'rgba(255,214,226,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, Math.PI * 2); ctx.fill();
        PK.spr('p_mix_swirl', f.x, f.y, R * 1.7, 0.9 * a, -rot * 0.5);
        const cols = ['255,250,236', '255,170,200', '255,228,150'];
        ctx.lineCap = 'round';
        for (let j = 0; j < 6; j++) {
          const a0 = rot + j * Math.PI / 3;
          ctx.beginPath();
          for (let s = 0; s <= 16; s++) {
            const q = s / 16, ang = a0 + q * 2.6, rr = R * (1 - q * 0.82);
            const px = f.x + Math.cos(ang) * rr, py = f.y + Math.sin(ang) * rr;
            if (s) ctx.lineTo(px, py); else ctx.moveTo(px, py);
          }
          ctx.strokeStyle = 'rgba(' + cols[j % 3] + ',' + 0.85 * a + ')';
          ctx.lineWidth = Math.max(2, f.size * 0.16 * a);
          ctx.stroke();
        }
        const buzz = Math.sin(f.t * 70) * 0.12;
        PK.spr('p_mix_on', f.x + Math.sin(f.t * 90) * 2, f.y + Math.cos(f.t * 80) * 2, f.size * (1.25 + 0.08 * Math.sin(f.t * 40)), Math.min(1, (1 - k) * 4), buzz);
      } else if (f.kind === 'pop') {
        const s = PK.lerp(f.s0, f.s1, PK.ease.out(k));
        if (f.add) ctx.globalCompositeOperation = 'lighter';
        PK.spr(f.sprite, f.x, f.y, s, k < 0.5 ? 1 : (1 - k) * 2, f.t * f.spin);
        ctx.globalCompositeOperation = 'source-over';
      } else if (f.kind === 'beam') {
        const a = Math.sin(k * Math.PI);
        const len = Math.hypot(f.x1 - f.x0, f.y1 - f.y0);
        if (len > 1) PK.spr('p_rainbow', (f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, len, 0.85 * a, Math.atan2(f.y1 - f.y0, f.x1 - f.x0), 30 / (len * 0.77));
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * a) + ')'; ctx.lineWidth = 5 * a + 1;
        ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,120,220,' + (0.5 * a) + ')'; ctx.lineWidth = 12 * a + 1;
        ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
      } else if (f.kind === 'flight') {
        const e = PK.ease.inOut(k), x = PK.lerp(f.x0, f.x1, e), y = PK.lerp(f.y0, f.y1, e) - Math.sin(k * Math.PI) * 90;
        const dx = f.x1 - f.x0, dy = f.y1 - f.y0 - Math.cos(k * Math.PI) * 280;
        if (f.carry) PK.spr(f.carry, x + 6, y + 12, f.size * 0.7);
        const right = f.x1 >= f.x0, tilt = Math.atan2(dy, Math.abs(dx) + 1) * 0.35 * (right ? 1 : -1);
        FX.plane(x, y, f.size * 1.15 * (1 + 0.25 * Math.sin(k * Math.PI)), 1, tilt, right, 40);
        if (Math.random() < 0.5) FX.parts.push({ x: x + (right ? -1 : 1) * f.size * 0.45, y, vx: 0, vy: -10, g: 0, t: 0, life: 0.45, size: f.size * (0.22 + Math.random() * 0.12), sprite: 'p_poof', rot: Math.random() * 6, vr: 1 });
      }
    }
  };

  FX.drawParts = function () {
    for (const p of FX.parts) {
      const k = p.t / p.life, a = k > 0.6 ? (1 - k) / 0.4 : 1;
      if (p.sprite) PK.spr(p.sprite, p.x, p.y, p.size, a, p.rot);
      else if (p.kind === 'paper') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.rot * 1.7));
        ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7); ctx.restore();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = a; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  };

  FX.drawFlyers = function () {
    for (const f of FX.flyers) {
      if (f.t < 0) continue;
      const k = PK.clamp(f.t / f.dur, 0, 1), e = PK.ease.inOut(k);
      const x = PK.lerp(f.x0, f.x1, e) + Math.sin(k * Math.PI) * (f.x1 > f.x0 ? -40 : 40);
      const y = PK.lerp(f.y0, f.y1, e) - Math.sin(k * Math.PI) * 50;
      const s = PK.lerp(f.size, f.size1, e) * (1 + 0.25 * Math.sin(k * Math.PI));
      PK.spr(f.sprite, x, y, s);
    }
  };
})();
