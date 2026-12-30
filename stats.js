/* Stats engine: box-score lines, pitch-level (TrackMan) lines, models, tendencies, alignment clustering. */
(function () {
  var SE = window.SE = window.SE || {};
  var S = SE.S = {};
  var SW = { StrikeSwinging: 1, FoulBall: 1, FoulBallNotFieldable: 1, FoulBallFieldable: 1, InPlay: 1, FoulTip: 1 };
  var BALL = { BallCalled: 1, BallinDirt: 1, BallIntentional: 1, IntentionalBall: 1, Ball: 1 };
  var HIT = { Single: 1, Double: 2, Triple: 3, HomeRun: 4 };
  S.group = function (arr, fn) { var m = {}, ks = []; arr.forEach(function (x) { var k = fn(x); if (k == null) return; if (!m[k]) { m[k] = []; ks.push(k); } m[k].push(x); }); return { map: m, keys: ks }; };
  S.swing = function (p) { return !!SW[p.call]; };
  S.whiff = function (p) { return p.call === 'StrikeSwinging'; };
  S.inplay = function (p) { return p.call === 'InPlay'; };
  S.inZone = function (p, z) { z = z || SE.cfg.zone; return p.px != null && p.py != null && p.px >= z.xl && p.px <= z.xr && p.py >= z.yb && p.py <= z.yt; };
  S.hasLoc = function (p) { return p.px != null && p.py != null; };
  S.paEnd = function (p) { return (p.res && p.res !== 'Undefined') || (p.kb && p.kb !== 'Undefined') || p.call === 'HitByPitch'; };
  // outcome of a PA-ending pitch: K, BB, HBP, 1B 2B 3B HR, OUT, ERR, SAC
  S.outcome = function (p) {
    if (p.call === 'HitByPitch') return 'HBP';
    if (p.kb === 'Strikeout') return 'K'; if (p.kb === 'Walk') return 'BB';
    var r = p.res; if (!r || r === 'Undefined') return null;
    if (r === 'Single') return '1B'; if (r === 'Double') return '2B'; if (r === 'Triple') return '3B'; if (r === 'HomeRun') return 'HR';
    if (r === 'Error') return 'ERR'; if (/Sacrifice/i.test(r)) return 'SAC'; if (r === 'Strikeout') return 'K'; if (r === 'Walk') return 'BB';
    return 'OUT';
  };
  S.bip = function (p) { return p.call === 'InPlay' && (p.ev != null || p.dist != null); };
  S.bbType = function (p) { if (p.la == null) return null; return p.la < 10 ? 'GB' : p.la < 25 ? 'LD' : p.la < 50 ? 'FB' : 'PU'; };
  S.mean = function (a) { a = a.filter(function (x) { return x != null && !isNaN(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; };
  S.rate = function (n, d) { return d ? n / d : null; };

  /* Batting line from pitches. opts.xmodel: model object to add xSLG / xBA on balls in play */
  S.batLine = function (ps, opt) {
    opt = opt || {}; var z = SE.cfg.zone, o = { n: ps.length, PA: 0, AB: 0, H: 0, '2B': 0, '3B': 0, HR: 0, BB: 0, K: 0, HBP: 0, SAC: 0, TB: 0, sw: 0, wh: 0, oz: 0, ozsw: 0, iz: 0, izsw: 0, izwh: 0, bip: 0, gb: 0, hard: 0, evs: [], las: [], xtb: 0, xh: 0, xn: 0 };
    ps.forEach(function (p) {
      var sw = S.swing(p), loc = S.hasLoc(p), inz = loc && S.inZone(p, z);
      if (sw) { o.sw++; if (S.whiff(p)) o.wh++; }
      if (loc) { if (inz) { o.iz++; if (sw) { o.izsw++; if (S.whiff(p)) o.izwh++; } } else { o.oz++; if (sw) o.ozsw++; } }
      if (S.paEnd(p)) {
        var oc = S.outcome(p); if (!oc) return; o.PA++;
        if (oc === 'BB') o.BB++; else if (oc === 'HBP') o.HBP++; else if (oc === 'SAC') o.SAC++;
        else { o.AB++; if (oc === 'K') o.K++; else if (HIT[p.res]) { o.H++; o.TB += HIT[p.res]; if (oc === '2B') o['2B']++; if (oc === '3B') o['3B']++; if (oc === 'HR') o.HR++; } }
      }
      if (S.bip(p)) {
        o.bip++; if (p.ev != null) { o.evs.push(p.ev); o.evn = (o.evn || 0) + 1; if (p.ev >= SE.cfg.hardHit) o.hard++; } if (p.la != null) o.las.push(p.la); if (S.bbType(p) === 'GB') o.gb++;
        if (opt.xslg) { var v = S.predict(opt.xslg, [p.ev, p.la]); if (v != null) { o.xtb += v; o.xn++; } }
        if (opt.xba) { var w = S.predict(opt.xba, [p.ev, p.la]); if (w != null) o.xh += w; }
      }
    });
    o.BA = S.rate(o.H, o.AB); o.OBP = S.rate(o.H + o.BB + o.HBP, o.AB + o.BB + o.HBP); o.SLG = S.rate(o.TB, o.AB);
    o.OPS = o.OBP != null && o.SLG != null ? o.OBP + o.SLG : null;
    o.Kp = S.rate(o.K, o.PA); o.BBp = S.rate(o.BB, o.PA);
    o.miss = S.rate(o.wh, o.sw); o.chase = S.rate(o.ozsw, o.oz); o.zsw = S.rate(o.izsw, o.iz); o.zmiss = S.rate(o.izwh, o.izsw); o.swp = S.rate(o.sw, o.n);
    o.gbp = S.rate(o.gb, o.bip); o.hhp = S.rate(o.hard, o.evn || 0); o.ev = S.mean(o.evs); o.la = S.mean(o.las);
    o.maxEv = o.evs.length ? Math.max.apply(null, o.evs) : null;
    if (opt.xslg && o.xn) o.xSLG = o.xtb / o.xn;   // expected total bases per ball in play
    if (opt.xba && o.xn) o.xBA = o.xh / o.xn;
    return o;
  };
  /* Pitching line from pitches (the pitcher's view of the same events) */
  S.pitLine = function (ps) {
    var l = S.batLine(ps), o = { n: ps.length };
    var st = ps.filter(function (p) { return p.call === 'StrikeCalled' || S.swing(p); }).length;
    o.PA = l.PA; o.K = l.K; o.BB = l.BB; o.H = l.H; o.HR = l.HR; o.BA = l.BA; o.SLG = l.SLG; o.OPS = l.OPS; o.miss = l.miss; o.chase = l.chase; o.ev = l.ev; o.hhp = l.hhp; o.gbp = l.gbp;
    o.Kp = l.Kp; o.BBp = l.BBp; o.strike = S.rate(st, ps.length);
    o.cs = S.rate(ps.filter(function (p) { return p.call === 'StrikeCalled'; }).length, ps.length);
    o.csw = S.rate(ps.filter(function (p) { return p.call === 'StrikeCalled' || S.whiff(p); }).length, ps.length);
    o.zone = S.rate(ps.filter(function (p) { return S.hasLoc(p) && S.inZone(p); }).length, ps.filter(S.hasLoc).length);
    o.velo = S.mean(ps.map(function (p) { return p.spd; })); o.spin = S.mean(ps.map(function (p) { return p.spin; }));
    o.ivb = S.mean(ps.map(function (p) { return p.ivb; })); o.hb = S.mean(ps.map(function (p) { return p.hb; }));
    o.fps = (function () { var f = ps.filter(function (p) { return p.b === 0 && p.s === 0; }); return S.rate(f.filter(function (p) { return !BALL[p.call]; }).length, f.length); })();
    return o;
  };

  /* ---------- box-score aggregation ---------- */
  S.boxBat = function (games) {
    var m = {}; var order = [];
    games.forEach(function (g) {
      (g.bat || []).forEach(function (p) {
        var k = SE.nameKey(p.name), a = m[k]; if (!a) { a = m[k] = { name: SE.cleanName(p.name), key: k, G: 0, pos: p.pos, ab: 0, r: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, bb: 0, so: 0, sb: 0, cs: 0, hbp: 0, sf: 0, sh: 0 }; order.push(k); }
        a.G++; ['ab', 'r', 'h', 'd', 't', 'hr', 'rbi', 'bb', 'so', 'sb', 'cs', 'hbp', 'sf', 'sh'].forEach(function (c) { a[c] += p[c] || 0; });
        if (p.pos) a.pos = String(p.pos).split('/')[0];
      });
    });
    return order.map(function (k) { return S.finishBat(m[k]); });
  };
  S.finishBat = function (a) {
    a.PA = a.ab + a.bb + a.hbp + a.sf + a.sh; a.tb = a.h + a.d + 2 * a.t + 3 * a.hr;
    a.avg = S.rate(a.h, a.ab); a.obp = S.rate(a.h + a.bb + a.hbp, a.ab + a.bb + a.hbp + a.sf); a.slg = S.rate(a.tb, a.ab);
    a.ops = a.obp != null && a.slg != null ? a.obp + a.slg : null; a.kp = S.rate(a.so, a.PA); a.bbp = S.rate(a.bb, a.PA);
    return a;
  };
  S.boxPit = function (games) {
    var m = {}, order = [];
    games.forEach(function (g) {
      (g.pit || []).forEach(function (p) {
        var k = SE.nameKey(p.name), a = m[k]; if (!a) { a = m[k] = { name: SE.cleanName(p.name), key: k, G: 0, outs: 0, h: 0, r: 0, er: 0, bb: 0, so: 0, hr: 0, bf: 0, np: 0, w: 0, l: 0, sv: 0 }; order.push(k); }
        a.G++; a.outs += Math.round((p.ip || 0) * 3 + 1e-6); ['h', 'r', 'er', 'bb', 'so', 'hr', 'bf', 'np'].forEach(function (c) { a[c] += p[c] || 0; });
        if (p.dec === 'W') a.w++; if (p.dec === 'L') a.l++; if (p.dec === 'S') a.sv++;
      });
    });
    return order.map(function (k) { var a = m[k]; a.ip = a.outs / 3; a.ipTxt = SE.outsToIP(a.outs).toFixed(1); a.era = a.outs ? a.er * 7 / a.ip : null; a.whip = a.outs ? (a.bb + a.h) / a.ip : null; a.k7 = a.outs ? a.so * 7 / a.ip : null; a.bb7 = a.outs ? a.bb * 7 / a.ip : null; return a; });
  };

  /* ---------- kernel models (grid-stored) ---------- */
  // target kinds: for a pitch p returns y (number) or null if the pitch does not count toward this model.
  S.TARGETS = {
    tb: { label: 'Total bases per ball in play (xSLG)', rows: 'bip', y: function (p) { if (!S.bip(p)) return null; return HIT[p.res] || 0; } },
    hit: { label: 'Hit probability on balls in play (xBA)', rows: 'bip', y: function (p) { if (!S.bip(p)) return null; return HIT[p.res] ? 1 : 0; } },
    whiff: { label: 'Whiff probability when swinging (xWhiff)', rows: 'swing', y: function (p) { return S.swing(p) ? (S.whiff(p) ? 1 : 0) : null; } },
    swing: { label: 'Swing probability by location (xSwing)', rows: 'loc', y: function (p) { return S.hasLoc(p) && p.call !== 'HitByPitch' ? (S.swing(p) ? 1 : 0) : null; } }
  };
  S.INPUTS = {
    ev_la: { label: 'Exit velocity × launch angle', f: [function (p) { return p.ev; }, function (p) { return p.la; }], lo: [20, -50], hi: [100, 80], names: ['Exit velocity (mph)', 'Launch angle (°)'], bw: [5, 7] },
    ev_la_dir: { label: 'Exit velocity × launch angle (spray angle blended in as a third dimension)', f: [function (p) { return p.ev; }, function (p) { return p.la; }, function (p) { return p.dir; }], lo: [20, -50, -50], hi: [100, 80, 50], names: ['Exit velocity (mph)', 'Launch angle (°)', 'Spray angle (°)'], bw: [5, 7, 14] },
    loc: { label: 'Pitch location (side × height)', f: [function (p) { return p.px; }, function (p) { return p.py; }], lo: [-2.2, 0.2], hi: [2.2, 4.8], names: ['Plate side (ft)', 'Plate height (ft)'], bw: [0.25, 0.25] }
  };
  // Trains a Nadaraya-Watson kernel regression and stores it on a grid (2 inputs, or 3 inputs as 2-D grid per slice of the 3rd).
  S.trainModel = function (def, pitches) {
    var inp = S.INPUTS[def.input], tgt = S.TARGETS[def.target]; if (!inp || !tgt) throw new Error('Unknown model type.');
    var pts = [], k = inp.f.length;
    pitches.forEach(function (p) { var y = tgt.y(p); if (y == null) return; var xs = inp.f.map(function (f) { return f(p); }); if (xs.some(function (v) { return v == null || isNaN(v); })) return; pts.push({ x: xs, y: y }); });
    if (pts.length < 30) throw new Error('Only ' + pts.length + ' usable rows: need at least 30 to fit a model.');
    var bw = (def.bw && def.bw.length === k) ? def.bw : inp.bw, N = k === 2 ? 36 : 22, NZ = k === 3 ? 7 : 1;
    var prior = pts.reduce(function (s, p) { return s + p.y; }, 0) / pts.length, pm = def.prior != null ? def.prior : 12; // prior weight in "points"
    var grid = [];
    for (var z = 0; z < NZ; z++) for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) {
      var g = [inp.lo[0] + (inp.hi[0] - inp.lo[0]) * i / (N - 1), inp.lo[1] + (inp.hi[1] - inp.lo[1]) * j / (N - 1)];
      if (k === 3) g.push(inp.lo[2] + (inp.hi[2] - inp.lo[2]) * z / (NZ - 1));
      var sw = 0, sy = 0;
      for (var q = 0; q < pts.length; q++) {
        var d = 0; for (var a = 0; a < k; a++) { var t = (pts[q].x[a] - g[a]) / bw[a]; d += t * t; if (d > 18) break; }
        if (d > 18) continue; var w = Math.exp(-d / 2); sw += w; sy += w * pts[q].y;
      }
      grid.push(Math.round(((sy + pm * prior) / (sw + pm)) * 10000) / 10000);
      grid.push(Math.round(sw * 100) / 100); // support (effective n) at the node, stored alongside
    }
    // calibration on training data by decile of prediction
    var model = { input: def.input, target: def.target, N: N, NZ: NZ, lo: inp.lo, hi: inp.hi, bw: bw, grid: grid, n: pts.length, prior: prior, trained: new Date().toISOString().slice(0, 10) };
    var pr = pts.map(function (p) { return { p: S.predict(model, p.x), y: p.y }; }).sort(function (a, b) { return a.p - b.p; }), cal = [];
    for (var d2 = 0; d2 < 10; d2++) { var sl = pr.slice(Math.floor(d2 * pr.length / 10), Math.floor((d2 + 1) * pr.length / 10)); if (sl.length) cal.push({ pred: S.mean(sl.map(function (x) { return x.p; })), act: S.mean(sl.map(function (x) { return x.y; })), n: sl.length }); }
    var ss = 0, st = 0; pr.forEach(function (x) { ss += Math.pow(x.y - x.p, 2); st += Math.pow(x.y - prior, 2); });
    model.cal = cal; model.r2 = st ? 1 - ss / st : null;
    return model;
  };
  S.predict = function (m, xs) {
    if (!m || xs.some(function (v) { return v == null || isNaN(v); })) return null;
    var N = m.N, k = m.lo.length, ix = [], fr = [];
    for (var a = 0; a < k; a++) {
      var n = a === 2 ? m.NZ : N, t = (xs[a] - m.lo[a]) / (m.hi[a] - m.lo[a]) * (n - 1); t = Math.max(0, Math.min(n - 1 - 1e-9, t)); ix.push(Math.floor(t)); fr.push(t - Math.floor(t));
    }
    var at = function (i, j, z) { return m.grid[2 * ((z * N + i) * N + j)]; };
    var bil = function (z) { var i = ix[0], j = ix[1], u = fr[0], v = fr[1]; return at(i, j, z) * (1 - u) * (1 - v) + at(i + 1, j, z) * u * (1 - v) + at(i, j + 1, z) * (1 - u) * v + at(i + 1, j + 1, z) * u * v; };
    if (k === 2) return bil(0);
    var z0 = ix[2], w = fr[2]; return bil(z0) * (1 - w) + bil(Math.min(m.NZ - 1, z0 + 1)) * w;
  };
  // surface for plotting: values on the N×N grid (third dim, if any, averaged)
  S.surface = function (m) { var out = [], N = m.N; for (var i = 0; i < N; i++) { out.push([]); for (var j = 0; j < N; j++) { var s = 0; for (var z = 0; z < m.NZ; z++) s += m.grid[2 * ((z * N + i) * N + j)]; out[i].push(s / m.NZ); } } return out; };

  /* ---------- tendencies ---------- */
  S.COUNTS = ['0-0', '0-1', '0-2', '1-0', '1-1', '1-2', '2-0', '2-1', '2-2', '3-0', '3-1', '3-2'];
  S.countOf = function (p) { return (p.b == null || p.s == null) ? null : p.b + '-' + p.s; };
  S.typesOf = function (ps) { var g = S.group(ps, function (p) { return p.type; }); return g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }); };
  // usage (% of pitches) by count; rows = counts, cols = types
  S.byCount = function (ps, types) {
    var g = S.group(ps, S.countOf); return S.COUNTS.map(function (c) {
      var a = g.map[c] || [], row = { count: c, n: a.length, use: {} };
      types.forEach(function (t) { row.use[t] = a.length ? a.filter(function (p) { return p.type === t; }).length / a.length : null; }); return row;
    });
  };
  // what is thrown after the previous pitch of the same PA: rows keyed by previous pitch's type / result
  S.afterPrev = function (ps, types) {
    var key = function (p) { return p.gid + '|' + p.inn + '|' + p.tb + '|' + p.pa + '|' + p.bk; };
    var seq = S.group(ps.slice().sort(function (a, b) { return (a.pn || 0) - (b.pn || 0); }), key), byType = {}, byRes = {};
    var add = function (m, k, t) { (m[k] = m[k] || { n: 0, c: {} }); m[k].n++; m[k].c[t] = (m[k].c[t] || 0) + 1; };
    var resKey = function (p) { return p.call === 'StrikeSwinging' ? 'After a swing and miss' : p.call === 'StrikeCalled' ? 'After a called strike' : /Foul/.test(p.call) ? 'After a foul' : BALL[p.call] ? 'After a ball' : null; };
    seq.keys.forEach(function (k) { var a = seq.map[k]; for (var i = 1; i < a.length; i++) { add(byType, a[i - 1].type, a[i].type); var rk = resKey(a[i - 1]); if (rk) add(byRes, rk, a[i].type); } });
    var fmt = function (m, ks) { return ks.filter(function (k) { return m[k]; }).map(function (k) { var o = { label: k, n: m[k].n, use: {} }; types.forEach(function (t) { o.use[t] = m[k].n ? (m[k].c[t] || 0) / m[k].n : null; }); return o; }); };
    return { type: fmt(byType, types).map(function (r) { r.label = 'After ' + r.label; return r; }), res: fmt(byRes, ['After a ball', 'After a called strike', 'After a swing and miss', 'After a foul']) };
  };
  S.firstPitch = function (ps, types) { var a = ps.filter(function (p) { return p.b === 0 && p.s === 0; }); return { n: a.length, use: types.reduce(function (o, t) { o[t] = a.length ? a.filter(function (p) { return p.type === t; }).length / a.length : null; return o; }, {}) }; };
  S.twoStrike = function (ps, types) { var a = ps.filter(function (p) { return p.s === 2; }); return { n: a.length, use: types.reduce(function (o, t) { o[t] = a.length ? a.filter(function (p) { return p.type === t; }).length / a.length : null; return o; }, {}) }; };

  /* ---------- batted ball geometry & alignment ---------- */
  S.landing = function (p) { // feet; x toward RF (positive), y toward center field; Direction 0 = up the middle
    if (p.dist == null || p.dir == null) return null; var a = p.dir * Math.PI / 180; return { x: p.dist * Math.sin(a), y: p.dist * Math.cos(a), d: p.dist, a: p.dir };
  };
  S.kmeans = function (pts, k, iters) {
    if (pts.length < k) return [];
    var c = []; for (var i = 0; i < k; i++) c.push({ x: pts[Math.floor((i + 0.5) * pts.length / k)].x, y: pts[Math.floor((i + 0.5) * pts.length / k)].y });
    pts = pts.slice().sort(function (a, b) { return a.x - b.x; }); for (i = 0; i < k; i++) c[i] = { x: pts[Math.floor((i + 0.5) * pts.length / k)].x, y: pts[Math.floor((i + 0.5) * pts.length / k)].y, n: 0 };
    for (var it = 0; it < (iters || 25); it++) {
      c.forEach(function (q) { q.sx = 0; q.sy = 0; q.n = 0; });
      pts.forEach(function (p) { var b = 0, bd = 1e12; c.forEach(function (q, qi) { var d = Math.pow(p.x - q.x, 2) + Math.pow(p.y - q.y, 2); if (d < bd) { bd = d; b = qi; } }); c[b].sx += p.x; c[b].sy += p.y; c[b].n++; });
      c.forEach(function (q) { if (q.n) { q.x = q.sx / q.n; q.y = q.sy / q.n; } });
    }
    return c.sort(function (a, b) { return a.x - b.x; });
  };
  // Suggested fielder spots for balls hit by a batter/team: 4 infielders (ground balls) and 3 outfielders (air balls).
  S.alignment = function (ps) {
    var bip = ps.filter(function (p) { return S.bip(p) && S.landing(p); }).map(function (p) { var l = S.landing(p); l.t = S.bbType(p); l.res = p.res; return l; });
    var gb = bip.filter(function (l) { return l.t === 'GB' && l.d < SE.cfg.infieldDepth + 40; }), air = bip.filter(function (l) { return l.t !== 'GB' && l.d >= SE.cfg.infieldDepth - 10; });
    var inf = S.kmeans(gb, 4), of = S.kmeans(air, 3);
    var clampIF = function (c) { var d = Math.sqrt(c.x * c.x + c.y * c.y) || 1, f = Math.min(1, 75 / d); return { x: c.x * f, y: c.y * f, n: c.n }; };   // infielders stand at most ~75 ft out
    var clampOF = function (c) { var d = Math.sqrt(c.x * c.x + c.y * c.y) || 1, tgt = Math.max(130, Math.min(190, d)); return { x: c.x * tgt / d, y: c.y * tgt / d, n: c.n }; };
    return { bip: bip, inf: inf.map(clampIF), of: of.map(clampOF), nGb: gb.length, nAir: air.length, enough: bip.length >= 15 };
  };
  // spray sectors: 7 angle bins (-45..45) × infield/outfield; returns pct matrix
  S.sprayBins = function (ps) {
    var bip = ps.filter(function (p) { return S.bip(p) && S.landing(p); }), d = SE.cfg.infieldDepth, out = { n: bip.length, inf: [0, 0, 0, 0, 0, 0, 0], out: [0, 0, 0, 0, 0, 0, 0] };
    bip.forEach(function (p) { var l = S.landing(p), b = Math.max(0, Math.min(6, Math.floor((l.a + 45) / (90 / 7)))); (l.d < d ? out.inf : out.out)[b]++; });
    return out;
  };

  /* ---------- grids / heat ---------- */
  // 5x5 zone grid: inner 3x3 = zone thirds; outer ring = out of zone (left, right, high, low, corners)
  S.zoneCell = function (p, z) {
    z = z || SE.cfg.zone; if (!S.hasLoc(p)) return null;
    var col = p.px < z.xl ? 0 : p.px > z.xr ? 4 : 1 + Math.min(2, Math.floor((p.px - z.xl) / ((z.xr - z.xl) / 3)));
    var row = p.py > z.yt ? 0 : p.py < z.yb ? 4 : 1 + Math.min(2, Math.floor((z.yt - p.py) / ((z.yt - z.yb) / 3)));
    return row * 5 + col;
  };
  S.cellStats = function (ps, fn, minN) { // fn(subset) -> {v, n}; returns array of 25
    var cells = []; for (var i = 0; i < 25; i++) cells.push([]);
    ps.forEach(function (p) { var c = S.zoneCell(p); if (c != null) cells[c].push(p); });
    return cells.map(function (a) { var r = fn(a); return { v: a.length >= (minN == null ? 1 : minN) ? r.v : null, n: r.n }; });
  };
  // smoothed rate surface over plate-location space: rows y desc, cols x asc. num(p)/den(p) return 1/0/null.
  S.heatGrid = function (ps, num, den, opt) {
    opt = opt || {}; var X0 = -2.2, X1 = 2.2, Y0 = 0.2, Y1 = 4.8, W = 22, H = 22, bw = opt.bw || 0.32, prior = opt.prior, pm = opt.pm == null ? 4 : opt.pm;
    var pts = ps.filter(S.hasLoc).map(function (p) { return { x: p.px, y: p.py, n: num(p), d: den(p) }; }).filter(function (q) { return q.d; });
    if (prior == null) { var sn = 0, sd = 0; pts.forEach(function (q) { sn += q.n || 0; sd += q.d; }); prior = sd ? sn / sd : 0; }
    var cells = [], dmax = 0;
    for (var r = 0; r < H; r++) { var row = []; for (var c = 0; c < W; c++) {
      var gx = X0 + (X1 - X0) * (c + 0.5) / W, gy = Y1 - (Y1 - Y0) * (r + 0.5) / H, sn2 = 0, sd2 = 0, sw = 0;
      for (var i = 0; i < pts.length; i++) { var dx = pts[i].x - gx, dy = pts[i].y - gy, d2 = (dx * dx + dy * dy) / (bw * bw); if (d2 > 12) continue; var w = Math.exp(-d2 / 2); sn2 += w * (pts[i].n || 0); sd2 += w * pts[i].d; sw += w; }
      var v = (sn2 + pm * prior) / (sd2 + pm); dmax = Math.max(dmax, sd2); row.push({ v: v, w: sd2 });
    } cells.push(row); }
    return { cells: cells, W: W, H: H, X0: X0, X1: X1, Y0: Y0, Y1: Y1, dmax: dmax, prior: prior, n: pts.length };
  };

  /* Keep only the pitches from the last n games (distinct game ids, by date) in the list. */
  S.lastGames = function (ps, n) {
    n = +n || 0; if (!n) return ps;
    var seen = {}, gs = []; ps.forEach(function (p) { var k = p.gid || p.date; if (!seen[k]) { seen[k] = p.date || ''; gs.push(k); } });
    gs.sort(function (a, b) { return seen[a] < seen[b] ? -1 : seen[a] > seen[b] ? 1 : (a < b ? -1 : 1); });
    var keep = {}; gs.slice(-n).forEach(function (k) { keep[k] = 1; });
    return ps.filter(function (p) { return keep[p.gid || p.date]; });
  };
  S.span = function (ps) { var d = ps.map(function (p) { return p.date; }).filter(Boolean).sort(); return d.length ? [d[0], d[d.length - 1]] : null; };

  /* ---------- optimal pitch mix ----------
     Each pitch gets a run value from the pitcher's side (runs saved). Standard-style linear weights, editable here.
     For each slot (count situation, batter side) every pitch type's value is shrunk toward the pitcher's slot average
     (so small samples do not run away), then a softmax turns values into a suggested usage with a floor so no pitch disappears. */
  S.RV = { K: .30, BB: -.32, HBP: -.38, '1B': -.46, '2B': -.77, '3B': -1.05, HR: -1.40, OUT: .27, ERR: -.45, SAC: .10, ball: -.06, called: .07, whiff: .08, foul: .04, foul2: 0 };
  S.pitchRV = function (p) {
    var R = S.RV;
    if (S.paEnd(p)) { var o = S.outcome(p); if (o && R[o] != null) return R[o]; }
    if (p.call === 'StrikeSwinging') return R.whiff; if (p.call === 'StrikeCalled') return R.called;
    if (/Foul/.test(p.call || '')) return p.s >= 2 ? R.foul2 : R.foul; if (BALL[p.call]) return R.ball; return 0;
  };
  S.slot = function (p) { return p.s >= 2 ? 'Two strikes' : p.b > p.s ? 'Behind' : p.b < p.s ? 'Ahead' : 'Even'; };
  S.SLOTS = ['All counts', 'Ahead', 'Even', 'Behind', 'Two strikes'];
  S.pitchMix = function (ps, o) {
    o = o || {}; var k = o.k == null ? 20 : o.k, tau = o.tau || .03, floor = o.floor == null ? .05 : o.floor, minN = o.minN || 8, out = [];
    var rows = ps.filter(function (p) { return p.type && p.type !== 'Other' && p.b != null && p.s != null; });
    S.SLOTS.forEach(function (sl) {
      var a = sl === 'All counts' ? rows : rows.filter(function (p) { return S.slot(p) === sl; });
      if (a.length < minN * 2) return;
      var vals = a.map(S.pitchRV), mu = vals.reduce(function (s, x) { return s + x; }, 0) / vals.length, g = S.group(a, function (p) { return p.type; }), types = [];
      g.keys.forEach(function (t) {
        var arr = g.map[t]; if (arr.length < minN) return; var m = arr.reduce(function (s, p) { return s + S.pitchRV(p); }, 0) / arr.length;
        types.push({ type: t, n: arr.length, act: arr.length / a.length, raw: m, val: (arr.length * m + k * mu) / (arr.length + k) });
      });
      if (types.length < 2) return;
      var tot = types.reduce(function (s, x) { return s + x.act; }, 0); types.forEach(function (x) { x.act /= tot; });
      var mx = Math.max.apply(null, types.map(function (x) { return x.val; })), z = 0;
      types.forEach(function (x) { x.w = Math.exp((x.val - mx) / tau); z += x.w; });
      types.forEach(function (x) { x.opt = floor + (1 - floor * types.length) * (x.w / z); });
      var gain = types.reduce(function (s, x) { return s + (x.opt - x.act) * x.val; }, 0) * 100;   // runs per 100 pitches
      types.sort(function (a, b) { return b.act - a.act; });
      out.push({ slot: sl, n: a.length, types: types, gain: gain });
    });
    return out;
  };
})();
