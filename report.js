/* Scouting report modules (shared by the scouting builder and the player pages). Each module renders HTML from a context:
   ctx = { opp, pitches (all TrackMan pitches in scope), bats: pitches seen by the opponent's batters, pits: pitches thrown by the opponent's pitchers,
           games (box scores), models {id: model}, xslg (default model), title, date } */
(function () {
  var SE = window.SE = window.SE || {}, S = SE.S, V = SE.V, esc = SE.esc, f = SE.fmt, R = SE.R = {};
  var tn = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };

  R.teams = function (pitches) { var m = {}; pitches.forEach(function (p) { [p.pt, p.bt].forEach(function (t) { if (t && !SE.isOurs(t)) m[t] = (m[t] || 0) + 1; }); }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); };
  /* ---------- filters: batter side, pitcher hand, pitch types, count, inning, result, zone, velocity ---------- */
  var S_ = SE.S;
  R.CNTSETS = { all: null, first: function (p) { return p.b === 0 && p.s === 0; }, hitter: function (p) { return p.b > p.s; }, even: function (p) { return p.b === p.s; }, pitcher: function (p) { return p.s > p.b; }, two: function (p) { return p.s === 2; }, 'lt2': function (p) { return p.s < 2; }, full: function (p) { return p.b === 3 && p.s === 2; } };
  R.RESSETS = { all: null, swing: function (p) { return S_.swing(p); }, whiff: function (p) { return S_.whiff(p); }, inplay: function (p) { return p.call === 'InPlay'; }, strike: function (p) { return p.call === 'StrikeCalled' || S_.swing(p); }, ball: function (p) { return /^Ball|IntentionalBall/.test(p.call || ''); }, paend: function (p) { return S_.paEnd(p); } };
  R.hasFilters = function (F) { return !!F && ['bs', 'ph', 'cnt', 'res', 'zone'].some(function (k) { return F[k] && F[k] !== 'all'; }) || !!(F && ((F.types && F.types.length) || F.inn1 || F.inn2 || F.v1 || F.v2)); };
  R.applyFilters = function (pp, F) {
    if (!R.hasFilters(F)) return pp;
    var side = function (v) { return String(v || '?').toUpperCase()[0]; }, cs = R.CNTSETS[F.cnt || 'all'], rs = R.RESSETS[F.res || 'all'];
    return pp.filter(function (p) {
      if (F.bs && F.bs !== 'all' && side(p.bs) !== F.bs) return false; if (F.ph && F.ph !== 'all' && side(p.ph) !== F.ph) return false;
      if (F.types && F.types.length && F.types.indexOf(p.type) < 0) return false; if (cs && !cs(p)) return false; if (rs && !rs(p)) return false;
      if (F.inn1 && !(p.inn >= +F.inn1)) return false; if (F.inn2 && !(p.inn <= +F.inn2)) return false;
      if (F.v1 && !(p.spd >= +F.v1)) return false; if (F.v2 && !(p.spd <= +F.v2)) return false;
      if (F.zone === 'in' && !(S_.hasLoc(p) && S_.inZone(p))) return false; if (F.zone === 'out' && !(S_.hasLoc(p) && !S_.inZone(p))) return false;
      return true;
    });
  };
  R.context = function (data, opp, opts) {
    opts = opts || {}; var from = opts.from || '', to = opts.to || '9999', src = opts.src || 'all', pp = data.pitches.filter(function (p) { return p.date >= from && p.date <= to && (src === 'all' || p.src === src); });
    pp = R.applyFilters(pp, opts.filters);
    var team = opp ? tn(opp) : null, models = opts.models || {};
    if (team && +opts.last) { var gm = {}, gl = []; pp.forEach(function (p) { if (tn(p.pt) === team || tn(p.bt) === team) { var k = p.gid || p.date; if (gm[k] == null) { gm[k] = p.date || ''; gl.push(k); } } }); gl.sort(function (a, b) { return gm[a] < gm[b] ? -1 : gm[a] > gm[b] ? 1 : (a < b ? -1 : 1); }); var keep = {}; gl.slice(-opts.last).forEach(function (k) { keep[k] = 1; }); pp = pp.filter(function (p) { return keep[p.gid || p.date]; }); }
    var xs = Object.keys(models).map(function (k) { return models[k]; });
    var pick = function (t) { return xs.filter(function (m) { return m.target === t && m.input !== 'loc'; })[0]; };
    return {
      opp: opp, pitches: pp, games: data.games, models: models, xslg: pick('tb'), xba: pick('hit'), title: opts.title || '', date: opts.date || '',
      bats: opp ? pp.filter(function (p) { return tn(p.bt) === team; }) : pp,
      pits: opp ? pp.filter(function (p) { return tn(p.pt) === team; }) : pp
    };
  };
  var lineOpt = function (ctx) { return { xslg: ctx.xslg, xba: ctx.xba }; };
  var byPlayer = function (ps, key) { var g = S.group(ps, function (p) { return p[key]; }); return g.keys.map(function (k) { var a = g.map[k]; return { key: k, ps: a, name: SE.cleanName(key === 'bk' ? a[0].bat : a[0].pit), hand: key === 'bk' ? a[0].bs : a[0].ph, n: a.length }; }).sort(function (a, b) { return b.n - a.n; }); };
  R.batters = function (ctx) { return byPlayer(ctx.bats, 'bk'); };
  R.pitchers = function (ctx) { return byPlayer(ctx.pits, 'pk'); };
  var initials = function (n) { return n.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase(); };
  var hand = function (h) { h = String(h || '').toUpperCase(); return h[0] === 'R' ? 'R' : h[0] === 'L' ? 'L' : h[0] === 'S' || h[0] === 'B' ? 'S' : '?'; };
  var pickSubjects = function (list, o) {
    var a = list.filter(function (x) { return x.n >= (+o.minN || 1); });
    if (o.hand && o.hand !== 'all') a = a.filter(function (x) { return hand(x.hand) === o.hand; });
    if (o.names && o.names.trim()) { var w = o.names.split(/[,;\n]/).map(function (x) { return SE.nameKey(x); }).filter(Boolean); a = a.filter(function (x) { return w.indexOf(SE.nameKey(x.name)) >= 0; }); }
    return a.slice(0, +o.top || 9);
  };
  var empty = function (msg) { return '<div class="mempty">' + esc(msg) + '</div>'; };

  var COLS = [['PA', 'PA', function (l) { return l.PA; }, 0, null], ['BA', 'BA', function (l) { return f.r3(l.BA); }, .08, false, 'BA'], ['OPS', 'OPS', function (l) { return f.r3(l.OPS); }, .25, false, 'OPS'],
    ['K', 'K', function (l) { return l.K; }, 0, null], ['BB', 'BB', function (l) { return l.BB; }, 0, null], ['Miss%', 'Miss%', function (l) { return f.p(l.miss, 1); }, .08, true, 'miss'], ['Chase%', 'Chase%', function (l) { return f.p(l.chase, 1); }, .08, true, 'chase'], ['GB%', 'GB%', function (l) { return f.p(l.gbp, 1); }, .12, true, 'gbp']];
  function statTable(ps, base, ctx, o) {
    var lo = lineOpt(ctx), g = S.group(ps, function (p) { return p.type; }), types = g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).filter(function (t) { return g.map[t].length >= (+o.minType || 6); });
    var cols = COLS.slice(); if (ctx.xslg) cols.push(['xSLG', 'xSLG', function (l) { return f.r3(l.xSLG == null ? null : l.xSLG / 4); }, .08, false, 'xSLGn']);
    var rows = [['Totals', ps]].concat(types.map(function (t) { return [t, g.map[t]]; })), bl = S.batLine(base, lo); if (bl.xSLG != null) bl.xSLGn = bl.xSLG / 4;
    var h = '<table class="rt"><thead><tr><th></th>' + cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var l = S.batLine(r[1], lo); if (l.xSLG != null) l.xSLGn = l.xSLG / 4; var tot = r[0] === 'Totals';
      h += '<tr' + (tot ? ' class="tot"' : '') + '><th>' + esc(r[0]) + '</th>' + cols.map(function (c) {
        var bg = c[4] == null || r[1].length < 8 ? '' : V.tint(l[c[5]], bl[c[5]], c[3], c[4]); return '<td' + (bg ? ' style="background:' + bg + '"' : '') + '>' + c[2](l) + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }
  var cellMetric = {
    slg: { label: 'SLG', fn: function (a) { var l = S.batLine(a); return { v: l.SLG, n: l.AB }; }, fmt: f.r3, lo: 0.15, hi: 0.75 },
    ba: { label: 'BA', fn: function (a) { var l = S.batLine(a); return { v: l.BA, n: l.AB }; }, fmt: f.r3, lo: 0.1, hi: 0.4 },
    miss: { label: 'Miss%', fn: function (a) { var l = S.batLine(a); return { v: l.miss, n: l.sw }; }, fmt: function (v) { return (v * 100).toFixed(0) + '%'; }, lo: 0.05, hi: 0.4, invert: true },
    swing: { label: 'Swing%', fn: function (a) { var l = S.batLine(a); return { v: S.rate(l.sw, a.length), n: a.length }; }, fmt: function (v) { return (v * 100).toFixed(0) + '%'; }, lo: 0.1, hi: 0.7 }
  };
  R.cellMetric = cellMetric;
  function heatFor(ps, kind, title) {
    if (ps.filter(S.hasLoc).length < 12) return V.heatEmpty(title);
    if (kind === 'miss') return V.heat(S.heatGrid(ps, function (p) { return S.whiff(p) ? 1 : 0; }, function (p) { return S.swing(p) ? 1 : 0; }, { pm: 5 }), { title: title, lo: 0, hi: 0.5, n: ps.length });
    if (kind === 'chase') return V.heat(S.heatGrid(ps, function (p) { return S.swing(p) ? 1 : 0; }, function (p) { return S.inZone(p) ? 0 : 1; }, { pm: 5 }), { title: title, lo: 0, hi: 0.5, n: ps.length });
    if (kind === 'swing') return V.heat(S.heatGrid(ps, function (p) { return S.swing(p) ? 1 : 0; }, function () { return 1; }, { pm: 5 }), { title: title, lo: 0, hi: 1, n: ps.length });
    return V.heat(S.heatGrid(ps, function () { return 1; }, function () { return 1; }, { pm: 0.0001 }), { title: title, density: true, n: ps.length });
  }
  R.heatFor = heatFor;

  /* ---------- batter row (the TruMedia layout) ---------- */
  R.batterRow = function (b, ctx, o) {
    var cm = cellMetric[o.grid] || cellMetric.slg, zc = S.cellStats(b.ps.filter(S.hasLoc), cm.fn, 1);
    var hh = hand(b.hand), l = S.batLine(b.ps, lineOpt(ctx));
    return '<div class="rbatter"><div class="rb-id"><div class="ph">' + esc(initials(b.name)) + '</div><b>' + esc(b.name) + '</b> <span class="hd">(' + hh + ')</span><div class="sub">' + esc(ctx.opp || '') + '</div><div class="sub">' + b.n + ' pitches · ' + l.PA + ' PA</div></div>' +
      '<div class="rb-v"><div class="vt">Batted Ball Distribution</div>' + V.spray(b.ps) + '</div>' +
      '<div class="rb-v">' + V.zone5(zc, { title: cm.label, fmt: cm.fmt, lo: cm.lo, hi: cm.hi, invert: cm.invert }) + '</div>' +
      '<div class="rb-v">' + heatFor(b.ps, 'miss', 'Miss Rate') + '</div><div class="rb-v">' + heatFor(b.ps, 'chase', 'Chase Rate') + '</div>' +
      '<div class="rb-t">' + statTable(b.ps, ctx.bats, ctx, o) + '</div></div>';
  };

  /* ---------- pitcher card ---------- */
  R.pitcherCard = function (p, ctx, o) {
    var l = S.pitLine(p.ps), g = S.group(p.ps, function (x) { return x.type; }), types = g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; });
    var rows = types.map(function (t) { var a = g.map[t], q = S.pitLine(a); return '<tr><th><span class="dot" style="background:' + V.typeColor(t) + '"></span>' + esc(t) + '</th><td>' + f.p(a.length / p.ps.length, 0) + '</td><td>' + f.n(q.velo, 1) + '</td><td>' + f.n(q.ivb, 1) + '</td><td>' + f.n(q.hb, 1) + '</td><td>' + f.p(q.zone, 0) + '</td><td>' + f.p(q.miss, 0) + '</td><td>' + f.p(q.chase, 0) + '</td><td>' + f.r3(q.BA) + '</td></tr>'; }).join('');
    var top = g.map[types[0]] || [];
    return '<div class="rbatter rpit"><div class="rb-id"><div class="ph">' + esc(initials(p.name)) + '</div><b>' + esc(p.name) + '</b> <span class="hd">(' + hand(p.hand) + 'HP)</span><div class="sub">' + esc(ctx.opp || '') + '</div><div class="sub">' + p.n + ' pitches · ' + l.PA + ' PA</div>' +
      '<div class="kv">K% <b>' + f.p(l.Kp, 0) + '</b> BB% <b>' + f.p(l.BBp, 0) + '</b><br>Strike% <b>' + f.p(l.strike, 0) + '</b> FPS% <b>' + f.p(l.fps, 0) + '</b><br>BA against <b>' + f.r3(l.BA) + '</b> · Miss% <b>' + f.p(l.miss, 0) + '</b></div></div>' +
      '<div class="rb-v">' + V.move(p.ps) + '</div><div class="rb-v">' + (p.ps.filter(S.hasLoc).length >= 12 ? heatFor(p.ps, 'loc', 'Location (all pitches)') : V.heatEmpty('Location')) + '</div>' +
      '<div class="rb-v">' + (p.ps.filter(S.hasLoc).length >= 12 ? heatFor(p.ps, 'miss', 'Miss Rate induced') : V.heatEmpty('Miss Rate')) + '</div>' +
      '<div class="rb-t"><div class="sub">Pitch mix</div>' + V.useBar(p.ps) + '<table class="rt"><thead><tr><th></th><th>Use</th><th>Velo</th><th>IVB</th><th>HB</th><th>Zone%</th><th>Miss%</th><th>Chase%</th><th>BA</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  };

  /* ---------- tendencies ---------- */
  var SHORT = { Riseball: 'Rise', DropBall: 'Drop', Changeup: 'Chng', Curveball: 'Curve', Fastball: 'Fast', Screwball: 'Screw', Knuckleball: 'Knuck' };
  function usageTable(rows, types, first) {
    return '<table class="rt tend"><thead><tr><th>' + first + '</th><th>n</th>' + types.map(function (t) { return '<th title="' + esc(t) + '"><span class="dot" style="background:' + V.typeColor(t) + '"></span>' + esc(SHORT[t] || t.slice(0, 5)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th>' + esc(r.count || r.label) + '</th><td class="mut">' + r.n + '</td>' + types.map(function (t) { var v = r.use[t]; var bg = v == null || r.n < 3 ? '' : 'background:rgba(0,50,98,' + (Math.min(1, v) * 0.55).toFixed(2) + ');color:' + (v > .55 ? '#fff' : 'inherit'); return '<td style="' + bg + '">' + (v == null ? '' : Math.round(v * 100)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  R.tendencies = function (p, ctx, o) {
    var ps = p.ps; if (o.vs && o.vs !== 'all') ps = ps.filter(function (x) { return hand(x.bs) === o.vs; });
    var types = S.typesOf(ps).filter(function (t) { return ps.filter(function (x) { return x.type === t; }).length >= 4; }); if (!types.length) return '';
    var fp = S.firstPitch(ps, types), ts = S.twoStrike(ps, types), bc = S.byCount(ps, types), ap = S.afterPrev(ps, types);
    return '<div class="tendblock"><div class="th"><b>' + esc(p.name) + '</b> <span class="hd">(' + hand(p.hand) + 'HP)</span> <span class="sub">' + ps.length + ' pitches' + (o.vs && o.vs !== 'all' ? ' vs ' + o.vs + 'HB' : '') + '</span></div>' +
      '<div class="tg"><div>' + usageTable(S.COUNTS.map(function (c, i) { return bc[i]; }).concat([{ label: 'First pitch', n: fp.n, use: fp.use }, { label: 'Two strikes', n: ts.n, use: ts.use }]), types, 'Count') + '<div class="sub">% of pitches by type in each count</div></div>' +
      '<div>' + usageTable(ap.res.concat(ap.type), types, 'Next pitch') + '<div class="sub">% of next pitch by type, after the previous pitch</div></div></div></div>';
  };

  /* ---------- attack zones ---------- */
  R.attack = function (sub, ctx, o, who) { // who: 'batter' (their hitter) or 'pitcher'
    var ps = sub.ps.filter(S.hasLoc), mk = function (m, t, inv) { return V.zone5(S.cellStats(ps, m.fn, +SE.cfg.minHeat > 0 ? Math.max(3, Math.round(SE.cfg.minHeat / 2)) : 3), { title: t, fmt: m.fmt, lo: m.lo, hi: m.hi, invert: inv }); };
    if (ps.length < 20) return '';
    var a = who === 'batter' ? [mk(cellMetric.miss, 'Miss% (attack high)', true), mk(cellMetric.slg, 'SLG (avoid high)', false), mk(cellMetric.swing, 'Swing%', false)] :
      [mk(cellMetric.slg, 'SLG allowed (attack high)', true), mk(cellMetric.miss, 'Miss% induced (avoid high)', false), mk(cellMetric.swing, 'Swing% against', false)];
    return '<div class="atk"><div class="th"><b>' + esc(sub.name) + '</b> <span class="hd">(' + hand(sub.hand) + ')</span> <span class="sub">' + ps.length + ' located pitches</span></div><div class="atkg">' + a.map(function (x) { return '<div class="rb-v">' + x + '</div>'; }).join('') + '</div></div>';
  };

  /* ---------- optimal pitch mix card ---------- */
  R.mix = function (p, o) {
    o = o || {}; var ps = p.ps; if (o.vs && o.vs !== 'all') ps = ps.filter(function (x) { return String(x.bs).toUpperCase()[0] === o.vs; });
    var slots = S.pitchMix(ps, { tau: +o.tau || .03 }); if (!slots.length) return '';
    var types = []; slots.forEach(function (s) { s.types.forEach(function (t) { if (types.indexOf(t.type) < 0) types.push(t.type); }); });
    var short = function (t) { return ({ Riseball: 'Rise', DropBall: 'Drop', Changeup: 'Change', Curveball: 'Curve', Screwball: 'Screw', Fastball: 'Fast' })[t] || t; };
    var h = '<div class="mixcard"><div class="th"><b>' + esc(p.name) + '</b> <span class="hd">(' + hand(p.hand) + ')</span> <span class="sub">' + ps.length + ' pitches' + (o.vs && o.vs !== 'all' ? ' vs ' + o.vs + 'HH' : '') + '</span></div>' +
      '<table class="rt mixt"><thead><tr><th>Count</th><th>n</th>' + types.map(function (t) { return '<th>' + esc(short(t)) + '</th>'; }).join('') + '<th>Gain /100</th></tr></thead><tbody>';
    slots.forEach(function (s) {
      var m = {}; s.types.forEach(function (t) { m[t.type] = t; });
      h += '<tr><th>' + esc(s.slot) + '</th><td>' + s.n + '</td>' + types.map(function (t) {
        var x = m[t]; if (!x) return '<td class="mut">–</td>'; var d = x.opt - x.act, cls = d > .05 ? 'up' : d < -.05 ? 'dn' : '';
        return '<td class="' + cls + '">' + Math.round(x.act * 100) + '% → <b>' + Math.round(x.opt * 100) + '%</b>' + (cls === 'up' ? ' ▲' : cls === 'dn' ? ' ▼' : '') + '</td>'; }).join('') + '<td>' + (s.gain >= 0.05 ? '+' : '') + (Math.abs(s.gain) < 0.05 ? '0.0' : s.gain.toFixed(1)) + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  };


  /* ---------- count-by-count scouting (heat map per count + split table), after the TruMedia Count split ---------- */
  R.COUNTS = ['0-0', '1-0', '2-0', '3-0', '0-1', '1-1', '2-1', '3-1', '0-2', '1-2', '2-2', '3-2'];
  var cn = function (p) { return p.b + '-' + p.s; }, inC = function (a) { return function (p) { return a.indexOf(cn(p)) >= 0; }; };
  var HC = ['1-0', '2-0', '3-0', '2-1', '3-1'], PC = ['0-1', '0-2', '1-2'], EC = ['0-0', '1-1', '2-2'];
  R.cn = cn;
  R.GROUPS = [
    ['Hitter counts (' + HC.join(', ') + ')', inC(HC)], ['Pitcher counts (' + PC.join(', ') + ')', inC(PC)], ['Even counts (' + EC.join(', ') + ')', inC(EC)],
    ['0 strikes', function (p) { return p.s === 0; }], ['1 strike', function (p) { return p.s === 1; }], ['2 strikes', function (p) { return p.s === 2; }],
    ['0 balls', function (p) { return p.b === 0; }], ['1 ball', function (p) { return p.b === 1; }], ['2 balls', function (p) { return p.b === 2; }], ['3 balls', function (p) { return p.b === 3; }],
    ['2 strikes, not full', function (p) { return p.s === 2 && p.b < 3; }], ['Less than 2 strikes', function (p) { return p.s < 2; }]
  ];
  var TBV = { '1B': 1, '2B': 2, '3B': 3, HR: 4 };
  var abOf = function (p) { if (!S.paEnd(p)) return 0; var o = S.outcome(p); return o && o !== 'BB' && o !== 'HBP' && o !== 'SAC' ? 1 : 0; };
  R.HEATS = {
    slg: { label: 'SLG', lo: .2, hi: .9, fmt: f.r3, num: function (p) { return TBV[S.outcome(p)] || 0; }, den: abOf, pm: 6 },
    ba: { label: 'BA', lo: .1, hi: .5, fmt: f.r3, num: function (p) { return TBV[S.outcome(p)] ? 1 : 0; }, den: abOf, pm: 6 },
    miss: { label: 'Miss%', lo: 0, hi: .5, num: function (p) { return S.whiff(p) ? 1 : 0; }, den: function (p) { return S.swing(p) ? 1 : 0; }, pm: 5 },
    chase: { label: 'Chase%', lo: 0, hi: .5, num: function (p) { return S.swing(p) ? 1 : 0; }, den: function (p) { return S.inZone(p) ? 0 : 1; }, pm: 5 },
    swing: { label: 'Swing%', lo: 0, hi: 1, num: function (p) { return S.swing(p) ? 1 : 0; }, den: function () { return 1; }, pm: 5 },
    loc: { label: 'Pitch frequency', density: true, num: function () { return 1; }, den: function () { return 1; }, pm: 0.0001 }
  };
  // one heat map; persp 'pitcher' (default, as the pitcher sees it) or 'catcher' mirrors the plate
  R.heatStat = function (ps, kind, title, persp) {
    var h = R.HEATS[kind] || R.HEATS.slg, loc = ps.filter(S.hasLoc);
    if (loc.length < (h.density ? 8 : 12)) return V.heatEmpty(title + (ps.length ? ' (n=' + ps.length + ')' : ''));
    if (persp === 'catcher') loc = loc.map(function (p) { return Object.assign({}, p, { px: -p.px }); });
    return V.heat(S.heatGrid(loc, h.num, h.den, { pm: h.pm, bw: loc.length < 40 ? .4 : .32 }), { title: title, lo: h.lo, hi: h.hi, fmt: h.fmt, density: h.density, n: ps.length });
  };
  var CCOL = [['P', 'P', function (l) { return l.n; }], ['PA', 'PA', function (l) { return l.PA; }], ['AB', 'AB', function (l) { return l.AB; }], ['H', 'H', function (l) { return l.H; }], ['1B', '1B', function (l) { return l.H - l['2B'] - l['3B'] - l.HR; }], ['2B', '2B', function (l) { return l['2B']; }], ['3B', '3B', function (l) { return l['3B']; }], ['HR', 'HR', function (l) { return l.HR; }],
    ['BB', 'BB', function (l) { return l.BB; }], ['K', 'K', function (l) { return l.K; }], ['HBP', 'HBP', function (l) { return l.HBP; }], ['BA', 'BA', function (l) { return f.r3(l.BA); }], ['OBP', 'OBP', function (l) { return f.r3(l.OBP); }], ['SLG', 'SLG', function (l) { return f.r3(l.SLG); }], ['OPS', 'OPS', function (l) { return f.r3(l.OPS); }],
    ['Swing%', 'Swing%', function (l) { return f.p(l.swp, 0); }], ['Miss%', 'Miss%', function (l) { return f.p(l.miss, 0); }], ['Chase%', 'Chase%', function (l) { return f.p(l.chase, 0); }]];
  R.CCOLS = CCOL;
  // rows: [{h:'heading'} | {label, ps}]; returns table html
  R.splitTable = function (rows, ctx, o) {
    o = o || {}; var cols = o.cols || CCOL, lo = ctx ? lineOpt(ctx) : {};
    var h = '<table class="rt ctab"><thead><tr><th>Split</th>' + cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      if (r.h) { h += '<tr class="chd"><th colspan="' + (cols.length + 1) + '">' + esc(r.h) + '</th></tr>'; return; }
      var l = S.batLine(r.ps, lo); h += '<tr' + (r.total ? ' class="ctot"' : '') + '><th>' + esc(r.label) + '</th>' + cols.map(function (c) { return '<td>' + c[2](l) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  };
  R.countRows = function (ps, full) {
    var rows = [{ label: 'TOTAL', ps: ps, total: 1 }, { h: 'COUNT' }];
    R.GROUPS.forEach(function (g) { rows.push({ label: g[0], ps: ps.filter(g[1]) }); });
    if (full) { rows.push({ h: 'EACH COUNT' }); R.COUNTS.forEach(function (c) { rows.push({ label: c, ps: ps.filter(function (p) { return cn(p) === c; }) }); }); }
    return rows;
  };
  // the 12-count heat map grid: balls across (0-3), strikes down (0-2)
  R.countMaps = function (ps, kind, persp, mode) {
    if (mode === '4 groups' || ((!mode || mode === 'auto') && ps.length < 150)) {
      var G4 = [['Hitter counts', inC(HC)], ['Even counts', inC(EC)], ['Pitcher counts', inC(PC)], ['Two strikes', function (p) { return p.s === 2; }]];
      return '<div class="cgrid">' + G4.map(function (g) { return '<div>' + R.heatStat(ps.filter(g[1]), kind, g[0], persp) + '</div>'; }).join('') + '</div>';
    }
    return '<div class="cgrid">' + R.COUNTS.map(function (c) { return '<div>' + R.heatStat(ps.filter(function (p) { return cn(p) === c; }), kind, c, persp) + '</div>'; }).join('') + '</div>';
  };
  R.countBlock = function (sub, ctx, o, who) {
    var kind = o.stat || 'slg', st = R.HEATS[kind].label + ((kind === 'slg' || kind === 'ba') && who === 'pitcher' ? ' allowed' : '');
    return '<div class="cblock"><div class="th"><b>' + esc(sub.name) + '</b> <span class="hd">(' + hand(sub.hand) + ')</span> <span class="sub">' + sub.n + ' pitches · ' + st + ' by count</span></div>' +
      R.countMaps(sub.ps, kind, o.persp, o.maps) + (o.table === false ? '' : R.splitTable(R.countRows(sub.ps, !!o.full), ctx)) + '</div>';
  };


  /* ---------- percentile snapshot (player snapshot with ranks) ---------- */
  var popCache = null;
  function population(ctx, role) {
    var key = role + ctx.pitches.length; if (popCache && popCache.key === key) return popCache.rows;
    var rows = (role === 'bat' ? byPlayer(ctx.pitches.filter(function (p) { return p.bk; }), 'bk') : byPlayer(ctx.pitches.filter(function (p) { return p.pk; }), 'pk')).filter(function (r) { return r.n >= 60; }).map(function (r) { return { key: r.key, l: S.batLine(r.ps, lineOpt(ctx)), pl: role === 'pit' ? S.pitLine(r.ps) : null }; });
    popCache = { key: key, rows: rows }; return rows;
  }
  var PBAT = [['BA', function (l) { return l.BA; }, 0, f.r3], ['OBP', function (l) { return l.OBP; }, 0, f.r3], ['SLG', function (l) { return l.SLG; }, 0, f.r3], ['K%', function (l) { return l.Kp; }, 1, function (v) { return f.p(v, 0); }], ['BB%', function (l) { return l.BBp; }, 0, function (v) { return f.p(v, 0); }],
    ['Chase%', function (l) { return l.chase; }, 1, function (v) { return f.p(v, 0); }], ['Miss%', function (l) { return l.miss; }, 1, function (v) { return f.p(v, 0); }], ['Avg EV', function (l) { return l.ev; }, 0, function (v) { return f.n(v, 1); }], ['Hard-hit%', function (l) { return l.hhp; }, 0, function (v) { return f.p(v, 0); }]];
  var PPIT = [['K%', function (l, p) { return p.Kp; }, 0, function (v) { return f.p(v, 0); }], ['BB%', function (l, p) { return p.BBp; }, 1, function (v) { return f.p(v, 0); }], ['Miss%', function (l, p) { return p.miss; }, 0, function (v) { return f.p(v, 0); }], ['Strike%', function (l, p) { return p.strike; }, 0, function (v) { return f.p(v, 0); }], ['Zone%', function (l, p) { return p.zone; }, 0, function (v) { return f.p(v, 0); }],
    ['Velo', function (l, p) { return p.velo; }, 0, function (v) { return f.n(v, 1); }], ['BA against', function (l) { return l.BA; }, 1, f.r3], ['OPS against', function (l) { return l.OPS; }, 1, f.r3]];
  var pctCol = function (t) { return t >= .5 ? 'rgb(' + Math.round(lerpc(235, 205, (t - .5) * 2)) + ',' + Math.round(lerpc(235, 50, (t - .5) * 2)) + ',' + Math.round(lerpc(235, 50, (t - .5) * 2)) + ')' : 'rgb(' + Math.round(lerpc(235, 50, (.5 - t) * 2)) + ',' + Math.round(lerpc(235, 110, (.5 - t) * 2)) + ',' + Math.round(lerpc(235, 200, (.5 - t) * 2)) + ')'; };
  var lerpc = function (a, b, t) { return a + (b - a) * t; };
  R.percentCard = function (sub, ctx, role) {
    var pop = population(ctx, role), specs = role === 'bat' ? PBAT : PPIT, l = S.batLine(sub.ps, lineOpt(ctx)), pl = role === 'pit' ? S.pitLine(sub.ps) : null;
    var rows = specs.map(function (sp) {
      var v = sp[1](l, pl); if (v == null || isNaN(v)) return '';
      var vals = pop.map(function (r) { return sp[1](r.l, r.pl); }).filter(function (x) { return x != null && !isNaN(x); }); if (vals.length < 5) return '';
      var below = vals.filter(function (x) { return x < v; }).length + vals.filter(function (x) { return x === v; }).length / 2, pct = below / vals.length; if (sp[2]) pct = 1 - pct;
      var pc = Math.max(1, Math.min(99, Math.round(pct * 100)));
      return '<div class="pcr"><span class="pcl">' + esc(sp[0]) + '</span><span class="pcb"><i style="width:' + pc + '%;background:' + pctCol(pc / 100) + '"></i><b style="left:' + pc + '%;background:' + pctCol(pc / 100) + '">' + pc + '</b></span><span class="pcv">' + sp[3](v) + '</span></div>';
    }).join('');
    return '<div class="pcard"><div class="th"><b>' + esc(sub.name) + '</b> <span class="hd">(' + hand(sub.hand) + ')</span> <span class="sub">' + sub.n + ' pitches · percentile vs all ' + (role === 'bat' ? 'hitters' : 'pitchers') + ' in the database (60+ pitches)</span></div>' + (rows || '<div class="mempty">Not enough players in the database to rank yet.</div>') + '</div>';
  };
  /* ---------- pitch-type grid: for each type, where it was thrown, swung at, missed and chased ---------- */
  R.typeGrid = function (sub, o) {
    var ps = sub.ps, g = S.group(ps, function (p) { return p.type; }), types = g.keys.filter(function (t) { return g.map[t].length >= (+o.minType || 8); }).sort(function (a, b) { return g.map[b].length - g.map[a].length; }).slice(0, +o.types || 4);
    if (!types.length) return '';
    var h = sub.hand && String(sub.hand).toUpperCase()[0], role = o.who, hh = role === 'batter' ? hand(sub.hand) : null;
    var cols = role === 'batter' ? [['Location', function (a) { return a; }], ['Swings', S.swing], ['Misses', S.whiff], ['Chase', function (p) { return S.swing(p) && S.hasLoc(p) && !S.inZone(p); }]] : [['Location', function (a) { return a; }], ['Strikes', function (p) { return p.call === 'StrikeCalled' || S.swing(p); }], ['Misses', S.whiff], ['Balls in play', function (p) { return p.call === 'InPlay'; }]];
    var out = '<div class="tgrid"><div class="th"><b>' + esc(sub.name) + '</b> <span class="hd">(' + hand(sub.hand) + ')</span> <span class="sub">' + sub.n + ' pitches by pitch type</span></div><div class="tgh">' + '<span></span>' + cols.map(function (c) { return '<b>' + c[0] + '</b>'; }).join('') + '</div>';
    types.forEach(function (t) {
      var a = g.map[t]; out += '<div class="tgr"><span class="tgn"><i style="background:' + V.tcol(t) + '"></i>' + esc(t) + '<small>' + a.length + '</small></span>' + cols.map(function (c, i) { return '<div>' + V.dots(i ? a.filter(c[1]) : a, { hand: hh === 'S' ? null : hh, legend: false, persp: o.persp }) + '</div>'; }).join('') + '</div>';
    });
    return out + '</div>';
  };

  /* ---------- the module registry ---------- */
  var HANDSEL = { k: 'hand', label: 'Hand', type: 'select', choices: ['all', 'R', 'L'], def: 'all' };
  var TOP = function (d) { return { k: 'top', label: 'How many', type: 'number', def: d }; };
  var MINN = function (d) { return { k: 'minN', label: 'Min pitches', type: 'number', def: d }; };
  var NAMES = { k: 'names', label: 'Only these players (optional, comma separated)', type: 'text', def: '' };
  R.MODULES = {
    title: { label: 'Title block', desc: 'Logo, opponent, date and a subtitle.', opts: [{ k: 'sub', label: 'Subtitle', type: 'text', def: 'Pre-series scouting report' }], render: function (ctx, o) {
      return '<div class="mtitle"><img src="logo.jpg" alt=""><div><h1>' + esc(ctx.opp || 'Scouting report') + '</h1><div class="sub">' + esc(o.sub || '') + (ctx.date ? ' · ' + esc(ctx.date) : '') + '</div></div></div>'; } },
    snapshot: { label: 'Team snapshot', desc: 'Team batting and pitching tiles from TrackMan, plus the opponent’s record against us from box scores.', opts: [], render: function (ctx) {
      var b = S.batLine(ctx.bats, lineOpt(ctx)), p = S.pitLine(ctx.pits), t = function (k, v) { return '<div class="t"><span>' + k + '</span><b>' + v + '</b></div>'; };
      return '<div class="tiles2"><div class="tg2"><h4>Offense (TrackMan)</h4>' + t('PA', b.PA) + t('BA', f.r3(b.BA)) + t('OPS', f.r3(b.OPS)) + t('K%', f.p(b.Kp, 0)) + t('BB%', f.p(b.BBp, 0)) + t('Miss%', f.p(b.miss, 0)) + t('Chase%', f.p(b.chase, 0)) + t('Avg EV', f.n(b.ev, 1)) + t('Hard-hit%', f.p(b.hhp, 0)) + '</div>' +
        '<div class="tg2"><h4>Pitching (TrackMan)</h4>' + t('Pitches', p.n) + t('Velo', f.n(p.velo, 1)) + t('Strike%', f.p(p.strike, 0)) + t('Zone%', f.p(p.zone, 0)) + t('K%', f.p(p.Kp, 0)) + t('BB%', f.p(p.BBp, 0)) + t('Miss%', f.p(p.miss, 0)) + t('BA against', f.r3(p.BA)) + t('OPS against', f.r3(p.OPS)) + '</div></div>'; } },
    lineup: { label: 'Lineup table', desc: 'Every hitter, sorted by pitches seen, with the main rates.', opts: [MINN(20), TOP(14)], render: function (ctx, o) {
      var rows = pickSubjects(R.batters(ctx), o); if (!rows.length) return empty('No TrackMan hitters for this opponent yet.'); var base = S.batLine(ctx.bats, lineOpt(ctx));
      var cols = [['PA', function (l) { return l.PA; }], ['BA', function (l) { return f.r3(l.BA); }, 'BA', .08, 0], ['OBP', function (l) { return f.r3(l.OBP); }, 'OBP', .08, 0], ['SLG', function (l) { return f.r3(l.SLG); }, 'SLG', .12, 0], ['OPS', function (l) { return f.r3(l.OPS); }, 'OPS', .25, 0], ['K%', function (l) { return f.p(l.Kp, 0); }, 'Kp', .1, 1], ['BB%', function (l) { return f.p(l.BBp, 0); }, 'BBp', .06, 0], ['Miss%', function (l) { return f.p(l.miss, 0); }, 'miss', .08, 1], ['Chase%', function (l) { return f.p(l.chase, 0); }, 'chase', .08, 1], ['Avg EV', function (l) { return f.n(l.ev, 1); }, 'ev', 6, 0], ['Hard%', function (l) { return f.p(l.hhp, 0); }, 'hhp', .12, 0], ['GB%', function (l) { return f.p(l.gbp, 0); }, 'gbp', .12, 1]];
      if (ctx.xslg) cols.push(['xSLG', function (l) { return f.r3(l.xSLG == null ? null : l.xSLG / 4); }, 'xSLGn', .08, 0]);
      return '<table class="rt lineup"><thead><tr><th>Hitter</th><th>B</th>' + cols.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
        var l = S.batLine(r.ps, lineOpt(ctx)); if (l.xSLG != null) l.xSLGn = l.xSLG / 4; return '<tr><th>' + esc(r.name) + '</th><td>' + hand(r.hand) + '</td>' + cols.map(function (c) { var bg = c[2] && l.PA >= 5 ? V.tint(l[c[2]], base[c[2]] == null && c[2] === 'xSLGn' ? (base.xSLG || 0) / 4 : base[c[2]], c[3], !!c[4]) : ''; return '<td' + (bg ? ' style="background:' + bg + '"' : '') + '>' + c[1](l) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table><div class="sub">Red = strength for the hitter, blue = weakness, compared with the team average.</div>'; } },
    batters: { label: 'Batter cards (TruMedia rows)', desc: 'One row per hitter: spray chart, 5×5 zone grid, miss-rate and chase-rate heat maps, and results by pitch type.', opts: [TOP(9), MINN(25), HANDSEL, { k: 'grid', label: 'Zone grid shows', type: 'select', choices: ['slg', 'ba', 'miss', 'swing'], def: 'slg' }, { k: 'minType', label: 'Min pitches per type row', type: 'number', def: 6 }, { k: 'perPage', label: 'Force a new page every N hitters (0 = fill pages)', type: 'number', def: 0 }, NAMES], render: function (ctx, o) {
      var rows = pickSubjects(R.batters(ctx), o); if (!rows.length) return empty('No TrackMan hitters for this opponent yet.');
      var per = Math.max(0, +o.perPage || 0), out = ''; rows.forEach(function (b, i) { if (per && i && i % per === 0) out += '<div class="pbreak"></div>'; out += R.batterRow(b, ctx, o); }); return out; } },
    pitchers: { label: 'Pitcher cards', desc: 'Pitch mix, velocity, spin, movement, location and results for each pitcher.', opts: [TOP(4), MINN(40), { k: 'perPage', label: 'Force a new page every N pitchers (0 = fill pages)', type: 'number', def: 0 }, NAMES], render: function (ctx, o) {
      var rows = pickSubjects(R.pitchers(ctx), o); if (!rows.length) return empty('No TrackMan pitchers for this opponent yet.');
      var per = Math.max(0, +o.perPage || 0), out = ''; rows.forEach(function (b, i) { if (per && i && i % per === 0) out += '<div class="pbreak"></div>'; out += R.pitcherCard(b, ctx, o); }); return out; } },
    tendencies: { label: 'Pitch-calling tendencies', desc: 'Pitcher by pitcher: what they throw in every count and after each kind of previous pitch.', opts: [TOP(4), MINN(60), { k: 'vs', label: 'Versus batter side', type: 'select', choices: ['all', 'R', 'L'], def: 'all' }, NAMES], render: function (ctx, o) {
      var rows = pickSubjects(R.pitchers(ctx), o), out = rows.map(function (p) { return R.tendencies(p, ctx, o); }).join(''); return out || empty('No pitcher has enough pitches yet for tendencies.'); } },
    alignment: { label: 'Defensive alignment', desc: 'Where each hitter’s ground balls and air balls land, with suggested fielder positions from clustering.', opts: [TOP(6), MINN(30), HANDSEL, { k: 'team', label: 'Include whole-team chart', type: 'check', def: true }, NAMES], render: function (ctx, o) {
      var rows = pickSubjects(R.batters(ctx), o), out = '';
      var one = function (nm, ps) { var al = S.alignment(ps); return '<div class="alg"><div class="th"><b>' + esc(nm) + '</b>' + (al.enough ? '' : ' <span class="warn">few batted balls</span>') + '</div>' + V.align(al) + '</div>'; };
      if (o.team) out += one('Team', ctx.bats); rows.forEach(function (r) { out += one(r.name + ' (' + hand(r.hand) + ')', r.ps); }); return '<div class="algrid">' + out + '</div>' + '<div class="sub">Markers are k-means centers of the hitter’s batted balls (infielders from ground balls, outfielders from air balls). Treat as a starting point, especially under 15 batted balls.</div>'; } },
    attack: { label: 'Attack zones', desc: 'Where to attack and what to avoid on a 5×5 zone grid (red = strength, blue = weakness).', opts: [{ k: 'who', label: 'Study their', type: 'select', choices: ['batter', 'pitcher'], def: 'batter' }, TOP(5), MINN(40), NAMES], render: function (ctx, o) {
      var list = o.who === 'pitcher' ? R.pitchers(ctx) : R.batters(ctx), rows = pickSubjects(list, o), out = rows.map(function (r) { return R.attack(r, ctx, o, o.who); }).join(''); return out || empty('Not enough located pitches yet for attack zones.'); } },
    model: { label: 'Model leaderboard', desc: 'Hitters ranked by a saved model (xSLG, xBA) next to their actual results.', opts: [MINN(30), TOP(12)], render: function (ctx, o) {
      if (!ctx.xslg && !ctx.xba) return empty('No saved model yet. Build one on the Models page and it will appear here.');
      var rows = pickSubjects(R.batters(ctx), o).map(function (r) { var l = S.batLine(r.ps, lineOpt(ctx)); return { r: r, l: l }; }).filter(function (x) { return x.l.bip >= 4; });
      rows.sort(function (a, b) { return (b.l.xSLG || 0) - (a.l.xSLG || 0); });
      return '<table class="rt lineup"><thead><tr><th>Hitter</th><th>BIP</th><th>Avg EV</th><th>SLG</th><th>xSLG (on BIP, per base)</th>' + (ctx.xba ? '<th>BA</th><th>xBA</th>' : '') + '</tr></thead><tbody>' + rows.map(function (x) {
        return '<tr><th>' + esc(x.r.name) + '</th><td>' + x.l.bip + '</td><td>' + f.n(x.l.ev, 1) + '</td><td>' + f.r3(x.l.SLG) + '</td><td>' + f.r3(x.l.xSLG == null ? null : x.l.xSLG / 4) + '</td>' + (ctx.xba ? '<td>' + f.r3(x.l.BA) + '</td><td>' + f.r3(x.l.xBA) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table><div class="sub">xSLG here is expected total bases ÷ 4 on balls in play, so it reads like a rate; compare players with the same BIP counts.</div>'; } },
    counts: { label: 'Count-by-count', desc: 'A heat map for each of the 12 counts plus a split table (hitter counts, pitcher counts, strikes, balls). Pick a stat and whether to study their hitters or their pitchers.', opts: [{ k: 'who', label: 'Study their', type: 'select', choices: ['batter', 'pitcher'], def: 'batter' }, { k: 'stat', label: 'Heat map stat', type: 'select', choices: ['slg', 'ba', 'miss', 'chase', 'swing', 'loc'], def: 'slg' }, { k: 'persp', label: 'Perspective', type: 'select', choices: ['pitcher', 'catcher'], def: 'pitcher' }, { k: 'maps', label: 'Heat maps', type: 'select', choices: ['auto', '12 counts', '4 groups'], def: 'auto' }, TOP(3), MINN(40), HANDSEL, { k: 'full', label: 'Add a row for each of the 12 counts', type: 'check', def: false }, NAMES], render: function (ctx, o) {
      var list = o.who === 'pitcher' ? R.pitchers(ctx) : R.batters(ctx), rows = pickSubjects(list, o); return rows.map(function (r) { return R.countBlock(r, ctx, o, o.who === 'pitcher' ? 'pitcher' : 'batter'); }).join('') || empty('Not enough pitches yet for count-by-count maps.'); } },
    percentiles: { label: 'Percentile snapshot', desc: 'Savant-style percentile bars for each player against every player in the database.', opts: [{ k: 'who', label: 'Study their', type: 'select', choices: ['batter', 'pitcher'], def: 'batter' }, TOP(6), MINN(40), NAMES], render: function (ctx, o) {
      var list = o.who === 'pitcher' ? R.pitchers(ctx) : R.batters(ctx), rows = pickSubjects(list, o); return '<div class="pcgrid">' + rows.map(function (r) { return R.percentCard(r, ctx, o.who === 'pitcher' ? 'pit' : 'bat'); }).join('') + '</div>' || empty('No players yet.'); } },
    typegrid: { label: 'Pitch-type maps', desc: 'For each hitter or pitcher: where each pitch type was thrown, swung at, missed and chased (or put in play), shown as dots.', opts: [{ k: 'who', label: 'Study their', type: 'select', choices: ['batter', 'pitcher'], def: 'batter' }, { k: 'types', label: 'Pitch types per player', type: 'number', def: 4 }, { k: 'minType', label: 'Min pitches per type', type: 'number', def: 8 }, { k: 'persp', label: 'Perspective', type: 'select', choices: ['pitcher', 'catcher'], def: 'pitcher' }, TOP(3), MINN(60), NAMES], render: function (ctx, o) {
      var list = o.who === 'pitcher' ? R.pitchers(ctx) : R.batters(ctx), rows = pickSubjects(list, o); return rows.map(function (r) { return R.typeGrid(r, o); }).join('') || empty('Not enough pitches by type yet.'); } },
    notes: { label: 'Notes', desc: 'Free text for coaching notes, signs, tendencies seen on video.', opts: [{ k: 'heading', label: 'Heading', type: 'text', def: 'Notes' }, { k: 'text', label: 'Text', type: 'area', def: '' }], render: function (ctx, o) {
      return '<div class="mnotes"><h4>' + esc(o.heading || 'Notes') + '</h4><div class="ntext">' + (esc(o.text || '').replace(/\n/g, '<br>') || '<span class="mut">(empty)</span>') + '</div></div>'; } },
    mix: { label: 'Optimal pitch mix', desc: 'For each pitcher: how often each pitch is thrown by count, next to the usage that would have worked best (run values, shrunk toward the pitcher’s average).', opts: [TOP(4), MINN(80), { k: 'vs', label: 'Versus batter side', type: 'select', choices: ['all', 'R', 'L'], def: 'all' }, { k: 'tau', label: 'Aggressiveness (lower = bolder shift)', type: 'number', def: 0.03 }, NAMES], render: function (ctx, o) {
      var rows = pickSubjects(R.pitchers(ctx), o), out = rows.map(function (p) { return R.mix(p, o); }).join(''); return (out ? out + '<div class="sub">' + R.mixNote + '</div>' : '') || empty('No pitcher has enough pitches yet for a pitch-mix recommendation.'); } }
  };
  R.mixNote = 'Actual usage → suggested usage. ▲ throw more, ▼ throw less (5+ points). Gain = estimated runs saved per 100 pitches if usage matched the suggestion. Built from standard run values; shrunk toward each pitcher’s average, so small samples move little. A guide for planning, not a rule.';
  R.defaultOpts = function (id) { var o = {}; (R.MODULES[id].opts || []).forEach(function (d) { o[d.k] = d.def; }); return o; };
  R.render = function (cfgList, ctx) {
    return cfgList.filter(function (m) { return m.on !== false && R.MODULES[m.id]; }).map(function (m, i) {
      var mod = R.MODULES[m.id], o = Object.assign(R.defaultOpts(m.id), m.opts || {}), head = m.id === 'title' ? '' : '<h3 class="mh">' + esc(m.heading || mod.label) + '</h3>';
      var html; try { html = mod.render(ctx, o); } catch (e) { html = empty('This section could not be built: ' + e.message); }
      return '<section class="rmod' + (m.pb ? ' pbefore' : '') + '" data-mod="' + i + '">' + head + html + '</section>';
    }).join('');
  };
  R.TEMPLATES = {
    offense: { name: 'Offense prep (their pitchers)', mods: [{ id: 'title', opts: { sub: 'Offense prep: their pitching staff' } }, { id: 'snapshot' }, { id: 'pitchers', opts: { top: 4 } }, { id: 'tendencies', pb: true, opts: { top: 4 } }, { id: 'mix', pb: true, opts: { top: 4 } }, { id: 'counts', pb: true, opts: { who: 'pitcher', top: 3 } }, { id: 'attack', pb: true, opts: { who: 'pitcher', top: 4 } }, { id: 'notes', opts: { heading: 'Game plan notes' } }] },
    defense: { name: 'Pitching & defense prep (their hitters)', mods: [{ id: 'title', opts: { sub: 'Pitching and defense prep: their lineup' } }, { id: 'snapshot' }, { id: 'lineup' }, { id: 'batters', opts: { top: 9 } }, { id: 'counts', pb: true, opts: { who: 'batter', top: 4 } }, { id: 'alignment', pb: true, opts: { top: 6 } }, { id: 'attack', pb: true, opts: { who: 'batter', top: 6 } }, { id: 'model' }, { id: 'mix' }, { id: 'notes', opts: { heading: 'Pitching plan notes' } }] },
    full: { name: 'Full series report', mods: [{ id: 'title' }, { id: 'snapshot' }, { id: 'lineup' }, { id: 'batters', pb: true, opts: { top: 9 } }, { id: 'pitchers', pb: true }, { id: 'tendencies', pb: true }, { id: 'mix', pb: true }, { id: 'counts', pb: true }, { id: 'alignment', pb: true }, { id: 'attack', pb: true }, { id: 'model' }, { id: 'notes' }] }
  };
})();
