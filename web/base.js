// ============================================================
// MODULE: Base layer of the portable client
// FILE: web/base.js
//
// PURPOSE:
// Canvas, clock, assets, drawing primitives, sound, saves and the
// economy helpers. Everything else builds on window.PK from here.
//
// DEPENDENCIES: web/engine.js (window.M3), build-time GAME_DATA/GAME_ASSETS.
// ============================================================
(function () {
  'use strict';
  const PK = window.PK = {};
  const DATA = window.GAME_DATA, ASSETS = window.GAME_ASSETS;
  PK.E = window.M3;
  PK.DATA = DATA;
  PK.META = DATA.meta;
  PK.LEVELS = DATA.levels;
  PK.MUSIC_LEN = DATA.musicLen || {};
  PK.VERSION = '4.3';

  // ---------------------------------------------------------------- language
  // 70 dictionaries ship with the page. 'auto' follows the browser/device
  // language; a manual pick in Settings is stored in the profile.
  PK.LANGS = DATA.i18n.languages;
  PK.T = function (key, p) {
    let s = PK.dict[key];
    if (s === undefined) s = DATA.i18n.dicts['en-US'][key];
    if (s === undefined) s = DATA.i18n.dicts.uk[key];
    if (s === undefined) s = key;
    if (p) for (const k in p) s = s.split('{' + k + '}').join(String(p[k]));
    return s;
  };
  // Map BCP 47 tags (navigator.languages, Android locales) to a shipped language.
  PK.pickLang = function (tags) {
    const codes = PK.LANGS.map(l => l.code), lower = codes.map(c => c.toLowerCase());
    for (const raw of tags) {
      if (!raw) continue;
      const tag = String(raw).replace(/_/g, '-').toLowerCase(), parts = tag.split('-'), base = parts[0];
      const exact = lower.indexOf(tag);
      if (exact >= 0) return codes[exact];
      if (base === 'zh') return /hant|tw|hk|mo/.test(tag) ? 'zh-Hant' : 'zh-Hans';
      if (base === 'en') return /-(gb|ie|au|nz|za|in)\b/.test(tag) ? 'en-GB' : 'en-US';
      if (base === 'pt') return 'pt-PT';
      if (base === 'no' || base === 'nb') return 'nb';
      if (base === 'tl' || base === 'fil') return 'fil';
      if (base === 'iw') return 'he';
      if (base === 'in') return 'id';
      if (base === 'sh') return 'hr';
      const i = lower.indexOf(base);
      if (i >= 0) return codes[i];
    }
    return 'en-US';
  };
  PK.deviceLang = function () {
    const tags = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en-US'];
    return PK.pickLang(tags);
  };
  PK.applyLang = function () {
    const want = PK.P && PK.P.lang && PK.P.lang !== 'auto' ? PK.P.lang : PK.deviceLang();
    PK.lang = DATA.i18n.dicts[want] ? want : 'en-US';
    PK.dict = DATA.i18n.dicts[PK.lang];
    const info = PK.LANGS.find(l => l.code === PK.lang);
    PK.rtl = !!(info && info.rtl);
    document.documentElement.lang = PK.lang;
    document.documentElement.dir = PK.rtl ? 'rtl' : 'ltr';
    document.title = PK.T('title') + ' · ' + PK.T('subtitle');
    PK.segmenter = null;
    PK.noSpaces = /^(zh|ja|th)/.test(PK.lang);
    try { if (window.Intl && Intl.Segmenter) PK.segmenter = new Intl.Segmenter(PK.lang, { granularity: 'word' }); } catch (e) { PK.segmenter = null; }
  };
  PK.dict = DATA.i18n.dicts.uk;
  PK.langName = code => { const l = PK.LANGS.find(x => x.code === code); return l ? l.name : code; };
  // Chapter words: PK.chText('name'|'story'|'done', chapterIndex?) and task names.
  PK.chText = (field, k) => PK.T('ch' + ((k === undefined ? PK.P.chapter : k) + 1) + '.' + field);
  PK.taskName = (ti, k) => PK.T('ch' + ((k === undefined ? PK.P.chapter : k) + 1) + '.t' + (ti + 1));

  // ---------------------------------------------------------------- canvas
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  PK.cv = cv;
  PK.ctx = ctx;
  PK.W = 0; PK.H = 0; PK.DPR = 1;
  PK.now = 0;           // seconds since start, advanced by the main loop
  PK.dt = 0;

  // Sharpness cap; the main loop lowers it on phones that cannot keep up.
  PK.maxDPR = 2.5;
  PK.resize = function () {
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : window.innerWidth);
    const h = Math.round(vv ? vv.height : window.innerHeight);
    PK.W = Math.max(280, w); PK.H = Math.max(360, h);
    PK.DPR = Math.min(PK.maxDPR, window.devicePixelRatio || 1);
    cv.width = Math.round(PK.W * PK.DPR);
    cv.height = Math.round(PK.H * PK.DPR);
    cv.style.width = PK.W + 'px';
    cv.style.height = PK.H + 'px';
    PK.layoutDirty = true;
  };

  // ---------------------------------------------------------------- math
  PK.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  PK.lerp = (a, b, t) => a + (b - a) * t;
  PK.ease = {
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t,
    inOut: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    elastic: t => t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1
  };

  // ---------------------------------------------------------------- assets
  PK.img = {};
  PK.sfx = {};
  PK.loadAssets = function () {
    const jobs = [];
    const load = (key, src) => jobs.push(new Promise((ok, fail) => {
      const im = new Image();
      im.onload = () => { PK.img[key] = im; ok(); };
      im.onerror = fail;
      im.src = src;
    }));
    load('sprites', ASSETS.sprites);
    for (const k in ASSETS.scenes) load(k, ASSETS.scenes[k]);
    if (window.FontFace && document.fonts) {
      for (const w of ['700', '800', '900']) {
        const f = new FontFace('Nunito', 'url(' + ASSETS.fonts[w] + ')', { weight: w });
        jobs.push(f.load().then(ff => document.fonts.add(ff)).catch(() => {}));
      }
    }
    return Promise.all(jobs);
  };

  const RECTS = DATA.sprites.rects, SLICES = DATA.sprites.slices || {};
  PK.hasSpr = (name) => !!RECTS[name];
  // Draw sprite centred at (x, y); size is the drawn width.
  PK.spr = function (name, x, y, size, alpha, rot, sy) {
    const r = RECTS[name];
    if (!r) return;
    const w = size, h = size * r[3] / r[2] * (sy || 1);
    if (alpha !== undefined && alpha < 1) { if (alpha <= 0) return; ctx.globalAlpha = alpha; }
    if (rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.drawImage(PK.img.sprites, r[0], r[1], r[2], r[3], -w / 2, -h / 2, w, h);
      ctx.restore();
    } else ctx.drawImage(PK.img.sprites, r[0], r[1], r[2], r[3], x - w / 2, y - h / 2, w, h);
    if (alpha !== undefined) ctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- text
  PK.FONT = 'Nunito, "Noto Sans", system-ui, sans-serif';
  PK.text = function (s, x, y, size, color, o) {
    o = o || {};
    s = String(s);
    const weight = o.weight || 800;
    ctx.font = weight + ' ' + size + 'px ' + PK.FONT;
    if (o.maxW) {
      const w = ctx.measureText(s).width;
      if (w > o.maxW) { size = size * o.maxW / w; ctx.font = weight + ' ' + size + 'px ' + PK.FONT; }
    }
    let align = o.align || 'center';
    // In right-to-left languages a left-aligned label inside a box is mirrored.
    if (PK.rtl && align === 'left' && o.maxW) { x += o.maxW; align = 'right'; }
    ctx.textAlign = align;
    ctx.direction = PK.rtl ? 'rtl' : 'ltr';
    ctx.textBaseline = 'middle';
    if (o.shadow) {
      ctx.fillStyle = o.shadow;
      ctx.fillText(s, x, y + Math.max(1.5, size * 0.07));
    }
    if (o.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = o.strokeW || Math.max(2, size * 0.18);
      ctx.strokeStyle = o.stroke;
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
    return size;
  };
  // Line breaking that also works for scripts without spaces (CJK, Thai):
  // Intl.Segmenter gives word pieces; plain splitting on spaces is the fallback.
  PK.wrap = function (s, maxW, size, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px ' + PK.FONT;
    s = String(s);
    let pieces;
    if (PK.segmenter && PK.noSpaces) {
      // Words for Chinese, Japanese and Thai; punctuation sticks to the word before it.
      pieces = [];
      for (const g of PK.segmenter.segment(s)) {
        if (pieces.length && (!g.isWordLike || /^[\s]+$/.test(g.segment))) pieces[pieces.length - 1] += g.segment;
        else pieces.push(g.segment);
      }
    } else pieces = s.match(/\S+\s*|\s+/g) || [];
    const lines = [];
    let cur = '';
    for (const piece of pieces) {
      const t = cur + piece;
      if (cur.trim() && ctx.measureText(t.trim()).width > maxW) { lines.push(cur.trim()); cur = piece.trimStart(); } else cur = t;
    }
    if (cur.trim()) lines.push(cur.trim());
    return lines;
  };
  PK.para = function (s, x, y, maxW, size, color, o) {
    o = o || {};
    const lines = PK.wrap(s, maxW, size, o.weight || 700), lh = size * 1.22;
    const top = y - (lines.length - 1) * lh / 2;
    lines.forEach((l, k) => PK.text(l, x, top + k * lh, size, color, Object.assign({ weight: 700, maxW: maxW + 4 }, o)));
    return lines.length * lh;
  };

  // ---------------------------------------------------------------- shapes
  PK.rr = function (x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  // Same rounded rectangle as a sub-path, for even-odd cut-outs.
  PK.rrPath = function (x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  PK.grad = function (x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  };
  PK.fillRR = function (x, y, w, h, r, fill, stroke, lw) {
    PK.rr(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  };

  // Warm wood frame used by panels, the board and buttons.
  // Nine-slice: corners keep their shape, edges and middle stretch. k scales the corners.
  PK.nine = function (name, x, y, w, h, k, alpha) {
    const r = RECTS[name];
    if (!r) return;
    const s = SLICES[name] || [r[2] * 0.3, r[3] * 0.3, r[2] * 0.3, r[3] * 0.3];
    k = Math.min(k || 1, w / (s[0] + s[2]), h / (s[1] + s[3]));
    const sx = [r[0], r[0] + s[0], r[0] + r[2] - s[2], r[0] + r[2]], sy = [r[1], r[1] + s[1], r[1] + r[3] - s[3], r[1] + r[3]];
    const dx = [x, x + s[0] * k, x + w - s[2] * k, x + w], dy = [y, y + s[1] * k, y + h - s[3] * k, y + h];
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const sw = sx[i + 1] - sx[i], sh = sy[j + 1] - sy[j], dw = dx[i + 1] - dx[i], dh = dy[j + 1] - dy[j];
      if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(PK.img.sprites, sx[i], sy[j], sw, sh, dx[i], dy[j], dw, dh);
    }
    ctx.globalAlpha = 1;
  };
  // Three-slice: end caps keep their shape at height h, the middle stretches.
  PK.three = function (name, x, y, w, h, capK) {
    const r = RECTS[name];
    if (!r) return;
    // capK: one factor for both ends, or [left, right] (an icon on the left end).
    const k = h / r[3], ck = Array.isArray(capK) ? capK : [capK || 0.5, capK || 0.5];
    const cl = Math.min(r[3] * ck[0], r[2] / 2 - 1), cr = Math.min(r[3] * ck[1], r[2] / 2 - 1);
    const dl = Math.min(cl * k, w / 2), dr = Math.min(cr * k, w / 2);
    ctx.drawImage(PK.img.sprites, r[0], r[1], cl, r[3], x, y, dl, h);
    ctx.drawImage(PK.img.sprites, r[0] + cl, r[1], r[2] - cl - cr, r[3], x + dl, y, w - dl - dr, h);
    ctx.drawImage(PK.img.sprites, r[0] + r[2] - cr, r[1], cr, r[3], x + w - dr, y, dr, h);
  };
  // Numbers drawn with the owner's cartoon digits; tone 'c' cream or 'g' gold.
  const DIGITS = '0123456789+-x/:%';
  PK.num = function (str, x, y, h, tone, align) {
    str = String(str).replace('×', 'x').replace('−', '-');
    const parts = [...str].map(ch => DIGITS.indexOf(ch));
    if (parts.some(i => i < 0 || !RECTS['d' + (tone || 'c') + '_' + i])) return false;
    const ws = parts.map(i => { const r = RECTS['d' + (tone || 'c') + '_' + i]; return r[2] * (h / 52); });
    const gap = -h * 0.06, total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
    let cx = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
    parts.forEach((i, k) => {
      const r = RECTS['d' + (tone || 'c') + '_' + i], dh = r[3] * (h / 52);
      ctx.drawImage(PK.img.sprites, r[0], r[1], r[2], r[3], cx, y - dh / 2 + (i >= 10 && i !== 13 ? 0 : 0), ws[k], dh);
      cx += ws[k] + gap;
    });
    return true;
  };
  // Plates inside windows and progress bars, from the owner's kit.
  const PLATES = { hi: 'ui_plate_hi', ok: 'ui_plate_ok', off: 'ui_plate_off' };
  PK.plate = function (x, y, w, h, st) { PK.nine(PLATES[st] || 'ui_plate', x, y, w, h, 0.36); };
  PK.bar = function (x, y, w, h, frac, tone) {
    PK.three('ui_bar', x, y, w, h);
    frac = PK.clamp(frac, 0, 1);
    if (frac <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y - 2, Math.max(h, w * frac), h + 4); ctx.clip();
    PK.three(tone === 'gold' ? 'ui_bar_gold' : 'ui_bar_green', x, y, w, h);
    ctx.restore();
  };
  PK.wood = function (x, y, w, h, r) {
    PK.fillRR(x, y + 4, w, h, r, '#6b3410');
    PK.fillRR(x, y, w, h, r, PK.grad(x, y, x, y + h, ['#e8a052', '#c97a30', '#a85d1f']), '#7a3d12', 1.5);
    PK.fillRR(x + 2, y + 2, w - 4, h - 4, r - 2, null, 'rgba(255,224,160,0.75)', 1.5);
  };
  PK.paper = function (x, y, w, h, r) {
    PK.fillRR(x, y, w, h, r, PK.grad(x, y, x, y + h, ['#fffaf0', '#fff0cf']));
  };
  // Red picnic gingham.
  PK.gingham = function (x, y, w, h, size) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#fff6e4'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(214,58,52,0.42)';
    for (let k = 0; k < w; k += size * 2) ctx.fillRect(x + k, y, size, h);
    for (let k = 0; k < h; k += size * 2) ctx.fillRect(x, y + k, w, size);
    ctx.restore();
  };
  // Cover-fit an image into a rect with focus point fx, fy (0..1).
  PK.cover = function (im, x, y, w, h, fx, fy, alpha) {
    const s = Math.max(w / im.width, h / im.height);
    const sw = w / s, sh = h / s;
    const sx = PK.clamp((im.width - sw) * (fx === undefined ? 0.5 : fx), 0, im.width - sw);
    const sy = PK.clamp((im.height - sh) * (fy === undefined ? 0.5 : fy), 0, im.height - sh);
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
    ctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- buttons
  // Hit zones are rebuilt on every frame by whatever draws them.
  PK.zones = [];
  PK.press = null;
  PK.zoneXf = null;
  PK.zone = function (id, x, y, w, h, fn, opts) {
    const t = PK.zoneXf;
    if (t) { x = t.cx + (x - t.cx) * t.s; y = t.cy + (y - t.cy) * t.s; w *= t.s; h *= t.s; }
    PK.zones.push({ id, x, y, w, h, fn, opts: opts || {} });
  };
  const TONES = {
    green: ['#9be35d', '#4dbb3f', '#23903a', '#11632a', '#fffde8'],
    teal: ['#6fd8c0', '#22a68e', '#0b7663', '#06524a', '#fffde8'],
    berry: ['#ff9f8a', '#ee5450', '#c8323f', '#8c1e2c', '#fffde8'],
    light: ['#fffbe8', '#ffe8b8', '#ffd690', '#a8641f', '#6b3410'],
    gold: ['#fff38a', '#ffc72c', '#f09a0e', '#a35a06', '#fffde8'],
    plum: ['#e0b4ff', '#a45ae6', '#7a32c2', '#4a137a', '#fffde8'],
    off: ['#eee6d2', '#ddd2b8', '#cbbd9e', '#9a8a68', '#7a6a50']
  };
  const BTN_ART = { green: 'ui_btn_green', gold: 'ui_btn_yellow', berry: 'ui_btn_red', plum: 'ui_btn_purple', off: 'ui_btn_gray', teal: 'ui_btn_blue', light: 'ui_plate' };
  PK.button = function (id, label, x, y, w, h, fn, tone, o) {
    o = o || {};
    const c = TONES[tone || 'green'];
    const down = PK.press && PK.press.id === id && PK.press.inside;
    const pulse = o.pulse ? 1 + Math.sin(PK.now * 5) * 0.035 : 1;
    ctx.save();
    if (pulse !== 1) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(pulse, pulse); ctx.translate(-x - w / 2, -y - h / 2); }
    const dy = down ? 3 : 0, r = Math.min(h * 0.42, 22);
    const art = BTN_ART[tone || 'green'];
    if (art && RECTS[art]) {
      if (tone === 'light') PK.nine(art, x, y + dy, w, h + 4, 0.4);
      else PK.three(art, x - 3, y + dy - 2, w + 6, h + 9);
    } else {
      PK.fillRR(x, y + 5, w, h, r, c[3]);
      PK.fillRR(x, y + dy, w, h, r, PK.grad(x, y + dy, x, y + dy + h, [c[0], c[1], c[2]]), 'rgba(255,240,190,0.9)', 2);
      PK.fillRR(x + w * 0.08, y + dy + 3, w * 0.84, h * 0.32, r * 0.7, 'rgba(255,255,255,0.28)');
    }
    let tx = x + w / 2;
    if (o.icon) {
      const isz = o.iconSize || h * 0.62;
      if (label) { PK.spr(o.icon, x + h * 0.48, y + dy + h / 2, isz); tx = x + h * 0.48 + (w - h * 0.48) / 2 + isz * 0.1; }
      else PK.spr(o.icon, x + w / 2, y + dy + h / 2, isz);
    }
    if (label) PK.text(label, tx, y + dy + h * 0.5, o.size || Math.min(h * 0.42, 26), c[4], {
      maxW: w - (o.icon ? h * 0.95 : 18) - 8, stroke: tone === 'light' || tone === 'off' ? null : c[3], strokeW: 3.5, weight: 900
    });
    ctx.restore();
    if (fn && tone !== 'off') PK.zone(id, x, y, w, h + 5, fn, o);
  };
  // Round icon button (tools, settings).
  PK.roundButton = function (id, x, y, d, icon, fn, o) {
    o = o || {};
    const down = PK.press && PK.press.id === id && PK.press.inside;
    const dy = down ? 2 : 0;
    if (RECTS.ui_rb_green && !o.active) {
      PK.spr('ui_rb_green', x, y + dy + d * 0.02, d * 1.08, o.disabled ? 0.6 : 1);
      if (icon) PK.spr(icon, x, y + dy, d * (o.iconScale || 0.7) * 0.9, o.disabled ? 0.55 : 1);
      if (fn) PK.zone(id, x - d / 2, y - d / 2, d, d + 4, fn, o);
      return;
    }
    ctx.beginPath(); ctx.arc(x, y + 4, d / 2, 0, Math.PI * 2); ctx.fillStyle = o.dark || '#0b5246'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y + dy, d / 2, 0, Math.PI * 2);
    ctx.fillStyle = o.active ? PK.grad(x, y - d / 2, x, y + d / 2, ['#fff59a', '#ffc93a', '#ef9612']) :
      o.disabled ? PK.grad(x, y - d / 2, x, y + d / 2, ['#c9d6cf', '#9db3a9', '#7d958a']) :
        PK.grad(x, y - d / 2, x, y + d / 2, ['#a8ecc8', '#3fbf95', '#11806a']);
    ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#fff3c4'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y + dy - d * 0.22, d * 0.3, d * 0.13, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
    if (icon) PK.spr(icon, x, y + dy, d * (o.iconScale || 0.7), o.disabled ? 0.55 : 1);
    if (fn) PK.zone(id, x - d / 2, y - d / 2, d, d + 4, fn, o);
  };
  PK.badge = function (x, y, r, label, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill || '#ffd84a'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#7a3d12'; ctx.stroke();
    PK.text(label, x, y + 0.5, r * 1.25, '#5a2a08', { weight: 900, maxW: r * 1.7 });
  };
  // Pill counter in the top bar: icon, value, optional plus button.
  const COUNTERS = { life: 'ui_count_life', i_inf: 'ui_count_life', coin: 'ui_count_coin', star: 'ui_count_star' };
  PK.pill = function (id, x, y, w, h, icon, value, fn, plus) {
    const art = COUNTERS[icon];
    if (art && RECTS[art]) {
      const hh = h * 1.3;
      PK.three(art, x - h * 0.12, y + h / 2 - hh / 2, w + h * 0.12, hh, [1.1, 0.5]);
      if (icon === 'i_inf') PK.spr('i_inf', x + h * 0.32, y + h / 2, h * 1.0);
    } else {
      PK.fillRR(x, y + 3, w, h, h / 2, 'rgba(60,25,5,0.45)');
      PK.fillRR(x, y, w, h, h / 2, PK.grad(x, y, x, y + h, ['#fffaf0', '#ffe9bf']), '#a2601f', 2);
      PK.spr(icon, x + h * 0.32, y + h / 2, h * 1.05);
    }
    const lx = art && RECTS[art] ? h * 1.15 : h * 0.6;
    PK.text(value, x + lx + (w - lx - (plus ? h * 0.8 : 0)) / 2, y + h / 2 + 1, h * 0.5, '#5a2a08', { weight: 900, maxW: w - lx - h * (plus ? 0.9 : 0.3) });
    if (plus) PK.spr('plus', x + w - h * 0.42, y + h / 2, h * 0.78);
    if (fn) PK.zone(id, x, y, w, h, fn);
  };

  // ---------------------------------------------------------------- sound
  let audio = null;
  const buffers = {};
  let lastPlay = {};
  PK.unlockAudio = function () {
    if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { audio = new AC(); } catch (e) { audio = null; return; }
    for (const k in ASSETS.sfx) {
      const b64 = ASSETS.sfx[k].split(',')[1], bin = atob(b64), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      audio.decodeAudioData(arr.buffer, buf => { buffers[k] = buf; }, () => {});
    }
    PK.musicSync();
  };
  // Background music: one looping track at a time, faded in and out.
  // PK.music(name) only says which track should play; the switch happens
  // once the audio is unlocked and the music setting is on.
  const music = { want: null, name: null, src: null, gain: null, bufs: {}, loading: {} };
  const MUSIC_VOL = 0.32;
  function musicBuf(name, cb) {
    if (music.bufs[name]) { cb(music.bufs[name]); return; }
    if (music.loading[name] || !ASSETS.music || !ASSETS.music[name]) return;
    music.loading[name] = true;
    const bin = atob(ASSETS.music[name].split(',')[1]), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    audio.decodeAudioData(arr.buffer, buf => { music.bufs[name] = buf; music.loading[name] = false; cb(buf); }, () => {});
  }
  function musicStop() {
    if (!music.src) return;
    const { src, gain } = music, t = audio.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.6);
    try { src.stop(t + 0.65); } catch (e) {}
    music.src = null; music.gain = null; music.name = null;
  }
  PK.musicSync = function () {
    if (!audio) return;
    const want = PK.P.music ? music.want : null;
    if (want === music.name) return;
    musicStop();
    if (!want) return;
    music.name = want;
    musicBuf(want, buf => {
      if (music.name !== want || music.src || !audio) return;
      const src = audio.createBufferSource(), g = audio.createGain(), t = audio.currentTime;
      src.buffer = buf; src.loop = true;
      const len = (PK.MUSIC_LEN || {})[want];
      if (len && len < buf.duration) src.loopEnd = len;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(MUSIC_VOL, t + 1.2);
      src.connect(g); g.connect(audio.destination);
      src.start();
      music.src = src; music.gain = g;
    });
  };
  PK.music = function (name) { if (music.want !== name) { music.want = name; PK.musicSync(); } };
  // A hidden tab or a phone call should not keep the music going.
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    try { if (document.hidden) audio.suspend(); else audio.resume(); } catch (e) {}
  });

  PK.sound = function (name, rate, vol) {
    if (!audio || !PK.P.sound || !buffers[name]) return;
    const t = audio.currentTime;
    if (lastPlay[name] && t - lastPlay[name] < 0.035) return;
    lastPlay[name] = t;
    const src = audio.createBufferSource(), g = audio.createGain();
    src.buffer = buffers[name];
    src.playbackRate.value = rate || 1;
    g.gain.value = vol === undefined ? 0.9 : vol;
    src.connect(g); g.connect(audio.destination);
    src.start();
  };
  PK.buzz = function (ms) { if (PK.P.vibro && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

  // ---------------------------------------------------------------- profile
  const KEY = 'picnic.hazel.v4';
  const EC = PK.META.economy;
  PK.blank = function () {
    return {
      v: 4, level: 1, coins: EC.startCoins, stars: 0, lost: [], chapter: 0, built: [],
      tools: [0, 0, 0, 0], boosts: [0, 0, 0], seen: {}, sound: true, music: true, vibro: true, remind: true, run: null, tries: 0, best: 0, lang: 'auto'
    };
  };
  PK.storage = true;
  PK.load = function () {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.v === 4 && p.level >= 1 && Array.isArray(p.tools) && Array.isArray(p.built)) return Object.assign(PK.blank(), p);
      }
    } catch (e) { PK.storage = false; }
    return PK.blank();
  };
  PK.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(PK.P)); PK.storage = true; } catch (e) { PK.storage = false; }
  };
  // Progress transfer: the whole save (without a level in progress) as
  // text with a checksum, so it can be copied on one phone and pasted on
  // another. The Godot client reads and writes the same format.
  const CODE_TAG = 'PIKNIK4';
  PK.hash = function (str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  };
  PK.exportCode = function () {
    const p = Object.assign({}, PK.P, { run: null });
    const bytes = new TextEncoder().encode(JSON.stringify(p));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const body = btoa(bin);
    return CODE_TAG + '-' + PK.hash(body) + '-' + body;
  };
  // Returns the profile in the code, or null if the code is damaged.
  PK.readCode = function (text) {
    try {
      const s = String(text || '').replace(/\s+/g, '');
      const parts = s.split('-');
      if (parts.length !== 3 || parts[0] !== CODE_TAG || PK.hash(parts[2]) !== parts[1].toLowerCase()) return null;
      const bin = atob(parts[2]), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const p = JSON.parse(new TextDecoder().decode(bytes));
      if (!p || p.v !== 4 || !(p.level >= 1) || !Array.isArray(p.tools) || !Array.isArray(p.built)) return null;
      p.run = null;
      return p;
    } catch (e) { return null; }
  };
  PK.useProfile = function (p) {
    PK.P = Object.assign(PK.blank(), p);
    if (PK.L) PK.L.fill(PK.P);
    PK.save();
    PK.applyLang();
    PK.musicSync();
  };

  // A plain text box over the canvas, for when the clipboard is not
  // available (some browsers and embedded pages block it).
  PK.textBox = function (title, value, onDone) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(8,30,24,.7);display:flex;align-items:center;justify-content:center;z-index:9;font-family:Nunito,sans-serif';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff6e0;border:3px solid #a2601f;border-radius:18px;padding:16px;width:min(340px,88vw);color:#4a2208;font-weight:800;text-align:center';
    const h = document.createElement('div');
    h.textContent = title;
    const ta = document.createElement('textarea');
    ta.value = value || '';
    ta.style.cssText = 'width:100%;height:120px;margin:10px 0;box-sizing:border-box;border-radius:10px;border:2px solid #d9a35a;font:12px monospace;padding:8px';
    const ok = document.createElement('button');
    ok.textContent = PK.T('ok');
    ok.style.cssText = 'background:#3cb54a;color:#fff;border:0;border-radius:14px;padding:10px 30px;font:900 18px Nunito,sans-serif';
    ok.onclick = () => { const v = ta.value; wrap.remove(); if (onDone) onDone(v); };
    box.append(h, ta, ok);
    wrap.append(box);
    document.body.append(wrap);
    if (value) { ta.focus(); ta.select(); } else ta.focus();
  };
  PK.copyText = function (text, done) {
    const fallback = () => PK.textBox(PK.T('copyCode'), text, null);
    try { navigator.clipboard.writeText(text).then(() => done && done(), fallback); } catch (e) { fallback(); }
  };
  PK.pasteText = function (done) {
    const fallback = () => PK.textBox(PK.T('pasteCode'), '', done);
    try { navigator.clipboard.readText().then(t => (t ? done(t) : fallback()), fallback); } catch (e) { fallback(); }
  };

  PK.canRemind = () => !!window.PicnicRemind;

  PK.P = PK.load();
  PK.applyLang();
  window.addEventListener('languagechange', () => { if (PK.P.lang === 'auto') PK.applyLang(); });

  // Lives regenerate one by one; each lost life stores its return time.
  PK.lives = function () {
    if (PK.L && PK.L.infinite()) return EC.maxLives;
    const t = Date.now();
    const keep = PK.P.lost.filter(x => x > t);
    if (keep.length !== PK.P.lost.length) { PK.P.lost = keep; PK.save(); }
    return EC.maxLives - keep.length;
  };
  PK.loseLife = function () {
    if (PK.L && PK.L.infinite()) return;
    const t = Date.now(), step = EC.lifeMinutes * 60000;
    const last = PK.P.lost.length ? Math.max(...PK.P.lost) : t;
    PK.P.lost.push(Math.max(t, last) + step);
    PK.save();
  };
  PK.nextLifeIn = function () {
    if (!PK.P.lost.length) return 0;
    return Math.max(0, Math.min(...PK.P.lost) - Date.now());
  };
  PK.clock = function (ms) {
    const s = Math.ceil(ms / 1000);
    if (s >= 3600) return Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  PK.unlocked = function (key) { return PK.P.level >= PK.META.unlocks[key].level; };
  PK.toolKeys = ['spoon', 'wheel', 'honey', 'whisk'];

  // Chapter helpers.
  PK.chapter = function () { return PK.META.chapters[Math.min(PK.P.chapter, PK.META.chapters.length - 1)]; };
  PK.chapterDone = function () {
    const ch = PK.chapter();
    return PK.P.chapter >= PK.META.chapters.length - 1 && PK.P.built.length >= ch.tasks.length;
  };
})();
