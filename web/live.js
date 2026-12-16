// ============================================================
// MODULE: Progress, events and the store (HTML client)
// FILE: web/live.js
//
// PURPOSE:
// Everything that happens around the levels: win streak, difficulty
// rewards, piggy bank, daily gift, star chest, the race against
// bots, unlimited lives and real-money purchases. No drawing here;
// screens.js shows it. src/live.gd is the Godot port.
//
// All numbers come from data/meta.json ("live", "store", "economy").
// ============================================================
(function () {
  'use strict';
  const PK = window.PK, META = PK.META, LIVE = META.live, EC = META.economy, E = PK.E;
  const L = PK.L = {};
  const P = () => PK.P;
  const HOUR = 3600000;

  // Fields added after version 4.1; old saves get them on load.
  L.fill = function (p) {
    const d = { streak: 0, best: 0, piggy: 0, chestStars: 0, infUntil: 0, daily: { day: -1, last: '' }, race: null, raceNext: 0, bought: [], earned: 0 };
    for (const k in d) if (p[k] === undefined) p[k] = d[k];
    // A save from before chapters 5-10 may sit on a finished chapter that
    // used to be the last one: move on and hand out the chapter reward.
    const chs = META.chapters;
    while (p.chapter < chs.length - 1 && p.built.length >= chs[p.chapter].tasks.length) {
      p.chapter++; p.built = [];
      p.coins += EC.chapterCoins; p.tools = p.tools.map(v => v + 1);
    }
    return p;
  };

  L.tierOf = lv => (lv && lv.tier) || '';
  L.starsFor = lv => EC.starsByTier[L.tierOf(lv)] || 1;

  // ---------------------------------------------------------------- lives
  L.infinite = () => P().infUntil > Date.now();
  L.infLeft = () => Math.max(0, P().infUntil - Date.now());
  L.addInfinite = function (minutes) {
    P().infUntil = Math.max(Date.now(), P().infUntil) + minutes * 60000;
  };

  // ---------------------------------------------------------------- streak
  // Bonuses that a streak puts on the board before the first move.
  L.streakKinds = function () {
    if (!PK.unlocked('streak') || P().streak <= 0) return [];
    const r = LIVE.streak.rewards, kinds = r[Math.min(P().streak, r.length) - 1].slice();
    if (P().streak >= LIVE.streak.superAt) kinds.push(E.SUPER);
    return kinds;
  };
  L.streakLevel = () => Math.min(3, P().streak);

  // ---------------------------------------------------------------- results
  L.onWin = function (lv, coins) {
    const p = P(), tier = L.tierOf(lv), out = { stars: 0, coins, piggy: 0, race: 0 };
    if (lv.id === p.level) {
      out.stars = L.starsFor(lv);
      p.level++;
      p.stars += out.stars;
      p.earned += out.stars;
      if (PK.unlocked('chest')) p.chestStars += out.stars;
    }
    p.coins += coins;
    if (PK.unlocked('streak')) { p.streak++; p.best = Math.max(p.best, p.streak); }
    if (PK.unlocked('piggy')) {
      const add = LIVE.piggy.perWin + (LIVE.piggy.tierBonus[tier] || 0);
      out.piggy = Math.max(0, Math.min(LIVE.piggy.max, p.piggy + add) - p.piggy);
      p.piggy += out.piggy;
    }
    const r = p.race;
    if (r && !L.raceOver()) { r.me++; out.race = r.me; if (r.me >= LIVE.race.target && !r.meAt) r.meAt = Date.now(); }
    PK.save();
    return out;
  };
  L.onLose = function () {
    P().streak = 0;
    PK.save();
  };

  // ---------------------------------------------------------------- daily gift
  function day(t) { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  L.dailyReady = () => PK.unlocked('daily') && P().daily.last !== day(Date.now());
  // Index of the gift that a claim today would give (0..6).
  L.dailyNext = function () {
    const d = P().daily, yesterday = day(Date.now() - 86400000);
    if (d.last === day(Date.now())) return d.day;
    return d.last === yesterday ? (d.day + 1) % LIVE.daily.rewards.length : 0;
  };
  L.dailyClaim = function () {
    if (!L.dailyReady()) return null;
    const k = L.dailyNext(), g = LIVE.daily.rewards[k];
    P().daily = { day: k, last: day(Date.now()) };
    L.grant(g);
    PK.save();
    return g;
  };

  // ---------------------------------------------------------------- star chest
  L.chestReady = () => PK.unlocked('chest') && P().chestStars >= LIVE.chest.every;
  L.chestOpen = function () {
    if (!L.chestReady()) return null;
    const c = LIVE.chest, p = P();
    p.chestStars -= c.every;
    const tool = Math.floor(Math.random() * 3);
    const g = { coins: c.coins, tool, n: c.tools, infMin: c.infMin };
    L.grant(g);
    PK.save();
    return g;
  };

  // Rewards: {coins, tool, boost, n, infMin, tools:[...], boosts:[...]}
  L.grant = function (g) {
    const p = P();
    if (g.coins) p.coins += g.coins;
    if (g.tool !== undefined) p.tools[g.tool] += g.n || 1;
    if (g.boost !== undefined) p.boosts[g.boost] += g.n || 1;
    if (g.tools) g.tools.forEach((n, k) => { p.tools[k] += n; });
    if (g.boosts) g.boosts.forEach((n, k) => { p.boosts[k] += n; });
    if (g.infMin) L.addInfinite(g.infMin);
  };

  // ---------------------------------------------------------------- race
  // Four bots with steady paces; their progress depends only on time.
  L.raceOpen = () => PK.unlocked('race');
  L.raceCanStart = () => L.raceOpen() && !P().race && Date.now() >= P().raceNext;
  L.raceStart = function () {
    const R = LIVE.race, now = Date.now(), bots = [];
    for (let k = 0; k < R.bots; k++) {
      const rate = R.rate[0] + (R.rate[1] - R.rate[0]) * Math.random();
      bots.push({ face: R.names[k % R.names.length], rate, lag: Math.random() * 0.8 });
    }
    P().race = { start: now, end: now + R.hours * HOUR, me: 0, meAt: 0, bots, claimed: false };
    PK.save();
  };
  function botScore(b, t) {
    const r = P().race, h = Math.max(0, (Math.min(t, r.end) - r.start) / HOUR - b.lag);
    return Math.min(LIVE.race.target, Math.floor(h * b.rate));
  }
  function botDone(b) { const r = P().race; return r.start + (b.lag + LIVE.race.target / b.rate) * HOUR; }
  L.raceOver = function () {
    const r = P().race;
    if (!r) return false;
    const now = Date.now();
    if (now >= r.end || r.me >= LIVE.race.target) return true;
    return r.bots.some(b => botDone(b) <= now);
  };
  // Rows sorted by place: {me, face, score}.
  L.raceTable = function () {
    const r = P().race, now = Date.now(), T = LIVE.race.target;
    const rows = r.bots.map(b => ({ me: false, face: b.face, score: botScore(b, now), at: botDone(b) }));
    rows.push({ me: true, face: 'avatar', score: Math.min(T, r.me), at: r.meAt || Infinity });
    rows.sort((a, b) => b.score - a.score || (a.score === T ? a.at - b.at : (a.me ? -1 : b.me ? 1 : 0)));
    return rows;
  };
  L.racePlace = () => L.raceTable().findIndex(r => r.me) + 1;
  L.raceLeft = () => Math.max(0, P().race.end - Date.now());
  L.raceClaim = function () {
    const place = L.racePlace(), prize = LIVE.race.prizes[place - 1] || null;
    if (prize) L.grant({ coins: prize.coins, boost: prize.boost ? 0 : undefined, n: prize.boost });
    P().race = null;
    P().raceNext = Date.now() + LIVE.race.cooldownHours * HOUR;
    PK.save();
    return { place, prize };
  };
  // A race starts on its own once the feature opens and the pause is over.
  L.tick = function () {
    if (L.raceCanStart()) L.raceStart();
  };

  // ---------------------------------------------------------------- reminders
  // Phone reminders to schedule when the game goes to the background:
  // when every life is back, and when the next daily gift is waiting
  // (today at 18:00 if it is still unclaimed, else tomorrow at 10:00).
  // The Godot client hands this list to a notification plugin.
  L.reminders = function (now) {
    const out = [], p = P();
    if (!p.remind) return out;
    const back = p.lost.length && !L.infinite() ? Math.max(...p.lost) : 0;
    if (back > now) out.push({ id: 1, at: back, key: 'notifLives' });
    if (PK.unlocked('daily')) {
      const d = new Date(now), evening = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18).getTime();
      const morning = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10).getTime();
      out.push({ id: 2, at: L.dailyReady() && evening > now ? evening : morning, key: 'notifGift' });
    }
    return out;
  };

  // ---------------------------------------------------------------- piggy bank
  L.piggyOpen = () => PK.unlocked('piggy');
  L.piggyReady = () => P().piggy >= LIVE.piggy.min;

  // ---------------------------------------------------------------- store
  // Real-money products. A native shell (Android WebView or Godot) may
  // provide window.PicnicStore with buy(id, cb) and price(id); without
  // one the page runs a clearly marked test purchase that charges nothing.
  const S = PK.store = {};
  S.products = META.store.products;
  S.product = id => S.products.find(p => p.id === id);
  S.currency = () => (PK.lang === 'uk' || /-UA$/i.test(navigator.language || '')) ? 'UAH' : 'USD';
  S.price = function (id) {
    if (window.PicnicStore && window.PicnicStore.price) { const t = window.PicnicStore.price(id); if (t) return t; }
    const p = S.product(id), cur = S.currency(), v = p.price[cur];
    try { return new Intl.NumberFormat(PK.lang, { style: 'currency', currency: cur }).format(v); } catch (e) { return v + ' ' + cur; }
  };
  S.test = () => !window.PicnicStore;
  S.available = p => !(p.once && P().bought.indexOf(p.id) >= 0);
  // Gives the player what a product holds. Returns a short summary.
  S.deliver = function (id) {
    const p = S.product(id), pr = P();
    let got = 0;
    if (p.kind === 'piggy') { got = pr.piggy; pr.coins += pr.piggy; pr.piggy = 0; }
    else if (p.kind === 'coins') { got = p.coins; pr.coins += p.coins; }
    else if (p.kind === 'bundle') { got = p.coins; L.grant({ coins: p.coins, tools: p.tools, boosts: p.boosts, infMin: p.infMin }); }
    if (p.once) pr.bought.push(p.id);
    PK.save();
    return got;
  };
  // cb(ok, coins)
  S.buy = function (id, cb) {
    if (window.PicnicStore) {
      window.PicnicStore.buy(id, ok => cb(ok, ok ? S.deliver(id) : 0));
      return;
    }
    PK.S.open('payTest', { id, cb });
  };

  L.fill(PK.P);
  PK.save();
})();
