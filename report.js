/* Scouting report modules (shared by the scouting builder and the player pages). Each module renders HTML from a context:
   ctx = { opp, pitches (all TrackMan pitches in scope), bats: pitches seen by the opponent's batters, pits: pitches thrown by the opponent's pitchers,
           games (box scores), models {id: model}, xslg (default model), title, date } */
(function () {
  var SE = window.SE = window.SE || {}, S = SE.S, V = SE.V, esc = SE.esc, f = SE.fmt, R = SE.R = {};
  var tn = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };

  R.teams = function (pitches) { var m = {}; pitches.forEach(function (p) { [p.pt, p.bt].forEach(function (t) { if (t && !SE.isOurs(t)) m[t] = (m[t] || 0) + 1; }); }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }); };
  R.context = function (data, opp, opts) {
    opts = opts || {}; var from = opts.from || '', to = opts.to || '9999', pp = data.pitches.filter(function (p) { return p.date >= from && p.date <= to; });
    var team = opp ? tn(opp) : null, models = opts.models || {};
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
    notes: { label: 'Notes', desc: 'Free text for coaching notes, signs, tendencies seen on video.', opts: [{ k: 'heading', label: 'Heading', type: 'text', def: 'Notes' }, { k: 'text', label: 'Text', type: 'area', def: '' }], render: function (ctx, o) {
      return '<div class="mnotes"><h4>' + esc(o.heading || 'Notes') + '</h4><div class="ntext">' + (esc(o.text || '').replace(/\n/g, '<br>') || '<span class="mut">(empty)</span>') + '</div></div>'; } },
    mix: { label: 'Optimal pitch mix (coming)', desc: 'Reserved for the optimal pitch mix model we will build together.', opts: [], render: function () { return empty('Optimal pitch mix model: not built yet. This slot will hold it.'); } }
  };
  R.defaultOpts = function (id) { var o = {}; (R.MODULES[id].opts || []).forEach(function (d) { o[d.k] = d.def; }); return o; };
  R.render = function (cfgList, ctx) {
    return cfgList.filter(function (m) { return m.on !== false && R.MODULES[m.id]; }).map(function (m, i) {
      var mod = R.MODULES[m.id], o = Object.assign(R.defaultOpts(m.id), m.opts || {}), head = m.id === 'title' ? '' : '<h3 class="mh">' + esc(m.heading || mod.label) + '</h3>';
      var html; try { html = mod.render(ctx, o); } catch (e) { html = empty('This section could not be built: ' + e.message); }
      return '<section class="rmod' + (m.pb ? ' pbefore' : '') + '" data-mod="' + i + '">' + head + html + '</section>';
    }).join('');
  };
  R.TEMPLATES = {
    offense: { name: 'Offense prep (their pitchers)', mods: [{ id: 'title', opts: { sub: 'Offense prep: their pitching staff' } }, { id: 'snapshot' }, { id: 'pitchers', opts: { top: 4 } }, { id: 'tendencies', pb: true, opts: { top: 4 } }, { id: 'attack', pb: true, opts: { who: 'pitcher', top: 4 } }, { id: 'notes', opts: { heading: 'Game plan notes' } }] },
    defense: { name: 'Pitching & defense prep (their hitters)', mods: [{ id: 'title', opts: { sub: 'Pitching and defense prep: their lineup' } }, { id: 'snapshot' }, { id: 'lineup' }, { id: 'batters', opts: { top: 9 } }, { id: 'alignment', pb: true, opts: { top: 6 } }, { id: 'attack', pb: true, opts: { who: 'batter', top: 6 } }, { id: 'model' }, { id: 'mix' }, { id: 'notes', opts: { heading: 'Pitching plan notes' } }] },
    full: { name: 'Full series report', mods: [{ id: 'title' }, { id: 'snapshot' }, { id: 'lineup' }, { id: 'batters', pb: true, opts: { top: 9 } }, { id: 'pitchers', pb: true }, { id: 'tendencies', pb: true }, { id: 'alignment', pb: true }, { id: 'attack', pb: true }, { id: 'model' }, { id: 'notes' }] }
  };
})();
