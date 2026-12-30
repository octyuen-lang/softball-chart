/* SVG visuals in the TruMedia style: heat maps, 5x5 zone grids, spray charts with sector %, alignment, movement. All print-safe. */
(function () {
  var SE = window.SE = window.SE || {}, V = SE.V = {}, S = SE.S, esc = SE.esc, uid = 0;
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rgb = function (c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; };
  var JET = [[0, [30, 60, 255]], [0.25, [0, 200, 255]], [0.5, [60, 220, 80]], [0.75, [255, 230, 0]], [1, [240, 30, 20]]];
  V.spec = 'rainbow';
  V.jet = function (t) { t = Math.max(0, Math.min(1, t)); if (V.spec === 'bwr') { var u = Math.abs(t - .5) * 2, c = t >= .5 ? [214, 56, 56] : [46, 110, 200]; return rgb([lerp(255, c[0], u), lerp(255, c[1], u), lerp(255, c[2], u)]); } for (var i = 1; i < JET.length; i++) if (t <= JET[i][0]) { var a = JET[i - 1], b = JET[i], u = (t - a[0]) / (b[0] - a[0]); return rgb([lerp(a[1][0], b[1][0], u), lerp(a[1][1], b[1][1], u), lerp(a[1][2], b[1][2], u)]); } return rgb(JET[4][1]); };
  // diverging blue-white-red for table cells. t in 0..1 (0.5 = average)
  V.div = function (t) { if (t == null || isNaN(t)) return ''; t = Math.max(0, Math.min(1, t)); var s = Math.abs(t - 0.5) * 2; return t >= 0.5 ? 'rgba(214,56,56,' + (0.12 + 0.6 * s).toFixed(2) + ')' : 'rgba(46,110,200,' + (0.12 + 0.6 * s).toFixed(2) + ')'; };
  V.tint = function (v, avg, spread, invert) { if (v == null || avg == null) return ''; var t = 0.5 + (v - avg) / (2 * spread); return V.div(invert ? 1 - t : t); };

  /* Heat map of a rate over plate location. grid from S.heatGrid. opt: title, lo, hi, fmt, pct */
  V.heat = function (g, opt) {
    opt = opt || {}; var id = 'h' + (++uid), W = 230, H = 244, px = 46, lo = opt.lo == null ? 0 : opt.lo, hi = opt.hi == null ? 0.5 : opt.hi, z = SE.cfg.zone;
    var X = function (x) { return (x - g.X0) * px + 5; }, Y = function (y) { return (g.Y1 - y) * px + 24; };
    var cw = (g.X1 - g.X0) * px / g.W, ch = (g.Y1 - g.Y0) * px / g.H, s = '';
    var dm = Math.max(g.dmax, 1e-6);
    g.cells.forEach(function (row, r) { row.forEach(function (c, ci) {
      var a = Math.min(1, c.w / (dm * (opt.fade || 0.16))); if (a < 0.04) return; var cv = opt.density ? Math.min(1, c.w / dm) : (c.v - lo) / (hi - lo); if (opt.density) a = Math.min(1, 0.25 + c.w / dm);
      s += '<rect x="' + (5 + ci * cw).toFixed(1) + '" y="' + (24 + r * ch).toFixed(1) + '" width="' + (cw + 0.6).toFixed(1) + '" height="' + (ch + 0.6).toFixed(1) + '" fill="' + V.jet(cv) + '" fill-opacity="' + a.toFixed(2) + '"/>';
    }); });
    var sh = 0.25, fm = opt.fmt || function (v) { return (v * 100).toFixed(0) + '%'; };
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(opt.title || 'heat map') + '">' +
      '<defs><filter id="' + id + '" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3.2"/></filter><linearGradient id="' + id + 'g">' + [0, .25, .5, .75, 1].map(function (t) { return '<stop offset="' + t * 100 + '%" stop-color="' + V.jet(t) + '"/>'; }).join('') + '</linearGradient></defs>' +
      '<text x="' + W / 2 + '" y="10" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1B2533">' + esc(opt.title || '') + '</text>' +
      '<rect x="40" y="13" width="150" height="5" fill="url(#' + id + 'g)"/>' + (opt.density ? '<text x="40" y="23" font-size="6" fill="#5B6778">fewer pitches</text><text x="190" y="23" font-size="6" text-anchor="end" fill="#5B6778">more</text>' : '<text x="40" y="23" font-size="6" fill="#5B6778">' + fm(lo) + '</text><text x="115" y="23" font-size="6" text-anchor="middle" fill="#5B6778">' + fm((lo + hi) / 2) + '</text><text x="190" y="23" font-size="6" text-anchor="end" fill="#5B6778">' + fm(hi) + '+</text>') +
      '<g filter="url(#' + id + ')" transform="translate(0,6)">' + s + '</g>' +
      '<rect x="' + X(z.xl - sh) + '" y="' + (Y(z.yt + sh) + 6) + '" width="' + (z.xr - z.xl + 2 * sh) * px + '" height="' + (z.yt - z.yb + 2 * sh) * px + '" fill="none" stroke="#5B6778" stroke-width=".8" stroke-dasharray="3 2"/>' +
      '<rect x="' + X(z.xl) + '" y="' + (Y(z.yt) + 6) + '" width="' + (z.xr - z.xl) * px + '" height="' + (z.yt - z.yb) * px + '" fill="none" stroke="#111" stroke-width="1.5"/>' +
      (opt.n != null ? '<text x="' + (W - 4) + '" y="' + (H - 3) + '" text-anchor="end" font-size="6.5" fill="#8793A4">n=' + opt.n + '</text>' : '') +
      '</svg>';
  };
  V.heatEmpty = function (title) { return '<div class="vempty"><b>' + esc(title) + '</b><span>Not enough pitches</span></div>'; };

  /* 5x5 zone grid. cells from S.cellStats. opt: title, fmt, lo, hi, tintFn(v) */
  V.zone5 = function (cells, opt) {
    opt = opt || {}; var W = 150, H = 160, cs = 26, x0 = 10, y0 = 22, s = '', fm = opt.fmt || SE.fmt.r3, lo = opt.lo, hi = opt.hi;
    cells.forEach(function (c, i) {
      var r = Math.floor(i / 5), col = i % 5, inner = r >= 1 && r <= 3 && col >= 1 && col <= 3, x = x0 + col * cs, y = y0 + r * cs, fill = '#fff', txt = '#1B2533';
      if (c.v != null && lo != null) { var t = (c.v - lo) / (hi - lo); fill = V.div(opt.invert ? 1 - t : t); }
      s += '<rect x="' + x + '" y="' + y + '" width="' + (cs - 2) + '" height="' + (cs - 2) + '" rx="2" fill="' + fill + '" stroke="' + (inner ? '#9AA5B5' : '#E3E7ED') + '" stroke-width="' + (inner ? 1 : .6) + '"/>';
      s += '<text x="' + (x + (cs - 2) / 2) + '" y="' + (y + 12) + '" text-anchor="middle" font-size="8.5" font-weight="' + (inner ? 700 : 500) + '" fill="' + txt + '">' + (c.v == null ? '' : fm(c.v)) + '</text>';
      if (c.n) s += '<text x="' + (x + (cs - 2) / 2) + '" y="' + (y + 21) + '" text-anchor="middle" font-size="5.5" fill="#8793A4">n ' + c.n + '</text>';
    });
    s += '<rect x="' + (x0 + cs - 1) + '" y="' + (y0 + cs - 1) + '" width="' + (cs * 3) + '" height="' + (cs * 3) + '" fill="none" stroke="#111" stroke-width="1.4"/>';
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg"><text x="' + W / 2 + '" y="11" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1B2533">' + esc(opt.title || '') + '</text>' + s + '</svg>';
  };

  /* Field fan geometry shared by spray and alignment. Home plate at (cx, cy); scale px per foot. */
  function fan(cx, cy, k, a0, a1, r0, r1) { // path for annular sector, angles in degrees from straight up (positive = right)
    var P = function (r, a) { var t = a * Math.PI / 180; return [cx + r * k * Math.sin(t), cy - r * k * Math.cos(t)]; };
    var p1 = P(r1, a0), p2 = P(r1, a1), p3 = P(r0, a1), p4 = P(r0, a0);
    return 'M' + p1[0].toFixed(1) + ' ' + p1[1].toFixed(1) + 'A' + (r1 * k).toFixed(1) + ' ' + (r1 * k).toFixed(1) + ' 0 0 1 ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1) + 'L' + p3[0].toFixed(1) + ' ' + p3[1].toFixed(1) + 'A' + (r0 * k).toFixed(1) + ' ' + (r0 * k).toFixed(1) + ' 0 0 0 ' + p4[0].toFixed(1) + ' ' + p4[1].toFixed(1) + 'Z';
  }
  V.spray = function (ps, opt) {
    opt = opt || {}; var W = 300, H = 215, cx = 150, cy = 200, k = 0.78, D = SE.cfg.infieldDepth, R = 215, b = S.sprayBins(ps), tot = Math.max(1, b.n), step = 90 / 7, s = '';
    var mx = Math.max.apply(null, b.inf.concat(b.out).concat([1]));
    for (var i = 0; i < 7; i++) {
      var a0 = -45 + i * step, a1 = a0 + step;
      [[0, D, b.inf[i]], [D, R, b.out[i]]].forEach(function (bd) {
        var t = bd[2] / mx; s += '<path d="' + fan(cx, cy, k, a0, a1, bd[0], bd[1]) + '" fill="rgb(' + Math.round(lerp(232, 40, t)) + ',' + Math.round(lerp(240, 100, t)) + ',' + Math.round(lerp(252, 190, t)) + ')" stroke="#fff" stroke-width="1.2"/>';
        var am = (a0 + a1) / 2 * Math.PI / 180, rm = (bd[0] + bd[1]) / 2 * k; if (bd[2]) s += '<text x="' + (cx + rm * Math.sin(am)).toFixed(1) + '" y="' + (cy - rm * Math.cos(am) + 3).toFixed(1) + '" text-anchor="middle" font-size="8.5" font-weight="600" fill="' + (t > .55 ? '#fff' : '#1B2533') + '">' + Math.round(bd[2] / tot * 100) + '%</text>';
      });
    }
    s += '<path d="' + fan(cx, cy, k, -45, 45, 0, R) + '" fill="none" stroke="#111" stroke-width="1"/><path d="' + fan(cx, cy, k, -45, 45, 0, D) + '" fill="none" stroke="#111" stroke-width=".8"/>';
    var dot = function (p) { var l = S.landing(p); if (!l) return ''; var col = p.res && HITSET[p.res] ? '#D6382F' : '#003262'; return '<circle cx="' + (cx + l.x * k).toFixed(1) + '" cy="' + (cy - l.y * k).toFixed(1) + '" r="2.3" fill="' + col + '" fill-opacity=".85" stroke="#fff" stroke-width=".5"/>'; };
    if (opt.dots !== false) b.pts = ps.filter(function (p) { return S.bip(p) && S.landing(p); }).slice(-100).forEach(function (p) { s += dot(p); });
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' + s +
      '<text x="4" y="12" font-size="7" fill="#5B6778">' + (opt.title ? esc(opt.title) + ' · ' : '') + 'n=' + b.n + ' batted balls · <tspan fill="#D6382F">● hit</tspan> <tspan fill="#003262">● out</tspan></text></svg>';
  };
  var HITSET = { Single: 1, Double: 1, Triple: 1, HomeRun: 1 };

  /* Defensive alignment: field, balls in play as faint dots, suggested fielders as numbered markers */
  V.align = function (al, opt) {
    opt = opt || {}; var W = 300, H = 230, cx = 150, cy = 215, k = 0.82, s = '', D = SE.cfg.infieldDepth;
    s += '<path d="' + fan(cx, cy, k, -45, 45, 0, 215) + '" fill="#F2F7EC" stroke="#9AB08A" stroke-width="1"/><path d="' + fan(cx, cy, k, -45, 45, 0, 100) + '" fill="#EAD9BF" fill-opacity=".55" stroke="none"/>';
    s += '<polygon points="' + cx + ',' + cy + ' ' + (cx + 60 * k * .7071) + ',' + (cy - 60 * k * .7071) + ' ' + cx + ',' + (cy - 60 * k * 1.4142) + ' ' + (cx - 60 * k * .7071) + ',' + (cy - 60 * k * .7071) + '" fill="none" stroke="#fff" stroke-width="1.4"/>';
    al.bip.forEach(function (l) { s += '<circle cx="' + (cx + l.x * k).toFixed(1) + '" cy="' + (cy - l.y * k).toFixed(1) + '" r="2" fill="' + (l.t === 'GB' ? '#8A5A1E' : '#003262') + '" fill-opacity=".35"/>'; });
    var mark = function (c, lab, col) { var x = cx + c.x * k, y = cy - c.y * k; return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7" fill="' + col + '" stroke="#fff" stroke-width="1.2"/><text x="' + x.toFixed(1) + '" y="' + (y + 2.8).toFixed(1) + '" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff">' + lab + '</text>'; };
    var ifl = ['3B', 'SS', '2B', '1B'], ofl = ['LF', 'CF', 'RF'];
    al.inf.forEach(function (c, i) { s += mark(c, ifl[i] || '', '#8A5A1E'); }); al.of.forEach(function (c, i) { s += mark(c, ofl[i] || '', '#003262'); });
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' + s + '<text x="4" y="11" font-size="7" fill="#5B6778">' + (opt.title ? esc(opt.title) + ' · ' : '') + al.bip.length + ' batted balls · <tspan fill="#8A5A1E">● ground</tspan> <tspan fill="#003262">● air</tspan> · markers = suggested depth/position</text></svg>';
  };

  /* Pitch movement: horizontal vs induced vertical by type */
  var TYPECOL = { Riseball: '#D6382F', DropBall: '#2E6EC8', Changeup: '#2F9E5B', Curveball: '#8A4FC8', Screwball: '#E08A00', Fastball: '#555B66', Slider: '#C2A200', Sinker: '#1A8F8F', Other: '#9AA5B5' };
  V.typeColor = function (t) { return TYPECOL[t] || '#9AA5B5'; };
  V.move = function (ps, opt) {
    var W = 230, H = 200, g = S.group(ps.filter(function (p) { return p.hb != null && p.ivb != null; }), function (p) { return p.type; }), s = '', sc = 4.2, cx = 115, cy = 100;
    s += '<line x1="12" y1="' + cy + '" x2="218" y2="' + cy + '" stroke="#C9D0DA" stroke-width=".6"/><line x1="' + cx + '" y1="14" x2="' + cx + '" y2="188" stroke="#C9D0DA" stroke-width=".6"/>';
    g.keys.forEach(function (t) { g.map[t].slice(-60).forEach(function (p) { var x = cx + Math.max(-26, Math.min(26, p.hb)) * sc, y = cy - Math.max(-20, Math.min(20, p.ivb)) * sc; s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.4" fill="' + V.typeColor(t) + '" fill-opacity=".6"/>'; }); });
    var lg = g.keys.map(function (t, i) { return '<circle cx="' + (10 + i * 44) + '" cy="193" r="3" fill="' + V.typeColor(t) + '"/><text x="' + (15 + i * 44) + '" y="195.5" font-size="6.5" fill="#1B2533">' + esc(t.slice(0, 6)) + '</text>'; }).join('');
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg"><text x="' + W / 2 + '" y="10" text-anchor="middle" font-size="10.5" font-weight="700" fill="#1B2533">Movement (in)</text>' + s + lg +
      '<text x="14" y="' + (cy - 3) + '" font-size="6" fill="#8793A4">arm side ←  → glove side (pitcher view)</text><text x="' + (cx + 3) + '" y="22" font-size="6" fill="#8793A4">rise</text><text x="' + (cx + 3) + '" y="186" font-size="6" fill="#8793A4">drop</text></svg>';
  };

  /* Usage bar: stacked horizontal percent bar by type */
  V.useBar = function (ps) {
    var g = S.group(ps, function (p) { return p.type; }), n = ps.length || 1, keys = g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; });
    return '<div class="usebar">' + keys.map(function (t) { var pc = g.map[t].length / n * 100; return '<span style="width:' + pc.toFixed(1) + '%;background:' + V.typeColor(t) + '" title="' + esc(t) + ' ' + pc.toFixed(0) + '%">' + (pc >= 9 ? esc(t.slice(0, 4)) + ' ' + pc.toFixed(0) : '') + '</span>'; }).join('') + '</div>';
  };
  /* Calibration / line chart for models: points [{x,y}] series */
  V.calib = function (cal, fm) {
    var W = 230, H = 200, m = 28, mx = Math.max.apply(null, cal.map(function (c) { return Math.max(c.pred, c.act); }).concat([0.01])) * 1.1, X = function (v) { return m + v / mx * (W - m - 8); }, Y = function (v) { return H - m - v / mx * (H - m - 14); }, s = '';
    s += '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(mx) + '" y2="' + Y(mx) + '" stroke="#C9D0DA" stroke-dasharray="3 2"/>';
    s += cal.map(function (c) { return '<circle cx="' + X(c.pred).toFixed(1) + '" cy="' + Y(c.act).toFixed(1) + '" r="3.4" fill="#003262"><title>predicted ' + (fm || SE.fmt.r3)(c.pred) + ', actual ' + (fm || SE.fmt.r3)(c.act) + ' (n=' + c.n + ')</title></circle>'; }).join('');
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg"><text x="' + W / 2 + '" y="10" text-anchor="middle" font-size="10" font-weight="700">Predicted vs actual (by decile)</text>' + s + '<text x="' + W / 2 + '" y="' + (H - 6) + '" text-anchor="middle" font-size="7" fill="#5B6778">predicted</text><text x="8" y="' + H / 2 + '" font-size="7" fill="#5B6778" transform="rotate(-90 8 ' + H / 2 + ')">actual</text></svg>';
  };
  /* Model surface (EV x LA etc.) as a heat grid */
  V.surface = function (m, title, lo, hi, fmt) {
    var surf = S.surface(m), N = m.N, W = 230, H = 210, cw = (W - 40) / N, ch = (H - 40) / N, s = '';
    for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) s += '<rect x="' + (32 + i * cw).toFixed(1) + '" y="' + (16 + (N - 1 - j) * ch).toFixed(1) + '" width="' + (cw + .4).toFixed(1) + '" height="' + (ch + .4).toFixed(1) + '" fill="' + V.jet((surf[i][j] - lo) / (hi - lo)) + '"/>';
    return '<svg class="viz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg"><text x="' + W / 2 + '" y="10" text-anchor="middle" font-size="10" font-weight="700">' + esc(title) + '</text>' + s +
      '<text x="' + (32 + (W - 40) / 2) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="7" fill="#5B6778">' + esc(S.INPUTS[m.input].names[0]) + ' ' + m.lo[0] + '–' + m.hi[0] + '</text><text x="9" y="' + (16 + (H - 40) / 2) + '" font-size="7" fill="#5B6778" transform="rotate(-90 9 ' + (16 + (H - 40) / 2) + ')">' + esc(S.INPUTS[m.input].names[1]) + '</text>' +
      '<text x="' + (W - 6) + '" y="' + (H - 6) + '" text-anchor="end" font-size="6.5" fill="#5B6778">blue ' + (fmt || SE.fmt.r3)(lo) + ' → red ' + (fmt || SE.fmt.r3)(hi) + '</text></svg>';
  };

  /* ---------- pitch plots (TruMedia-style): dots colored by pitch type, shape by result, batter silhouette ---------- */
  V.TYPECOLOR = { Riseball: '#D64541', DropBall: '#3B6FD8', Changeup: '#2E9E5B', Curveball: '#7A4FD0', Screwball: '#E5B81B', Fastball: '#E8772E', Other: '#8793A4' };
  V.tcol = function (t) { return V.TYPECOLOR[t] || V.TYPECOLOR.Other; };
  var shortT = function (t) { return ({ Riseball: 'Rise', DropBall: 'Drop', Changeup: 'Change', Curveball: 'Curve', Screwball: 'Screw', Fastball: 'Fast' })[t] || t; };
  V.shortType = shortT;
  var shapeOf = function (p) { var c = p.call || ''; if (c === 'InPlay') return 'plus'; if (c === 'StrikeSwinging') return 'tri'; if (/Foul/.test(c)) return 'dia'; if (c === 'StrikeCalled') return 'sq'; return 'circ'; };
  var mark = function (sh, x, y, col, r) {
    if (sh === 'sq') return '<rect x="' + (x - r).toFixed(1) + '" y="' + (y - r).toFixed(1) + '" width="' + (2 * r) + '" height="' + (2 * r) + '" fill="' + col + '" stroke="#fff" stroke-width=".6"/>';
    if (sh === 'tri') return '<path d="M' + x.toFixed(1) + ' ' + (y - r - 1).toFixed(1) + 'L' + (x + r + 1).toFixed(1) + ' ' + (y + r).toFixed(1) + 'L' + (x - r - 1).toFixed(1) + ' ' + (y + r).toFixed(1) + 'Z" fill="' + col + '" stroke="#fff" stroke-width=".6"/>';
    if (sh === 'dia') return '<path d="M' + x.toFixed(1) + ' ' + (y - r - 1).toFixed(1) + 'L' + (x + r + 1).toFixed(1) + ' ' + y.toFixed(1) + 'L' + x.toFixed(1) + ' ' + (y + r + 1).toFixed(1) + 'L' + (x - r - 1).toFixed(1) + ' ' + y.toFixed(1) + 'Z" fill="' + col + '" stroke="#fff" stroke-width=".6"/>';
    if (sh === 'plus') return '<path d="M' + (x - r - 1).toFixed(1) + ' ' + y.toFixed(1) + 'H' + (x + r + 1).toFixed(1) + 'M' + x.toFixed(1) + ' ' + (y - r - 1).toFixed(1) + 'V' + (y + r + 1).toFixed(1) + '" stroke="' + col + '" stroke-width="3" stroke-linecap="butt"/>';
    return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + col + '" stroke="#fff" stroke-width=".6"/>';
  };
  // simple batter silhouette; side 'L' stands on the left of the plate, 'R' on the right
  var batter = function (side, x0, h) {
    var s = side === 'L' ? -1 : 1, bx = side === 'L' ? 14 : 156, base = 168;
    return '<g fill="#C9CFD8" opacity=".85" transform="translate(' + bx + ',0)"><circle cx="0" cy="' + (base - 120) + '" r="6"/><path d="M' + (-s * 6) + ' ' + (base - 112) + 'Q' + (s * 2) + ' ' + (base - 118) + ' ' + (s * 8) + ' ' + (base - 108) + 'L' + (s * 4) + ' ' + (base - 66) + 'L' + (s * 6) + ' ' + (base - 30) + 'L' + (-s * 2) + ' ' + (base - 30) + 'L' + (-s * 3) + ' ' + (base - 62) + 'L' + (-s * 7) + ' ' + (base - 30) + 'L' + (-s * 12) + ' ' + (base - 30) + 'L' + (-s * 9) + ' ' + (base - 70) + 'Z"/><path d="M' + (s * 4) + ' ' + (base - 104) + 'L' + (-s * 6) + ' ' + (base - 136) + '" stroke="#C9CFD8" stroke-width="3" stroke-linecap="round"/></g>';
  };
  /* opt: title, hand 'L'|'R' (batter silhouette), num (number the dots by pitch order), legend (type counts), persp */
  V.dots = function (ps, opt) {
    opt = opt || {}; var W = 170, H = 196, z = SE.cfg.zone, px = 38, cx = 85, X = function (x) { return cx + (opt.persp === 'catcher' ? -x : x) * px; }, Y = function (y) { return 20 + (4.6 - y) * 40 * .95; };
    var s = '', pts = ps.filter(S.hasLoc), cnt = {};
    pts.forEach(function (p, i) { cnt[p.type] = (cnt[p.type] || 0) + 1; });
    var zx = X(z.xl), zr = X(z.xr), x1 = Math.min(zx, zr), x2 = Math.max(zx, zr), y1 = Y(z.yt), y2 = Y(z.yb), m = .25 * px;
    s += '<rect x="' + (x1 - m).toFixed(1) + '" y="' + (y1 - m).toFixed(1) + '" width="' + (x2 - x1 + 2 * m).toFixed(1) + '" height="' + (y2 - y1 + 2 * m).toFixed(1) + '" fill="none" stroke="#9AA5B5" stroke-width=".8" stroke-dasharray="3 2"/>';
    s += '<rect x="' + x1.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + (x2 - x1).toFixed(1) + '" height="' + (y2 - y1).toFixed(1) + '" fill="#fff" fill-opacity=".6" stroke="#222" stroke-width="1.3"/>';
    s += '<path d="M' + (cx - 17) + ' 176L' + (cx + 17) + ' 176L' + (cx + 17) + ' 181L' + cx + ' 187L' + (cx - 17) + ' 181Z" fill="#fff" stroke="#555" stroke-width="1"/>';
    if (opt.hand === 'L' || opt.hand === 'R') s += batter(opt.persp === 'catcher' ? (opt.hand === 'L' ? 'R' : 'L') : opt.hand);
    pts.forEach(function (p, i) {
      var x = X(p.px), y = Y(p.py), col = V.tcol(p.type);
      if (opt.num) s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5.6" fill="' + col + '" stroke="#fff" stroke-width=".7"/><text x="' + x.toFixed(1) + '" y="' + (y + 2.6).toFixed(1) + '" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff">' + (opt.num === 'pn' && p.pn ? p.pn : i + 1) + '</text>';
      else s += mark(shapeOf(p), x, y, col, 4.2);
    });
    var types = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
    var lg = opt.legend === false ? '' : types.map(function (t, i) { return '<circle cx="5" cy="' + (4 + i * 8) + '" r="2.6" fill="' + V.tcol(t) + '"/><text x="10" y="' + (6.4 + i * 8) + '" font-size="6.9" fill="#445">' + esc(shortT(t)) + ' ' + cnt[t] + '</text>'; }).join('');
    return '<svg class="viz dots" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(opt.title || 'pitch locations') + '">' +
      (opt.title ? '<text x="' + W / 2 + '" y="9" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1B2533">' + esc(opt.title) + '</text>' : '') + '<g transform="translate(2,' + (opt.title ? 14 : 6) + ')">' + lg + '</g>' + s +
      (pts.length ? '' : '<text x="' + cx + '" y="100" text-anchor="middle" font-size="8" fill="#8793A4">no pitches</text>') + '</svg>';
  };
  V.shapeLegend = function () {
    var items = [['circ', 'Ball'], ['sq', 'Called strike'], ['tri', 'Swinging strike'], ['dia', 'Foul'], ['plus', 'In play']];
    return '<svg class="shapeleg" viewBox="0 0 330 14" xmlns="http://www.w3.org/2000/svg">' + items.map(function (it, i) { var x = [8, 44, 112, 195, 240][i]; return mark(it[0], x, 7, '#667', 3.2) + '<text x="' + (x + 8) + '" y="9.5" font-size="7.5" fill="#445">' + it[1] + '</text>'; }).join('') + '</svg>';
  };
  // donut of pitch-type usage
  V.pie = function (ps, opt) {
    opt = opt || {}; var g = S.group(ps, function (p) { return p.type || 'Other'; }), tot = ps.length || 1, a0 = -Math.PI / 2, s = '', leg = '';
    g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).forEach(function (t, i) {
      var n = g.map[t].length, a1 = a0 + 2 * Math.PI * n / tot, r = 44, r0 = 24, la = a1 - a0 > 6.28 ? 6.2831 : a1 - a0, e = a0 + la, big = la > Math.PI ? 1 : 0, c = V.tcol(t);
      var P = function (rr, a) { return (60 + rr * Math.cos(a)).toFixed(1) + ' ' + (60 + rr * Math.sin(a)).toFixed(1); };
      s += '<path d="M' + P(r, a0) + 'A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + P(r, e) + 'L' + P(r0, e) + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + P(r0, a0) + 'Z" fill="' + c + '" stroke="#fff" stroke-width="1"/>';
      leg += '<circle cx="128" cy="' + (22 + i * 11) + '" r="3.2" fill="' + c + '"/><text x="134" y="' + (25 + i * 11) + '" font-size="7.5" fill="#334">' + esc(shortT(t)) + ' ' + Math.round(100 * n / tot) + '%</text>';
      a0 = a1;
    });
    return '<svg class="viz" viewBox="0 0 200 124" xmlns="http://www.w3.org/2000/svg"><text x="100" y="9" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1B2533">' + esc(opt.title || 'Pitch types') + '</text><g transform="translate(0,4)">' + s + leg + '</g></svg>';
  };
})();
