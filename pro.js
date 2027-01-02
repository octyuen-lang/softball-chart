/* Pro report engine: strike-zone boxes, softball field spray charts, fixed letter-page report layout.
   Replaces the old V.zone5 / V.spray / V.heat drawings (same function names, so every existing report picks up the new look). */
(function () {
  var SE = window.SE = window.SE || {}, S = SE.S, V = SE.V, esc = SE.esc, PRO = SE.PRO = {}, uid = 0;
  var clamp = function (t) { return Math.max(0, Math.min(1, t)); };
  var r3 = function (v) { return v == null || isNaN(v) ? '–' : (v >= 1 ? v.toFixed(3) : v.toFixed(3).replace(/^0/, '')); };
  var pct = function (v, d) { return v == null || isNaN(v) ? '–' : (v * 100).toFixed(d == null ? 1 : d) + '%'; };
  var pct0 = function (v) { return pct(v, 0); }, num1 = function (v) { return v == null || isNaN(v) ? '–' : v.toFixed(1); }, int = function (v) { return v == null ? '–' : String(Math.round(v)); };
  PRO.fmt = { r3: r3, pct: pct, pct0: pct0, num1: num1, int: int };
  var geom = function () { var z = SE.cfg.zone; return { ZW: z.xr - z.xl, ZH: z.yt - z.yb, cx: (z.xl + z.xr) / 2, cy: (z.yb + z.yt) / 2 }; };

  /* ---------- color scales (all print and black-and-white safe: lightness always carries the value) ---------- */
  var LOW = [241, 245, 249], NAVY = [0, 50, 98], GLOW = [255, 249, 230], GOLD = [201, 128, 0], MID = [248, 249, 251], GOLD2 = [214, 140, 0];
  var mixc = function (a, b, t) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }).join(',') + ')'; };
  PRO.SCALES = [['navy', 'Navy'], ['gold', 'Gold'], ['div', 'Blue to gold (centered)']];
  PRO.color = function (sc, t) {
    t = clamp(t);
    if (sc === 'gold') return { fill: mixc(GLOW, GOLD, t), text: t > .85 ? '#fff' : '#0F172A' };
    if (sc === 'div') return { fill: t < .5 ? mixc(NAVY, MID, t * 2) : mixc(MID, GOLD2, (t - .5) * 2), text: t < .3 || t > .9 ? '#fff' : '#0F172A' };
    return { fill: mixc(LOW, NAVY, t), text: t > .5 ? '#fff' : '#0F172A' };
  };
  PRO.legend = function (lo, hi, fm, sc, w) {
    w = w || 150; var id = 'lg' + (++uid), stops = [0, .25, .5, .75, 1].map(function (t) { return '<stop offset="' + t + '" stop-color="' + PRO.color(sc, t).fill + '"/>'; }).join('');
    return '<svg viewBox="0 0 ' + (w + 24) + ' 26" width="' + (w + 24) + '" height="26"><defs><linearGradient id="' + id + '">' + stops + '</linearGradient></defs><rect x="12" y="3" width="' + w + '" height="7" fill="url(#' + id + ')" stroke="#94A3B8" stroke-width=".5"/>' +
      [0, .5, 1].map(function (t) { return '<line x1="' + (12 + t * w) + '" y1="10" x2="' + (12 + t * w) + '" y2="13" stroke="#64748B" stroke-width=".5"/><text x="' + (12 + t * w) + '" y="21" text-anchor="middle" font-size="7" fill="#64748B">' + fm(lo + (hi - lo) * t) + '</text>'; }).join('') + '</svg>';
  };
  var mark = function (sh, x, y, fill, stroke, r) {
    var a = 'fill="' + fill + '" stroke="' + stroke + '" stroke-width="1"';
    if (sh === 's') return '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '" ' + a + '/>';
    if (sh === 't') return '<path d="M' + x + ' ' + (y - r - .8) + 'L' + (x + r + .8) + ' ' + (y + r) + 'L' + (x - r - .8) + ' ' + (y + r) + 'Z" ' + a + '/>';
    if (sh === 'd') return '<path d="M' + x + ' ' + (y - r - 1) + 'L' + (x + r + 1) + ' ' + y + 'L' + x + ' ' + (y + r + 1) + 'L' + (x - r - 1) + ' ' + y + 'Z" ' + a + '/>';
    if (sh === 'p') return '<path d="M' + (x - r) + ' ' + y + 'H' + (x + r) + 'M' + x + ' ' + (y - r) + 'V' + (y + r) + '" stroke="' + fill + '" stroke-width="2" fill="none"/>';
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + a + '/>';
  };
  PRO.mark = mark;

  /* ---------- strike zone: 3x3 zone + ring of chase zones, catcher's view ----------
     cells: 25 objects {r, c, n, v} with c already in catcher's view (c = 0 is the catcher's left).
     o: mode values|heat|dots, lo, hi, fmt, scale, minN, hand R|L|S|?, dots [{x ft from zone center (catcher's view), y ft, res}], size (px per foot), w, title, showN, empty */
  PRO.zone = function (o) {
    var g = geom(), cwFt = g.ZW / 3, chFt = g.ZH / 3, s = o.size || 40, cw = cwFt * s, chh = chFt * s, cp = !!o.compact, x0 = cp ? 3 : 34, y0 = cp ? 3 : (o.title ? 34 : 22), W = x0 * 2 + cw * 5, H = y0 + chh * 5 + (cp ? 3 : 46);
    var fi = Math.min(13, cw * .3), fr = fi * .8, fn = Math.max(5.2, Math.min(7.5, cw * .15)), showN = o.showN !== false && cw >= 20 && !cp, mode = o.mode || 'values', minN = o.minN == null ? 5 : o.minN, sc = o.scale || 'navy', out = '', id = 'z' + (++uid), lo = o.lo, hi = o.hi, fm = o.fmt || r3;
    var tOf = function (v) { var t = (v - lo) / ((hi - lo) || 1); return clamp(o.invert ? 1 - t : t); };
    out += '<defs><pattern id="' + id + 'h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#F8FAFC"/><line x1="0" y1="0" x2="0" y2="5" stroke="#CBD5E1" stroke-width="1"/></pattern><filter id="' + id + 'b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="' + (cw * .2) + '"/></filter><clipPath id="' + id + 'c"><rect x="' + x0 + '" y="' + y0 + '" width="' + cw * 5 + '" height="' + chh * 5 + '"/></clipPath></defs>';
    var cells = o.cells || [], ok = function (k) { return k.n >= minN && k.v != null && !isNaN(k.v); };
    if (o.title && !cp) out += '<text x="' + (W / 2) + '" y="12" text-anchor="middle" font-size="10" font-weight="700" fill="#0F172A">' + esc(o.title) + '</text>';
    if (mode === 'heat') {
      out += '<rect x="' + x0 + '" y="' + y0 + '" width="' + cw * 5 + '" height="' + chh * 5 + '" fill="#F8FAFC"/><g clip-path="url(#' + id + 'c)"><g filter="url(#' + id + 'b)">';
      cells.forEach(function (k) { if (!ok(k)) return; out += '<rect x="' + (x0 + k.c * cw - cw * .25) + '" y="' + (y0 + k.r * chh - chh * .25) + '" width="' + cw * 1.5 + '" height="' + chh * 1.5 + '" fill="' + PRO.color(sc, tOf(k.v)).fill + '" fill-opacity=".9"/>'; });
      out += '</g></g>';
    }
    cells.forEach(function (k) {
      var inner = k.r >= 1 && k.r <= 3 && k.c >= 1 && k.c <= 3, x = x0 + k.c * cw, y = y0 + k.r * chh, low = !ok(k), cl = low ? null : PRO.color(sc, tOf(k.v));
      if (mode === 'values') out += '<rect x="' + x + '" y="' + y + '" width="' + cw + '" height="' + chh + '" fill="' + (low ? 'url(#' + id + 'h)' : cl.fill) + '"/>';
      else if (mode === 'dots') out += '<rect x="' + x + '" y="' + y + '" width="' + cw + '" height="' + chh + '" fill="' + (inner ? '#FBFCFE' : '#fff') + '"/>';
      else if (low) out += '<rect x="' + x + '" y="' + y + '" width="' + cw + '" height="' + chh + '" fill="url(#' + id + 'h)" fill-opacity=".9"/>';
      if (mode !== 'dots' && !cp) {
        var halo = mode === 'heat' && !low ? ' stroke="#fff" stroke-width="2.6" paint-order="stroke" stroke-opacity=".7"' : '';
        out += '<text x="' + (x + cw / 2) + '" y="' + (y + chh / 2 + (showN ? 0 : fi * .35)) + '" text-anchor="middle" font-size="' + (inner ? fi : fr) + '" font-weight="' + (inner ? 700 : 600) + '" fill="' + (low ? '#94A3B8' : (mode === 'values' ? cl.text : '#0F172A')) + '"' + halo + '>' + (low ? '–' : fm(k.v)) + '</text>';
        if (showN) out += '<text x="' + (x + cw / 2) + '" y="' + (y + chh / 2 + fi * .85 + 1) + '" text-anchor="middle" font-size="' + fn + '" fill="' + (low ? '#94A3B8' : (mode === 'values' ? cl.text : '#475569')) + '" opacity=".85"' + halo + '>n ' + k.n + '</text>';
      }
    });
    for (var i = 0; i <= 5; i++) {
      var inn = i >= 1 && i <= 4, st = inn ? '#475569' : '#B6C0CD', sw = inn ? .6 : .5;
      out += '<line x1="' + (x0 + i * cw) + '" y1="' + y0 + '" x2="' + (x0 + i * cw) + '" y2="' + (y0 + chh * 5) + '" stroke="' + st + '" stroke-width="' + sw + '"/><line x1="' + x0 + '" y1="' + (y0 + i * chh) + '" x2="' + (x0 + cw * 5) + '" y2="' + (y0 + i * chh) + '" stroke="' + st + '" stroke-width="' + sw + '"/>';
    }
    out += '<rect x="' + (x0 + cw) + '" y="' + (y0 + chh) + '" width="' + cw * 3 + '" height="' + chh * 3 + '" fill="none" stroke="#0F172A" stroke-width="1.3"/>';
    if (mode === 'dots') {
      var sh = { ball: 'c', called: 's', whiff: 't', foul: 'd', inplay: 'p' }, rr = Math.max(2, Math.min(3.1, cw * .085));
      (o.dots || []).forEach(function (d) {
        var px = x0 + cw * 2.5 + (d.x / cwFt) * cw, py = y0 + chh * 2.5 - ((d.y - g.cy) / chFt) * chh; px = Math.max(x0 + 2, Math.min(x0 + cw * 5 - 2, px)); py = Math.max(y0 + 2, Math.min(y0 + chh * 5 - 2, py));
        out += mark(sh[d.res] || 'c', +px.toFixed(1), +py.toFixed(1), d.res === 'whiff' || d.res === 'inplay' ? '#003262' : (d.res === 'called' ? '#475569' : '#fff'), d.res === 'ball' || d.res === 'foul' ? '#475569' : '#fff', rr);
      });
    }
    if (!cp) {
    var hand = o.hand || '?', L = hand === 'R' ? 'INSIDE ←' : hand === 'L' ? 'AWAY ←' : '← 3B SIDE', Rt = hand === 'R' ? '→ AWAY' : hand === 'L' ? '→ INSIDE' : '1B SIDE →';
    out += '<text x="' + (x0 + cw * 2.5) + '" y="' + (y0 - 8) + '" text-anchor="middle" font-size="7.5" letter-spacing=".1em" fill="#64748B">CATCHER\u2019S VIEW</text>';
    out += '<text x="' + (x0 - 6) + '" y="' + (y0 + chh * 2.5 + 3) + '" text-anchor="middle" font-size="7" fill="#64748B" transform="rotate(-90 ' + (x0 - 6) + ' ' + (y0 + chh * 2.5) + ')">' + L + '</text><text x="' + (x0 + cw * 5 + 10) + '" y="' + (y0 + chh * 2.5 + 3) + '" text-anchor="middle" font-size="7" fill="#64748B" transform="rotate(90 ' + (x0 + cw * 5 + 10) + ' ' + (y0 + chh * 2.5) + ')">' + Rt + '</text>';
    var py2 = y0 + chh * 5 + 7, cx = x0 + cw * 2.5, pw = cw * 1.55;
    out += '<path d="M' + (cx - pw / 2) + ' ' + py2 + 'H' + (cx + pw / 2) + 'V' + (py2 + 7) + 'L' + cx + ' ' + (py2 + 14) + 'L' + (cx - pw / 2) + ' ' + (py2 + 7) + 'Z" fill="#fff" stroke="#475569" stroke-width=".8"/>';
    if (showN) out += '<text x="' + x0 + '" y="' + (y0 + chh * 5 + 36) + '" font-size="6.5" fill="#94A3B8">outer ring = chase zones</text><text x="' + (x0 + cw * 5) + '" y="' + (y0 + chh * 5 + 36) + '" text-anchor="end" font-size="6.5" fill="#94A3B8">zone ' + (g.ZW * 12).toFixed(0) + '\u2033 \u00d7 ' + (g.ZH * 12).toFixed(0) + '\u2033</text>';
    }
    return '<svg class="pz" viewBox="0 0 ' + W + ' ' + H + '" width="' + (o.w || W) + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(o.title || 'strike zone') + '">' + out + '</svg>';
  };
  PRO.dotLegend = function () {
    var it = function (sh, f, st, t) { return '<span><svg viewBox="0 0 12 12" width="11" height="11">' + mark(sh, 6, 6, f, st, 3.2) + '</svg>' + t + '</span>'; };
    return '<div class="legend">' + it('c', '#fff', '#475569', 'Ball') + it('s', '#475569', '#fff', 'Called strike') + it('t', '#003262', '#fff', 'Swing and miss') + it('d', '#fff', '#475569', 'Foul') + it('p', '#003262', '#003262', 'In play') + '</div>';
  };

  /* ---------- metrics for zone cells (pitch subsets) ---------- */
  var mean = S.mean, TB = { Single: 1, Double: 2, Triple: 3, HomeRun: 4 };
  PRO.METRICS = {
    slg: { label: 'SLG', pl: 'SLG against', fn: function (a) { var l = S.batLine(a); return { v: l.SLG, n: l.AB }; }, fmt: r3, lo: .15, hi: .75, minN: 3, nl: 'at-bats' },
    ba: { label: 'AVG', pl: 'AVG against', fn: function (a) { var l = S.batLine(a); return { v: l.BA, n: l.AB }; }, fmt: r3, lo: .1, hi: .4, minN: 3, nl: 'at-bats' },
    whiff: { label: 'Whiff%', pl: 'Whiff%', fn: function (a) { var l = S.batLine(a); return { v: l.miss, n: l.sw }; }, fmt: pct0, lo: .05, hi: .45, minN: 4, nl: 'swings' },
    swing: { label: 'Swing%', pl: 'Swing% against', fn: function (a) { var sw = a.filter(S.swing).length; return { v: a.length ? sw / a.length : null, n: a.length }; }, fmt: pct0, lo: .1, hi: .8, minN: 5, nl: 'pitches' },
    csw: { label: 'Called strike + whiff%', pl: 'Called strike + whiff%', fn: function (a) { var c = a.filter(function (p) { return p.call === 'StrikeCalled' || S.whiff(p); }).length; return { v: a.length ? c / a.length : null, n: a.length }; }, fmt: pct0, lo: .1, hi: .5, minN: 5, nl: 'pitches' },
    pitches: { label: 'Pitches seen', pl: 'Pitches thrown', fn: function (a) { return { v: a.length, n: a.length }; }, fmt: int, lo: 0, hi: 'auto', minN: 1, nl: 'pitches' },
    ev: { label: 'Avg exit velo (mph)', pl: 'Avg exit velo against', fn: function (a) { var e = a.filter(function (p) { return p.ev != null && p.call === 'InPlay'; }); return { v: mean(e.map(function (p) { return p.ev; })), n: e.length }; }, fmt: num1, lo: 50, hi: 85, minN: 3, nl: 'batted balls' },
    hard: { label: 'Hard-hit%', pl: 'Hard-hit% against', fn: function (a) { var l = S.batLine(a); return { v: l.hhp, n: l.evn || 0 }; }, fmt: pct0, lo: 0, hi: .6, minN: 3, nl: 'batted balls' }
  };
  PRO.metricChoices = Object.keys(PRO.METRICS).map(function (k) { return [k, PRO.METRICS[k].label]; });
  PRO.cells = function (ps, met) { // catcher's view columns: raw px is the pitcher's view, so mirror
    var cs = S.cellStats(ps.filter(S.hasLoc), met.fn, 1);
    return cs.map(function (c, i) { return { r: Math.floor(i / 5), c: 4 - (i % 5), n: c.n || 0, v: c.v }; });
  };
  PRO.dots = function (ps) {
    var g = geom(); return ps.filter(S.hasLoc).map(function (p) {
      var res = S.whiff(p) ? 'whiff' : p.call === 'StrikeCalled' ? 'called' : /Foul/.test(p.call || '') ? 'foul' : p.call === 'InPlay' ? 'inplay' : 'ball';
      return { x: -(p.px - g.cx), y: p.py, res: res };
    });
  };
  // range for a metric (fixed defaults, or auto from the cells that pass the minimum)
  PRO.range = function (met, cells, minN, auto) {
    var vs = cells.filter(function (k) { return k.n >= minN && k.v != null; }).map(function (k) { return k.v; }), lo = met.lo, hi = met.hi;
    if (hi === 'auto' || auto) { if (!vs.length) return { lo: met.lo === 'auto' ? 0 : met.lo, hi: met.hi === 'auto' ? 1 : met.hi }; lo = met.hi === 'auto' ? 0 : Math.min.apply(null, vs); hi = Math.max.apply(null, vs); if (hi - lo < 1e-9) hi = lo + 1; }
    return { lo: lo, hi: hi };
  };
  PRO.zoneFor = function (ps, o) { // one call: pitches + options -> svg + legend html
    o = o || {}; var met = PRO.METRICS[o.metric] || PRO.METRICS.slg, minN = o.minN === '' || o.minN == null ? met.minN : +o.minN, sub = o.ptype && o.ptype !== 'all' ? ps.filter(function (p) { return p.type === o.ptype; }) : ps;
    var cells = PRO.cells(sub, met), rg = PRO.range(met, cells, minN, o.range === 'auto'), view = o.view || 'values';
    var svg = PRO.zone({ mode: view, cells: cells, lo: rg.lo, hi: rg.hi, fmt: met.fmt, scale: o.scale || 'navy', minN: minN, hand: o.hand, dots: view === 'dots' ? PRO.dots(sub) : null, size: o.size || 40, w: o.w || '100%', showN: o.showN, invert: o.invert, title: o.svgTitle, short: o.short });
    var leg = view === 'dots' ? PRO.dotLegend() : '<div class="legrow">' + PRO.legend(rg.lo, rg.hi, met.fmt, o.scale || 'navy', 120) + '<span class="hatch"><i></i>fewer than ' + minN + ' ' + met.nl + '</span></div>';
    return { svg: svg, legend: leg, met: met, n: sub.length, minN: minN, cells: cells };
  };

  /* ---------- softball field, true dimensions: 60 ft bases, 43 ft pitching distance, adjustable fence ---------- */
  PRO.bips = function (ps) {
    var D = SE.cfg.infieldDepth || 95;
    return ps.filter(function (p) { return S.bip(p) && S.landing(p); }).map(function (p) {
      var l = S.landing(p), t = S.bbType(p) || (l.d < D ? 'GB' : 'FB');
      return { a: l.a, d: l.d, ty: t, tb: TB[p.res] || 0, ev: p.ev };
    });
  };
  var CT = { GB: 'c', LD: 'd', FB: 't', PU: 's' };
  PRO.field = function (o) {
    var B = o.bips || [], F = +o.fence || 200, k = Math.min(1.5, 290 / F), W = o.mini ? Math.round(2 * F * Math.SQRT1_2 * k + 16) : 470, H = o.mini ? Math.round(F * k + 12) : 326, hx = W / 2, hy = o.mini ? H - 6 : 308, mode = o.mode || 'dots', s2 = Math.SQRT1_2, id = 'f' + (++uid), D = o.infield || SE.cfg.infieldDepth || 95, out = '';
    var P = function (x, y) { return [hx + x * k, hy - y * k]; }, pt = function (x, y) { var p = P(x, y); return p[0].toFixed(1) + ' ' + p[1].toFixed(1); };
    var arc = function (r, a0, a1) { var f = function (a) { return pt(r * Math.sin(a * Math.PI / 180), r * Math.cos(a * Math.PI / 180)); }; return 'M' + f(a0) + ' A' + (r * k) + ' ' + (r * k) + ' 0 0 1 ' + f(a1); };
    var fair = 'M' + pt(0, 0) + ' L' + pt(-F * s2, F * s2) + ' A' + F * k + ' ' + F * k + ' 0 0 1 ' + pt(F * s2, F * s2) + ' Z';
    out += '<defs><clipPath id="' + id + '"><path d="' + fair + '"/></clipPath><filter id="' + id + 'b"><feGaussianBlur stdDeviation="9"/></filter></defs><path d="' + fair + '" fill="#F4F6F9"/>';
    out += '<path d="M' + pt(0, 0) + ' L' + pt(-D * s2, D * s2) + ' A' + D * k + ' ' + D * k + ' 0 0 1 ' + pt(D * s2, D * s2) + ' Z" fill="#E6EAF0"/>';
    [100, 150].forEach(function (r) { if (r < F - 10) out += '<path d="' + arc(r, -45, 45) + '" fill="none" stroke="#C3CCD8" stroke-width=".5" stroke-dasharray="2 3"/>' + (o.mini ? '' : '<text x="' + (P(0, r)[0] + 8) + '" y="' + (P(0, r)[1] - 2) + '" text-anchor="start" font-size="6.5" fill="#94A3B8">' + r + ' ft</text>'); });
    for (var i = 1; i < 7; i++) { var a = (-45 + i * (90 / 7)) * Math.PI / 180, e = P(F * Math.sin(a), F * Math.cos(a)); out += '<line x1="' + P(0, 0)[0] + '" y1="' + P(0, 0)[1] + '" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '" stroke="#E2E8F0" stroke-width=".5"/>'; }
    var BP = function (b) { var a = b.a * Math.PI / 180, d = Math.min(b.d, F + 6); return P(d * Math.sin(a), d * Math.cos(a)); };
    if (mode === 'heat') out += '<g clip-path="url(#' + id + ')"><g filter="url(#' + id + 'b)">' + B.map(function (b) { var p = BP(b); return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (16 * k / 1.2).toFixed(1) + '" fill="#003262" fill-opacity=".17"/>'; }).join('') + '</g></g>';
    if (mode === 'sectors') {
      var step = 90 / 7, mx = 1, tot = Math.max(1, B.length), bins = []; for (var j = 0; j < 7; j++) bins.push({ i: 0, o: 0 });
      B.forEach(function (b) { var jj = Math.max(0, Math.min(6, Math.floor((b.a + 45) / step))); if (b.d < D) bins[jj].i++; else bins[jj].o++; }); bins.forEach(function (b) { mx = Math.max(mx, b.i, b.o); });
      bins.forEach(function (b, jj) { [[0, D, b.i], [D, F, b.o]].forEach(function (z) {
        var a0 = -45 + jj * step, a1 = a0 + step, r0 = z[0], r1 = z[1], f = function (r, a) { return pt(r * Math.sin(a * Math.PI / 180), r * Math.cos(a * Math.PI / 180)); }, t = z[2] / mx, cl = PRO.color(o.scale || 'navy', .08 + t * .92);
        out += '<path d="M' + f(r0, a0) + ' L' + f(r1, a0) + ' A' + r1 * k + ' ' + r1 * k + ' 0 0 1 ' + f(r1, a1) + ' L' + f(r0, a1) + ' A' + r0 * k + ' ' + r0 * k + ' 0 0 0 ' + f(r0, a0) + 'Z" fill="' + cl.fill + '" stroke="#fff" stroke-width=".8"/>';
        if (z[2] && (!o.mini || z[2] / tot >= .06)) { var am = (a0 + a1) / 2 * Math.PI / 180, rm = (r0 + r1) / 2, p = P(rm * Math.sin(am), rm * Math.cos(am)); out += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 3).toFixed(1) + '" text-anchor="middle" font-size="' + (o.mini ? 13 : r0 === 0 ? 7.5 : 9.5) + '" font-weight="700" fill="' + cl.text + '">' + Math.round(100 * z[2] / tot) + '%</text>'; }
      }); });
    }
    out += '<path d="M' + pt(-F * s2, F * s2) + ' L' + pt(0, 0) + ' L' + pt(F * s2, F * s2) + '" fill="none" stroke="#0F172A" stroke-width=".9"/><path d="' + arc(F, -45, 45) + '" fill="none" stroke="#003262" stroke-width="2"/>';
    out += '<path d="M' + pt(0, 0) + ' L' + pt(60 * s2, 60 * s2) + ' L' + pt(0, 120 * s2) + ' L' + pt(-60 * s2, 60 * s2) + ' Z" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M' + pt(0, 0) + ' L' + pt(60 * s2, 60 * s2) + ' L' + pt(0, 120 * s2) + ' L' + pt(-60 * s2, 60 * s2) + ' Z" fill="none" stroke="#64748B" stroke-width=".6"/>';
    var base = function (x, y) { var p = P(x, y), r = 2.6; return '<rect x="' + (p[0] - r).toFixed(1) + '" y="' + (p[1] - r).toFixed(1) + '" width="' + 2 * r + '" height="' + 2 * r + '" fill="#fff" stroke="#0F172A" stroke-width=".8" transform="rotate(45 ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')"/>'; };
    out += base(60 * s2, 60 * s2) + base(0, 120 * s2) + base(-60 * s2, 60 * s2);
    var pc = P(0, 43); out += '<circle cx="' + pc[0] + '" cy="' + pc[1] + '" r="' + (8 * k).toFixed(1) + '" fill="#F4F6F9" stroke="#94A3B8" stroke-width=".6"/><rect x="' + (pc[0] - 3) + '" y="' + (pc[1] - 1) + '" width="6" height="2" fill="#0F172A"/>';
    var h = P(0, 0); out += '<path d="M' + (h[0] - 3) + ' ' + (h[1] - 1) + 'H' + (h[0] + 3) + 'V' + (h[1] + 2) + 'L' + h[0] + ' ' + (h[1] + 5) + 'L' + (h[0] - 3) + ' ' + (h[1] + 2) + 'Z" fill="#fff" stroke="#0F172A" stroke-width=".8"/>';
    [[-45, 'LF line'], [0, 'CF'], [45, 'RF line']].forEach(function (l) { if (o.mini) return; var a = l[0] * Math.PI / 180, p = P((F + 9) * Math.sin(a), (F + 9) * Math.cos(a)); out += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + (l[0] === 0 ? -1 : 5)).toFixed(1) + '" text-anchor="' + (l[0] < 0 ? 'end' : l[0] > 0 ? 'start' : 'middle') + '" font-size="7.5" font-weight="600" fill="#003262">' + (l[0] === 0 ? F + ' ft' : F + ' ft') + '</text>'; });
    if (mode === 'dots') B.slice().sort(function (a, b) { return a.tb - b.tb; }).forEach(function (b) { var p = BP(b); out += mark(CT[b.ty] || 'c', +p[0].toFixed(1), +p[1].toFixed(1), b.tb >= 2 ? '#FDB515' : b.tb === 1 ? '#003262' : '#fff', b.tb >= 2 || b.tb === 1 ? '#003262' : '#475569', o.mini ? 5 : 3.2); });
    return '<svg class="pf" viewBox="0 0 ' + W + ' ' + H + '" width="' + (o.w || W) + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="spray chart">' + out + '</svg>';
  };
  PRO.sprayLegend = function () {
    var it = function (sh, f, st, t) { return '<span><svg viewBox="0 0 12 12" width="11" height="11">' + mark(sh, 6, 6, f, st, 3.2) + '</svg>' + t + '</span>'; };
    return '<div class="legend"><b>Contact</b>' + it('c', '#fff', '#475569', 'Ground ball') + it('d', '#fff', '#475569', 'Line drive') + it('t', '#fff', '#475569', 'Fly ball') + it('s', '#fff', '#475569', 'Pop up') + '<b style="margin-left:6px">Result</b>' + it('c', '#fff', '#475569', 'Out') + it('c', '#003262', '#003262', 'Single') + it('c', '#FDB515', '#003262', 'XBH / HR') + '</div>';
  };
  PRO.sprayStats = function (B, hand) {
    if (!B.length) return '';
    var pull = hand === 'R' ? function (b) { return b.a < -15; } : hand === 'L' ? function (b) { return b.a > 15; } : null, labs, grp;
    if (pull) { labs = ['Pull', 'Middle', 'Oppo']; grp = [pull, function (b) { return Math.abs(b.a) <= 15; }, function (b) { return !pull(b) && Math.abs(b.a) > 15; }]; }
    else { labs = ['Left', 'Center', 'Right']; grp = [function (b) { return b.a < -15; }, function (b) { return Math.abs(b.a) <= 15; }, function (b) { return b.a > 15; }]; }
    var types = [['GB', 'GB'], ['LD', 'LD'], ['FB', 'FB'], ['PU', 'PU']], hh = SE.cfg.hardHit, tot = B.length;
    var cols = labs.map(function (l, i) { return { l: l, a: B.filter(grp[i]) }; }).concat(types.map(function (t) { return { l: t[1], a: B.filter(function (b) { return b.ty === t[0]; }) }; }));
    var hard = function (a) { var e = a.filter(function (b) { return b.ev != null; }); return e.length ? Math.round(100 * e.filter(function (b) { return b.ev >= hh; }).length / e.length) + '%' : '–'; };
    return '<table class="mini"><thead><tr><th></th>' + cols.map(function (c) { return '<th>' + c.l + '</th>'; }).join('') + '</tr></thead><tbody><tr><td>% of BIP</td>' + cols.map(function (c) { return '<td>' + Math.round(100 * c.a.length / tot) + '%</td>'; }).join('') + '</tr><tr><td>Hard-hit%</td>' + cols.map(function (c) { return '<td>' + hard(c.a) + '</td>'; }).join('') + '</tr></tbody></table>';
  };

  /* ---------- old function names, new drawings: every existing report picks these up ---------- */
  V.zone5 = function (cells, opt) {
    opt = opt || {}; var lo = opt.lo == null ? 0 : opt.lo, hi = opt.hi == null ? 1 : opt.hi;
    var cs = cells.map(function (c, i) { return { r: Math.floor(i / 5), c: 4 - (i % 5), n: c.n || 0, v: c.v }; });
    return PRO.zone({ mode: 'values', cells: cs, lo: lo, hi: hi, fmt: opt.fmt || r3, invert: opt.invert, minN: opt.minN == null ? 1 : opt.minN, size: 40, title: opt.title, w: '100%', showN: true });
  };
  V.spray = function (ps, opt) {
    opt = opt || {}; var B = PRO.bips(ps);
    return '<div class="proweb">' + PRO.field({ bips: B, mode: opt.mode || 'dots', fence: opt.fence || SE.cfg.fence || 200, w: '100%' }) + '<div class="sub" style="font-size:11px;margin-top:2px">' + (opt.title ? esc(opt.title) + ' · ' : '') + B.length + ' batted balls · shape = contact type, gold = XBH/HR, navy = single</div></div>';
  };
  V.heat = function (g, opt) { // smoothed surface over plate space, navy scale, zone box + chase ring
    opt = opt || {}; var z = SE.cfg.zone, gm = geom(), id = 'hs' + (++uid), px = 40, X0 = gm.cx - gm.ZW * 2.5 / 3 * 1, ringX = gm.ZW / 3, ringY = gm.ZH / 3;
    var xl = gm.cx - gm.ZW / 2 - ringX, xr = gm.cx + gm.ZW / 2 + ringX, yb = z.yb - ringY, yt = z.yt + ringY, w = (xr - xl) * px, h = (yt - yb) * px, x0 = 14, y0 = opt.title ? 30 : 18, W = w + 2 * x0, H = y0 + h + 34;
    var lo = opt.lo == null ? 0 : opt.lo, hi = opt.hi == null ? .5 : opt.hi, dm = Math.max(g.dmax, 1e-6), cwp = (g.X1 - g.X0) / g.W, chp = (g.Y1 - g.Y0) / g.H, s = '', sc = 'navy';
    g.cells.forEach(function (row, r) { row.forEach(function (c, ci) {
      var a = Math.min(1, c.w / (dm * (opt.fade || .16))); if (a < .04) return;
      var gx = g.X0 + ci * cwp, gy = g.Y1 - r * chp, xc = -(gx + cwp / 2 - gm.cx) + gm.cx; // mirror to the catcher's view
      var rx = x0 + (xc - cwp / 2 - xl) * px, ry = y0 + (yt - gy) * px, t = opt.density ? Math.min(1, c.w / dm) : (c.v - lo) / ((hi - lo) || 1);
      if (rx + cwp * px < x0 || rx > x0 + w || ry + chp * px < y0 || ry > y0 + h) return;
      s += '<rect x="' + rx.toFixed(1) + '" y="' + ry.toFixed(1) + '" width="' + (cwp * px + .6).toFixed(1) + '" height="' + (chp * px + .6).toFixed(1) + '" fill="' + PRO.color(sc, t).fill + '" fill-opacity="' + (opt.density ? Math.min(1, .3 + c.w / dm) : a).toFixed(2) + '"/>';
    }); });
    var lines = ''; for (var i = 0; i <= 5; i++) { var inn = i >= 1 && i <= 4, st = inn ? '#475569' : '#B6C0CD'; lines += '<line x1="' + (x0 + i * w / 5) + '" y1="' + y0 + '" x2="' + (x0 + i * w / 5) + '" y2="' + (y0 + h) + '" stroke="' + st + '" stroke-width=".5"/><line x1="' + x0 + '" y1="' + (y0 + i * h / 5) + '" x2="' + (x0 + w) + '" y2="' + (y0 + i * h / 5) + '" stroke="' + st + '" stroke-width=".5"/>'; }
    var fm = opt.fmt || pct0;
    return '<svg class="pz" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(opt.title || 'heat map') + '"><defs><filter id="' + id + '" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="3"/></filter><clipPath id="' + id + 'c"><rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '"/></clipPath></defs>' +
      (opt.title ? '<text x="' + W / 2 + '" y="12" text-anchor="middle" font-size="10" font-weight="700" fill="#0F172A">' + esc(opt.title) + '</text>' : '') + '<text x="' + W / 2 + '" y="' + (y0 - 5) + '" text-anchor="middle" font-size="6.5" letter-spacing=".1em" fill="#64748B">CATCHER\u2019S VIEW</text>' +
      '<rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '" fill="#F8FAFC"/><g clip-path="url(#' + id + 'c)"><g filter="url(#' + id + ')">' + s + '</g></g>' + lines +
      '<rect x="' + (x0 + w / 5) + '" y="' + (y0 + h / 5) + '" width="' + w * .6 + '" height="' + h * .6 + '" fill="none" stroke="#0F172A" stroke-width="1.3"/>' +
      '<text x="' + x0 + '" y="' + (y0 + h + 12) + '" font-size="6.5" fill="#64748B">' + (opt.density ? 'fewer' : fm(lo)) + '</text><rect x="' + (x0 + 28) + '" y="' + (y0 + h + 6) + '" width="' + Math.max(40, w - 56) + '" height="6" fill="' + 'url(#' + id + 'g)' + '"/><defs><linearGradient id="' + id + 'g">' + [0, .5, 1].map(function (t) { return '<stop offset="' + t + '" stop-color="' + PRO.color(sc, t).fill + '"/>'; }).join('') + '</linearGradient></defs><text x="' + (x0 + w) + '" y="' + (y0 + h + 12) + '" text-anchor="end" font-size="6.5" fill="#64748B">' + (opt.density ? 'more' : fm(hi) + '+') + '</text>' +
      (opt.n != null ? '<text x="' + (x0 + w) + '" y="' + (H - 4) + '" text-anchor="end" font-size="6" fill="#94A3B8">n=' + opt.n + '</text>' : '') + '</svg>';
  };

  /* =====================================================================
     Report modules. A module renders into a bordered panel on the letter grid.
     ctx: { ps (this player's filtered pitches), role 'hit'|'pit', hand, name, F (filters) }
     ===================================================================== */
  var HANDSEL = ['all', 'R', 'L'];
  var TYPES = ['Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball'];
  var panel = function (title, sub, body, view) {
    var tg = view ? '<span class="ptg">' + view[0].map(function (t, i) { return '<i class="' + (i === view[1] ? 'on' : '') + '">' + t + '</i>'; }).join('') + '</span>' : '';
    return '<h2><span>' + esc(title) + '</span><em>' + (sub ? esc(sub) : '') + tg + '</em></h2>' + body;
  };
  var side = function (v) { return String(v || '?').toUpperCase()[0]; };
  var lineOf = function (ps) { return S.batLine(ps); };
  var hits = { hand: ['R', 'L'] };
  var countGroups = [['Hitter counts', function (p) { return p.b > p.s; }], ['Even counts', function (p) { return p.b === p.s; }], ['Pitcher counts', function (p) { return p.s > p.b; }], ['Two strikes', function (p) { return p.s === 2; }], ['First pitch', function (p) { return p.b === 0 && p.s === 0; }]];
  var splitRows = function (ps, o, role) {
    var rows = [['Overall', ps, 1]];
    if (o.hand !== false) { [['R', role === 'hit' ? 'vs RHP' : 'vs RHB', role === 'hit' ? 'ph' : 'bs'], ['L', role === 'hit' ? 'vs LHP' : 'vs LHB', role === 'hit' ? 'ph' : 'bs']].forEach(function (h) { var a = ps.filter(function (p) { return side(p[h[2]]) === h[0]; }); if (a.length) rows.push([h[1], a]); }); }
    if (o.types !== false) { var g = S.group(ps.filter(function (p) { return p.type; }), function (p) { return p.type; }); g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).slice(0, +o.top || 5).forEach(function (t) { rows.push([SE.V && V.shortType ? ({ DropBall: 'Drop ball' }[t] || t) : t, g.map[t]]); }); }
    if (o.counts) countGroups.forEach(function (c) { var a = ps.filter(c[1]); if (a.length) rows.push([c[0], a]); });
    return rows;
  };
  var COLSETS = {
    hit: {
      standard: [['PA', function (l) { return l.PA; }, int], ['AVG', function (l) { return l.BA; }, r3], ['OBP', function (l) { return l.OBP; }, r3], ['SLG', function (l) { return l.SLG; }, r3, 'hi'], ['K%', function (l) { return l.Kp; }, pct], ['Whiff%', function (l) { return l.miss; }, pct], ['Chase%', function (l) { return l.chase; }, pct]],
      contact: [['PA', function (l) { return l.PA; }, int], ['BIP', function (l) { return l.bip; }, int], ['Avg EV', function (l) { return l.ev; }, num1], ['Max EV', function (l) { return l.maxEv; }, num1], ['Hard%', function (l) { return l.hhp; }, pct], ['GB%', function (l) { return l.gbp; }, pct], ['Avg LA', function (l) { return l.la; }, num1]],
      discipline: [['PA', function (l) { return l.PA; }, int], ['K%', function (l) { return l.Kp; }, pct], ['BB%', function (l) { return l.BBp; }, pct], ['Swing%', function (l) { return l.swp; }, pct], ['Whiff%', function (l) { return l.miss; }, pct], ['Chase%', function (l) { return l.chase; }, pct], ['Z-Swing%', function (l) { return l.zsw; }, pct]]
    },
    pit: {
      standard: [['P', function (l, a) { return a.length; }, int], ['Strike%', function (l, a, pl) { return pl.strike; }, pct], ['Whiff%', function (l) { return l.miss; }, pct], ['CSW%', function (l, a, pl) { return pl.csw; }, pct], ['Zone%', function (l, a, pl) { return pl.zone; }, pct], ['AVG', function (l) { return l.BA; }, r3], ['SLG', function (l) { return l.SLG; }, r3], ['K%', function (l) { return l.Kp; }, pct]]
    }
  };
  PRO.splitsHTML = function (ps, o, role) {
    o = o || {}; var cs = (COLSETS[role] || COLSETS.hit)[o.cols] || (COLSETS[role] || COLSETS.hit).standard, rows = splitRows(ps, o, role), over = null;
    var body = rows.map(function (r, i) {
      var l = S.batLine(r[1]), pl = role === 'pit' ? S.pitLine(r[1]) : null; if (i === 0) over = l;
      return '<tr' + (i === 0 ? ' class="g"' : '') + '><td>' + esc(r[0]) + '</td>' + cs.map(function (c) {
        var v = c[1](l, r[1], pl), hi = c[3] === 'hi' && i > 0 && over && over.SLG != null && v != null && l.PA >= 8 && v >= over.SLG + .04;
        return '<td' + (hi ? ' class="hi"' : '') + '>' + c[2](v) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<table class="pt"><thead><tr><th></th>' + cs.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  };
  PRO.mixHTML = function (ps) {
    var g = S.group(ps.filter(function (p) { return p.type; }), function (p) { return p.type; }), tot = ps.length || 1;
    var rows = g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).map(function (t) {
      var a = g.map[t], l = S.batLine(a), pl = S.pitLine(a), mx = a.map(function (p) { return p.spd; }).filter(function (x) { return x != null; });
      return '<tr><td>' + esc(t) + '</td><td>' + a.length + '</td><td>' + pct0(a.length / tot) + '</td><td>' + num1(pl.velo) + '</td><td>' + (mx.length ? num1(Math.max.apply(null, mx)) : '–') + '</td><td>' + int(pl.spin) + '</td><td>' + pct0(pl.strike) + '</td><td>' + pct0(l.miss) + '</td><td>' + pct0(pl.csw) + '</td></tr>';
    }).join('');
    return '<table class="pt"><thead><tr><th>Pitch</th><th>#</th><th>Use</th><th>Velo</th><th>Max</th><th>Spin</th><th>Strike%</th><th>Whiff%</th><th>CSW%</th></tr></thead><tbody>' + rows + '</tbody></table>';
  };
  var noData = function (msg) { return '<div class="mnone">' + esc(msg || 'No pitches match these filters. Widen the date range or clear a filter.') + '</div>'; };
  PRO.MODS = {
    zone: { label: 'Strike zone', w: 6, desc: 'Catcher\u2019s view: 3×3 zone with a ring of chase zones. Pick the metric, view (values, heat map, pitch dots) and color scale.',
      opts: [{ k: 'metric', label: 'Metric', type: 'select', choices: PRO.metricChoices, def: 'slg' }, { k: 'view', label: 'View', type: 'select', choices: [['values', 'Zone values'], ['heat', 'Heat map'], ['dots', 'Pitch dots']], def: 'values' }, { k: 'scale', label: 'Color scale', type: 'select', choices: PRO.SCALES, def: 'navy' }, { k: 'range', label: 'Scale range', type: 'select', choices: [['fixed', 'Fixed (comparable between players)'], ['auto', 'Fit to this player']], def: 'fixed' }, { k: 'ptype', label: 'Pitch type', type: 'select', choices: [['all', 'All'], 'Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball'], def: 'all' }, { k: 'minN', label: 'Gray out below (blank = metric default)', type: 'number', def: '' }, { k: 'title', label: 'Title (blank = automatic)', type: 'text', def: '' }],
      render: function (c, o) {
        var z = PRO.zoneFor(c.ps, { metric: o.metric, view: o.view, scale: o.scale, range: o.range, ptype: o.ptype, minN: o.minN, hand: c.role === 'hit' ? c.hand : (c.F && c.F.bs && c.F.bs !== 'all' ? c.F.bs : '?'), size: o.size || (c.w <= 4 ? 40 : 50), showN: c.w >= 5, short: c.w <= 4 });
        var name = (c.role === 'pit' ? z.met.pl : z.met.label), vw = ['values', 'heat', 'dots'].indexOf(o.view || 'values');
        return panel(o.title || (name + (o.ptype && o.ptype !== 'all' ? ' · ' + o.ptype : '')), c.w <= 4 ? '' : (c.role === 'hit' ? (c.F && c.F.ph && c.F.ph !== 'all' ? 'vs ' + c.F.ph + 'HP' : 'vs all pitchers') : (c.F && c.F.bs && c.F.bs !== 'all' ? 'vs ' + c.F.bs + 'HB' : 'vs all batters')), z.n ? '<div style="max-width:' + (c.w <= 4 ? 1.95 : c.w <= 6 ? 2.8 : 3.3) + 'in;margin:0 auto">' + z.svg + '</div>' + z.legend : noData(), [['Values', 'Heat', 'Dots'], vw < 0 ? 0 : vw]);
      } },
    spray: { label: 'Spray chart', w: 6, desc: 'Softball field to scale (60 ft bases, 43 ft pitching circle) with an adjustable fence. Shape = contact type, color = result.',
      opts: [{ k: 'view', label: 'View', type: 'select', choices: [['dots', 'Dots'], ['sectors', 'Sector %'], ['heat', 'Heat map']], def: 'dots' }, { k: 'fence', label: 'Fence distance (ft)', type: 'number', def: 200 }, { k: 'scale', label: 'Color scale (sector view)', type: 'select', choices: PRO.SCALES, def: 'navy' }, { k: 'stats', label: 'Show Pull/Middle/Oppo table', type: 'check', def: true }, { k: 'title', label: 'Title (blank = automatic)', type: 'text', def: '' }],
      render: function (c, o) {
        var B = PRO.bips(c.ps), vw = ['dots', 'sectors', 'heat'].indexOf(o.view || 'dots');
        var body = B.length ? PRO.field({ bips: B, mode: o.view, fence: o.fence || SE.cfg.fence || 200, scale: o.scale, w: '100%' }) + (o.view === 'dots' || !o.view ? PRO.sprayLegend() : '<div class="legend"><span>' + (o.view === 'sectors' ? 'Share of batted balls by sector (infield / outfield)' : 'Darker = more batted balls') + '</span></div>') + (o.stats !== false ? PRO.sprayStats(B, c.role === 'hit' ? side(c.hand) : '?') : '') : noData('No batted balls with distance and direction in this data. Spray charts need TrackMan data or charting with hit locations.');
        return panel(o.title || (c.role === 'hit' ? 'Batted balls · spray' : 'Batted balls allowed'), B.length + ' BIP', body, [['Dots', 'Sectors', 'Heat'], vw < 0 ? 0 : vw]);
      } },
    splits: { label: 'Splits table', w: 7, desc: 'Overall, by pitcher/batter hand, by pitch type and (optionally) by count group. Gold underline marks standout SLG.',
      opts: [{ k: 'cols', label: 'Columns', type: 'select', choices: [['standard', 'Standard'], ['contact', 'Contact quality (hitters)'], ['discipline', 'Plate discipline (hitters)']], def: 'standard' }, { k: 'hand', label: 'Include hand splits', type: 'check', def: true }, { k: 'types', label: 'Include pitch types', type: 'check', def: true }, { k: 'counts', label: 'Include count groups', type: 'check', def: false }, { k: 'top', label: 'Max pitch types', type: 'number', def: 5 }, { k: 'title', label: 'Title', type: 'text', def: '' }],
      render: function (c, o) { return panel(o.title || 'Splits', 'pitch-based', c.ps.length ? PRO.splitsHTML(c.ps, o, c.role) : noData()); } },
    mix: { label: 'Pitch arsenal', w: 7, desc: 'Pitcher arsenal: usage, velocity, spin, strike, whiff and called-strike+whiff by pitch type.', opts: [{ k: 'title', label: 'Title', type: 'text', def: '' }],
      render: function (c, o) { return panel(o.title || 'Arsenal', c.ps.length + ' pitches', c.ps.length ? PRO.mixHTML(c.ps) : noData()); } },
    notes: { label: 'Coach notes', w: 5, desc: 'A ruled box for notes. Anything typed here prints on every player\u2019s page; leave blank to write by hand.',
      opts: [{ k: 'title', label: 'Title', type: 'text', def: 'Coach notes' }, { k: 'text', label: 'Text (optional)', type: 'area', def: '' }, { k: 'tall', label: 'Height', type: 'select', choices: [['s', 'Short'], ['m', 'Medium'], ['l', 'Tall']], def: 'm' }],
      render: function (c, o) { return panel(o.title || 'Coach notes', '', '<div class="notes n-' + (o.tall || 'm') + '">' + (o.text ? esc(o.text).replace(/\n/g, '<br>') : '') + '</div>'); } }
  };
  PRO.defOpts = function (id) { var o = {}; (PRO.MODS[id].opts || []).forEach(function (d) { o[d.k] = d.def; }); return o; };
  var M = function (id, w, opts) { return { id: id, w: w, opts: opts || {} }; };
  PRO.TEMPLATES = {
    hit: {
      report: { name: 'Hitter report', mods: [M('zone', 6, { metric: 'slg', view: 'values' }), M('spray', 6, {}), M('zone', 4, { metric: 'whiff' }), M('zone', 4, { metric: 'swing' }), M('zone', 4, { metric: 'pitches', view: 'heat' }), M('splits', 7, { top: 3 }), M('notes', 5, { tall: 's' })] },
      dugout: { name: 'One-page dugout card', mods: [M('zone', 4, { metric: 'slg' }), M('zone', 4, { metric: 'whiff' }), M('zone', 4, { metric: 'swing' }), M('spray', 5, { stats: false }), M('splits', 7, { counts: false, top: 4 }), M('notes', 12, { tall: 'm', title: 'Game plan' })] },
      advanced: { name: 'Hitter, advanced (heat and contact)', mods: [M('zone', 4, { metric: 'slg', view: 'heat' }), M('zone', 4, { metric: 'whiff', view: 'heat', scale: 'gold' }), M('zone', 4, { metric: 'hard', view: 'values' }), M('spray', 6, { view: 'sectors' }), M('spray', 6, { view: 'heat' }), M('splits', 12, { cols: 'contact', counts: true }), M('splits', 12, { cols: 'discipline', counts: true }), M('notes', 12, {})] }
    },
    pit: {
      report: { name: 'Pitcher report', mods: [M('mix', 12, {}), M('zone', 4, { metric: 'pitches', view: 'heat' }), M('zone', 4, { metric: 'whiff' }), M('zone', 4, { metric: 'csw', scale: 'gold' }), M('spray', 6, { stats: true }), M('splits', 6, { counts: true, top: 4 }), M('notes', 12, {})] },
      dugout: { name: 'One-page dugout card', mods: [M('mix', 12, {}), M('zone', 4, { metric: 'pitches', view: 'heat' }), M('zone', 4, { metric: 'whiff' }), M('zone', 4, { metric: 'slg' }), M('splits', 7, { top: 4 }), M('notes', 5, { tall: 's' })] }
    }
  };

  /* ---------- header band, key stats ---------- */
  var rosterFor = function (name) {
    var k = SE.nameKey(name), R = window.ROSTER || [], a = R.filter(function (r) { return SE.nameKey(r.name) === k; })[0];
    if (!a) { var last = k.split(' ').pop(), b = R.filter(function (r) { return SE.nameKey(r.name).split(' ').pop() === last; }); if (b.length === 1) a = b[0]; } return a || null;
  };
  PRO.rosterFor = rosterFor;
  var HANDWORD = { R: 'Right', L: 'Left', S: 'Switch' };
  PRO.keys = function (ps, role) {
    if (role === 'pit') { var l = S.batLine(ps), p = S.pitLine(ps); return [['Pitches', int(ps.length)], ['BF', int(l.PA)], ['K%', pct(p.Kp)], ['BB%', pct(p.BBp)], ['Whiff%', pct(l.miss)], ['Strike%', pct(p.strike)], ['Velo', num1(p.velo)], ['AVG vs', r3(l.BA)]]; }
    var h = S.batLine(ps); return [['PA', int(h.PA)], ['AVG', r3(h.BA)], ['OBP', r3(h.OBP)], ['SLG', r3(h.SLG)], ['K%', pct(h.Kp)], ['BB%', pct(h.BBp)], ['Chase%', pct(h.chase)], ['HardHit%', pct0(h.hhp)]];
  };
  PRO.person = function (ps, role, teamLabel, ours) {
    var key = role === 'pit' ? 'pit' : 'bat', raw = ps[0] ? ps[0][key] : '', name = SE.cleanName(raw) || 'No player', hand = side(ps[0] && (role === 'pit' ? ps[0].ph : ps[0].bs)), ro = ours ? rosterFor(raw) : null;
    if (ro) { if (ro.bats && role === 'hit' && /^[RLSB]/i.test(ro.bats)) hand = side(ro.bats).replace('B', 'S'); if (ro.throws && role === 'pit' && /^[RL]/i.test(ro.throws)) hand = side(ro.throws); }
    var meta = [ro && ro.pos, ro && ro.yr, hand !== '?' ? (role === 'pit' ? 'Throws ' : 'Bats ') + hand : null, teamLabel].filter(Boolean).join(' · ');
    return { name: (ro && ro.num ? '#' + ro.num + ' ' : '') + name, meta: meta, hand: hand, ps: ps, role: role };
  };
  PRO.band = function (b) {
    return '<div class="band"><div class="l"><img src="logo.jpg" alt=""><div class="who"><h1>' + esc(b.name) + '</h1><div class="meta">' + esc(b.meta) + '</div></div></div><div class="keys">' + b.keys.map(function (k) { return '<div><b>' + esc(k[1]) + '</b><span>' + esc(k[0]) + '</span></div>'; }).join('') + '</div></div>';
  };
  var CNTLAB = { first: 'first pitch', hitter: 'hitter counts', even: 'even counts', pitcher: 'pitcher counts', two: '2 strikes', lt2: '<2 strikes', full: 'full count' };
  PRO.filterText = function (CF) {
    var F = CF.filters || {}, a = [];
    if (CF.from || CF.to) a.push('dates ' + (CF.from || 'start') + ' to ' + (CF.to || 'end'));
    if (F.bs && F.bs !== 'all') a.push('batter ' + F.bs); if (F.ph && F.ph !== 'all') a.push('vs ' + F.ph + 'HP');
    if (F.cnt && F.cnt !== 'all') a.push(CNTLAB[F.cnt] || F.cnt); if (F.types && F.types.length) a.push(F.types.join('/')); if (F.res && F.res !== 'all') a.push('result: ' + F.res);
    if (F.zone && F.zone !== 'all') a.push(F.zone === 'in' ? 'in zone' : 'out of zone'); if (F.inn1 || F.inn2) a.push('inn ' + (F.inn1 || 1) + '–' + (F.inn2 || '9+')); if (F.v1 || F.v2) a.push('velo ' + (F.v1 || '') + '–' + (F.v2 || ''));
    return a.length ? a.join(' · ') : 'none (all pitches)';
  };
  PRO.footHTML = function (r, pg, n, CF) {
    var sp = S.span(r.ps), gm = {}; r.ps.forEach(function (p) { gm[p.gid || p.date] = 1; }); var z = SE.cfg.zone, d = function (s) { var m = String(s || '').split('-'); return m.length === 3 ? (+m[1]) + '/' + (+m[2]) + '/' + m[0] : s; };
    return '<div class="foot"><div><b>Data</b> ' + (sp ? d(sp[0]) + ' – ' + d(sp[1]) : 'no pitches') + ' · ' + Object.keys(gm).length + ' games · ' + ({ all: 'TrackMan + charted', tm: 'TrackMan', chart: 'Charted' }[CF.src || 'all']) + ' &nbsp;·&nbsp; <b>Filters</b> ' + esc(PRO.filterText(CF)) + ' · runners: not tracked &nbsp;·&nbsp; <b>Zone</b> ' + ((z.xr - z.xl) * 12).toFixed(1) + '″ × ' + ((z.yt - z.yb) * 12).toFixed(0) + '″<br>Generated ' + new Date().toLocaleDateString() + (SE.demo ? ' · SAMPLE DATA: invented players and pitches' : '') + (CF.title ? ' · ' + esc(CF.title) : '') + '</div><div class="pgno">Page ' + pg + ' of ' + n + '</div></div>';
  };

  /* ---------- fixed letter-page layout ----------
     reports: [{ band, ps, mods:[{id,w,opts,on}], role, hand }]. Pages are 8.5x11in; modules flow in a 12-column grid in whole rows,
     a row that does not fit moves to the next page, so a chart is never split across pages. */
  PRO.layout = function (root, reports, CF) {
    root.innerHTML = ''; var pages = [], cur = null;
    var newPage = function (r, first) {
      var pg = document.createElement('section'); pg.className = 'pg' + (first ? '' : ' cont');
      pg.innerHTML = PRO.band(Object.assign({}, r.band, first ? {} : { keys: r.band.keys })) + '<div class="pgrid"></div>' + PRO.footHTML(r, 0, 0, CF);
      root.appendChild(pg); var o = { el: pg, grid: pg.querySelector('.pgrid'), r: r }; pages.push(o); return o;
    };
    reports.forEach(function (r) {
      cur = newPage(r, true);
      r.mods.forEach(function (m) {
        if (m.on === false) return; var d = PRO.MODS[m.id]; if (!d) return;
        if (d.role && d.role !== r.role) return;
        var o = Object.assign(PRO.defOpts(m.id), m.opts || {}), el = document.createElement('div'); el.className = 'pm c' + (m.w || d.w); el.dataset.mod = m.id;
        el.innerHTML = d.render({ ps: r.ps, role: r.role, hand: r.hand, F: CF.filters, w: m.w || d.w }, o); cur.grid.appendChild(el);
        if (cur.grid.scrollHeight > cur.grid.clientHeight + 1 && cur.grid.children.length > 1) {
          var top = el.offsetTop, row = Array.prototype.filter.call(cur.grid.children, function (c) { return Math.abs(c.offsetTop - top) < 2; });
          if (row.length < cur.grid.children.length) { cur = newPage(r, false); row.forEach(function (c) { cur.grid.appendChild(c); }); }
        }
      });
    });
    pages.forEach(function (p, i) { p.el.querySelector('.pgno').textContent = 'Page ' + (i + 1) + ' of ' + pages.length; });
    if (SE.demo) pages.forEach(function (p) { var t = document.createElement('div'); t.className = 'sample'; t.textContent = 'SAMPLE DATA'; p.el.appendChild(t); });
    return pages.length;
  };
})();
