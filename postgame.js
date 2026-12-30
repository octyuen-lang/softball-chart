/* Post-game reports: game context, TruMedia-style modules (game replay compare, pitcher and hitter post-game cards) and templates.
   Loaded by post.html and scout.html; registers R.PMODULES / R.PTEMPLATES (the builder swaps them in when MODE is 'post'). */
(function () {
  var SE = window.SE = window.SE || {}, S = SE.S, V = SE.V, R = SE.R, esc = SE.esc, f = SE.fmt;
  if (!R) return;
  var tn = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var side = function (v) { var h = String(v || '').toUpperCase()[0]; return h === 'R' || h === 'L' ? h : '?'; };
  var empty = function (m) { return '<div class="mempty">' + esc(m) + '</div>'; };
  var jersey = function (name) { if (!window.ROSTER) return ''; var k = SE.nameKey(name, 'Cal'), r = ROSTER.filter(function (x) { return SE.nameKey(x.name, 'Cal') === k; })[0]; return r ? r.num : ''; };
  var pct0 = function (v) { return f.p(v, 0); }, pct1 = function (v) { return f.p(v, 1); }, n0 = function (v) { return v == null || isNaN(v) ? '–' : String(Math.round(v)); }, n1 = function (v) { return f.n(v, 1); };
  var short = function (t) { return V.shortType(t); };

  /* ---------- games in the database ---------- */
  R.games = function (data, pitches) {
    var m = {}, order = [];
    (pitches || data.pitches).forEach(function (p) {
      var g = m[p.gid]; if (!g) { g = m[p.gid] = { gid: p.gid, date: p.date, src: p.src, n: 0, opp: '', ours: 0 }; order.push(p.gid); }
      g.n++; if (p.ours_p || p.ours_b) g.ours++;
      if (!g.opp) { if (!p.ours_p && p.pt) g.opp = p.pt; else if (!p.ours_b && p.bt) g.opp = p.bt; }
    });
    return order.map(function (k) { return m[k]; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.gid < b.gid ? 1 : -1); });
  };
  R.gameLabel = function (g) { return f.date(g.date) + ' · Cal vs ' + (g.opp || '?') + ' (' + (g.src === 'chart' ? 'charted' : 'TrackMan') + ', ' + g.n + ' pitches)'; };

  /* ---------- context for one game ---------- */
  R.postContext = function (data, gid, opts) {
    opts = opts || {}; var src = opts.src || 'all';
    var all = (opts.sessions ? data.all : data.pitches).filter(function (p) { return src === 'all' || p.src === src; });
    var gl = R.games(data, all), game = gl.filter(function (g) { return g.gid === gid; })[0] || gl[0];
    if (!game) return { mode: 'post', empty: true, games: data.games, models: opts.models || {}, cal: { bats: [], pits: [] }, them: { bats: [], pits: [] }, bats: [], pits: [], pitches: [], season: [] };
    var g = R.applyFilters(all.filter(function (p) { return p.gid === game.gid; }), opts.filters), opp = game.opp || 'Opponent';
    var cal = { bats: g.filter(function (p) { return p.ours_b; }), pits: g.filter(function (p) { return p.ours_p; }) };
    var them = { bats: g.filter(function (p) { return !p.ours_b && p.bt; }), pits: g.filter(function (p) { return !p.ours_p && p.pt; }) };
    var box = (data.games || []).filter(function (b) { return b.date === game.date && (tn(b.opp).indexOf(tn(opp)) >= 0 || tn(opp).indexOf(tn(b.opp)) >= 0); })[0] || (data.games || []).filter(function (b) { return b.date === game.date; })[0] || null;
    var focus = opts.focus === 'theirs' ? 'theirs' : 'ours', models = opts.models || {}, xs = Object.keys(models).map(function (k) { return models[k]; }), pick = function (t) { return xs.filter(function (m) { return m.target === t && m.input !== 'loc'; })[0]; };
    return { mode: 'post', gid: game.gid, game: game, date: game.date, opp: opp, pitches: g, season: all, games: data.games, box: box, cal: cal, them: them, focus: focus,
      bats: focus === 'ours' ? cal.bats : them.bats, pits: focus === 'ours' ? cal.pits : them.pits, models: models, xslg: pick('tb'), xba: pick('hit'), title: opts.title || '' };
  };

  /* ---------- metrics ---------- */
  function hitM(ps) {
    var l = S.batLine(ps, {}), gb = 0, ld = 0, fb = 0, mx = null; ps.filter(S.bip).forEach(function (p) { var t = S.bbType(p); if (t === 'GB') gb++; else if (t === 'LD') ld++; else if (t) fb++; if (p.ev != null && (mx == null || p.ev > mx)) mx = p.ev; });
    var ty = gb + ld + fb, fp = ps.filter(function (p) { return p.b === 0 && p.s === 0; });
    return { H: l.H, XBH: l['2B'] + l['3B'] + l.HR, hh: l.hhp, sw: l.swp, swn: l.sw, miss: l.miss, missn: l.wh, izw: l.zmiss, chase: l.chase, fps: fp.length ? fp.filter(S.swing).length / fp.length : null, gb: ty ? gb / ty : null, fb: ty ? fb / ty : null, ld: ty ? ld / ty : null, n: ps.length, mx: mx, l: l };
  }
  function pitM(ps) {
    var l = S.batLine(ps, {}), loc = ps.filter(S.hasLoc), fp = ps.filter(function (p) { return p.b === 0 && p.s === 0; }), strike = function (p) { return p.call === 'StrikeCalled' || S.swing(p); };
    return { P: ps.length, BF: l.PA, K: l.K, BB: l.BB, HBP: l.HBP, strike: ps.length ? ps.filter(strike).length / ps.length : null, fps: fp.length ? fp.filter(strike).length / fp.length : null, zone: loc.length ? loc.filter(function (p) { return S.inZone(p); }).length / loc.length : null, miss: l.miss, chase: l.chase, n: ps.length };
  }
  // per-game average of a metric over the games where a team appears in the database
  function teamAvg(ctx, who, kind) {
    var by = S.group(ctx.season, function (p) { return p.gid; }), acc = {}, cnt = {};
    by.keys.forEach(function (k) {
      var a = by.map[k], ps = kind === 'hit' ? a.filter(function (p) { return who === 'cal' ? p.ours_b : (!p.ours_b && tn(p.bt) === tn(ctx.opp)); }) : a.filter(function (p) { return who === 'cal' ? p.ours_p : (!p.ours_p && tn(p.pt) === tn(ctx.opp)); });
      if (ps.length < 10) return; var m = kind === 'hit' ? hitM(ps) : pitM(ps);
      Object.keys(m).forEach(function (q) { if (typeof m[q] === 'number' && !isNaN(m[q])) { acc[q] = (acc[q] || 0) + m[q]; cnt[q] = (cnt[q] || 0) + 1; } });
    });
    var out = {}; Object.keys(acc).forEach(function (q) { out[q] = acc[q] / cnt[q]; }); return out;
  }
  var HROWS = [['H', 'H', n0, 1], ['XBH', 'XBH', n0, 1], ['hh', 'HardHit%', pct0, 1], ['sw', 'Swing%', pct1, 0], ['swn', 'Swing#', n0, 0], ['miss', 'Miss%', pct1, -1], ['missn', 'Miss#', n0, -1], ['izw', 'InZoneWhiff%', pct1, -1], ['chase', 'Chase%', pct1, -1], ['fps', 'FPSwing%', pct1, 0], ['gb', 'Ground%', pct1, -1], ['fb', 'Fly%', pct1, 1], ['ld', 'Line%', pct1, 1]];
  var PROWS = [['P', 'P', n0, 0], ['BF', 'BF', n0, 0], ['K', 'K', n0, 1], ['BB', 'BB', n0, -1], ['HBP', 'HBP', n0, -1], ['strike', 'Strike%', pct1, 1], ['fps', 'FPStk%', pct1, 1], ['zone', 'InZone%', pct1, 1], ['miss', 'Miss% induced', pct1, 1], ['chase', 'Chase% induced', pct1, 1]];
  function compareTable(title, rows, mc, mo, ac, ao, ctx) {
    var h = '<div class="pg-card"><div class="pg-h">' + title + '</div><table class="pgt"><thead><tr><th colspan="2">Cal</th><th></th><th colspan="2">' + esc(ctx.opp) + '</th></tr><tr class="sub2"><th>Avg</th><th>Game</th><th></th><th>Game</th><th>Avg</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var c = mc[r[0]], o = mo[r[0]], dir = r[3], cw = '', ow = '';
      if (dir && c != null && o != null && c !== o) { var calBetter = dir > 0 ? c > o : c < o; if (calBetter) cw = ' win'; else ow = ' win'; }
      h += '<tr><td class="avg">' + (ac[r[0]] == null ? '–' : r[2](ac[r[0]])) + '</td><td class="v' + cw + '">' + (c == null ? '–' : r[2](c)) + '</td><th>' + r[1] + '</th><td class="v' + ow + '">' + (o == null ? '–' : r[2](o)) + '</td><td class="avg">' + (ao[r[0]] == null ? '–' : r[2](ao[r[0]])) + '</td></tr>';
    });
    return h + '</tbody></table><div class="pg-foot">Avg = per-game average in the database. Dot = better side.</div></div>';
  }
  var TYPE_ORDER = ['Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball', 'Other'];
  function typeRows(ps) { var g = S.group(ps, function (p) { return p.type || 'Other'; }); return g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).map(function (t) { return [t, g.map[t]]; }); }
  function typeStats(a) { var loc = a.filter(S.hasLoc), sw = a.filter(S.swing), oz = loc.filter(function (p) { return !S.inZone(p); }); return { n: a.length, strike: a.length ? a.filter(function (p) { return p.call === 'StrikeCalled' || S.swing(p); }).length / a.length : null, zone: loc.length ? (loc.length - oz.length) / loc.length : null, chase: oz.length ? oz.filter(S.swing).length / oz.length : null, miss: sw.length ? sw.filter(S.whiff).length / sw.length : null, whiff: sw.length ? sw.filter(S.whiff).length / sw.length : null }; }
  var tint = function (v, hi, lo, invert) { if (v == null) return ''; var up = v >= hi, dn = v <= lo; if (!up && !dn) return ''; var good = invert ? dn : up; return ' style="background:' + (good ? 'rgba(46,110,200,.22)' : 'rgba(214,56,56,.22)') + '"'; };

  function usageCard(name, ps, ctx, who) {
    if (!ps.length) return '<div class="pg-card"><div class="pg-h">' + esc(name) + ' (P)</div>' + empty('No pitches recorded for this team.') + '</div>';
    var rows = typeRows(ps), tot = ps.length, avgPs = ctx.season.filter(function (p) { return who === 'cal' ? p.ours_p : (!p.ours_p && tn(p.pt) === tn(ctx.opp)); }), av = typeStats(avgPs), games = Math.max(1, S.group(avgPs, function (p) { return p.gid; }).keys.length);
    var h = '<div class="pg-card"><div class="pg-h">' + esc(name) + ' (P)</div><div class="pg-split"><table class="pgt"><thead><tr><th></th><th>Usage</th><th>P</th><th>Strike</th><th>Zone</th><th>Chase</th><th>Miss</th></tr></thead><tbody>';
    rows.forEach(function (r) { var s = typeStats(r[1]); h += '<tr><th><i class="dot" style="background:' + V.tcol(r[0]) + '"></i>' + esc(short(r[0])) + '</th><td>' + pct1(r[1].length / tot) + '</td><td>' + r[1].length + '</td><td>' + pct1(s.strike) + '</td><td>' + pct1(s.zone) + '</td><td>' + pct1(s.chase) + '</td><td>' + pct1(s.miss) + '</td></tr>'; });
    var s0 = typeStats(ps); h += '<tr class="tot"><th>Total</th><td>100%</td><td>' + tot + '</td><td>' + pct1(s0.strike) + '</td><td>' + pct1(s0.zone) + '</td><td>' + pct1(s0.chase) + '</td><td>' + pct1(s0.miss) + '</td></tr>';
    h += '<tr class="avg"><th>Season avg</th><td></td><td>' + n1(avgPs.length / games) + '</td><td>' + pct1(av.strike) + '</td><td>' + pct1(av.zone) + '</td><td>' + pct1(av.chase) + '</td><td>' + pct1(av.miss) + '</td></tr></tbody></table>';
    var mini = function (sd, label) { var a = ps.filter(function (p) { return side(p.bs) === sd; }), t = a.length || 1, h2 = '<table class="pgt mini"><thead><tr><th>' + label + '</th><th>Usage</th></tr></thead><tbody>'; rows.forEach(function (r) { var c = a.filter(function (p) { return (p.type || 'Other') === r[0]; }).length; h2 += '<tr><th>' + esc(short(r[0])) + '</th><td>' + (a.length ? pct1(c / t) : '–') + '</td></tr>'; }); return h2 + '<tr class="tot"><th>Total</th><td>' + (a.length ? '100%' : '–') + '</td></tr></tbody></table>'; };
    return h + '<div class="pg-minis">' + mini('L', 'vs LHH') + mini('R', 'vs RHH') + '</div></div></div>';
  }
  function topEV(ps) { return ps.filter(function (p) { return p.ev != null && p.call === 'InPlay'; }).sort(function (a, b) { return b.ev - a.ev; }).slice(0, 5); }

  /* ---------- pitcher / hitter subjects ---------- */
  function subjects(ctx, o, role) {
    var sd = o.side || 'focus', sides = sd === 'both' ? ['ours', 'theirs'] : [sd === 'focus' ? ctx.focus : sd], out = [];
    sides.forEach(function (sv) {
      var src = sv === 'ours' ? ctx.cal : ctx.them, ps = role === 'pit' ? src.pits : src.bats, by = S.group(ps, function (p) { return role === 'pit' ? p.pk : p.bk; });
      by.keys.forEach(function (k) { var a = by.map[k]; if (a.length >= (+o.minN || 1)) out.push({ key: k, ps: a, ours: sv === 'ours', name: SE.cleanName(role === 'pit' ? a[0].pit : a[0].bat), hand: role === 'pit' ? a[0].ph : a[0].bs, n: a.length }); });
    });
    if (o.names && o.names.trim()) { var w = o.names.split(/[,;\n]/).map(function (x) { return SE.nameKey(x); }).filter(Boolean); out = out.filter(function (x) { return w.indexOf(SE.nameKey(x.name)) >= 0; }); }
    out.sort(function (a, b) { return b.n - a.n; }); return out.slice(0, +o.top || 8);
  }
  var gameTag = function (ctx, ours) { var b = ctx.box; return f.date(ctx.date) + ' · ' + (ours ? 'vs ' + esc(ctx.opp) : 'for ' + esc(ctx.opp)) + (b && b.result ? ' · ' + b.result + ' ' + b.rs + '-' + b.ra : ''); };
  var hdr = function (sub, ctx, role) { var num = sub.ours ? jersey(sub.name) : '', hh = side(sub.hand); return '<div class="pg-top"><div class="pg-av">' + esc(sub.name.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('')) + '</div><div class="pg-nm"><b>' + (num ? '#' + esc(num) + ' ' : '') + esc(sub.name) + ' (' + hh + ')</b><span>' + (sub.ours ? 'California' : esc(ctx.opp)) + '</span></div><div class="pg-dt">' + gameTag(ctx, sub.ours) + '</div></div>'; };
  var T2 = function (n) { return '<div class="pg-card tight"><div class="pg-h">' + n[0] + '</div>' + n[1] + '</div>'; };

  function pitcherCard(sub, ctx) {
    var ps = sub.ps, rows = typeRows(ps), tot = ps.length, lo = function (a, k) { var v = a.map(function (p) { return p[k]; }).filter(function (x) { return x != null; }); return v.length ? v : null; };
    var rng = function (a) { var v = lo(a, 'spd'); return v ? Math.round(Math.min.apply(null, v)) + '–' + Math.round(Math.max.apply(null, v)) : '–'; }, av = function (a, k, d) { var v = lo(a, k); return v ? f.n(v.reduce(function (s, x) { return s + x; }, 0) / v.length, d) : '–'; };
    var ov = '<table class="pgt"><thead><tr><th></th><th>P%</th><th>P</th><th>Velo</th><th>IVB</th><th>HB</th><th>Spin</th><th>Ext</th></tr></thead><tbody><tr class="tot"><th>Total</th><td>100%</td><td>' + tot + '</td><td>' + rng(ps) + '</td><td>' + av(ps, 'ivb', 1) + '</td><td>' + av(ps, 'hb', 1) + '</td><td>' + av(ps, 'spin', 0) + '</td><td>' + av(ps, 'ext', 1) + '</td></tr>' +
      rows.map(function (r) { var a = r[1]; return '<tr><th><i class="dot" style="background:' + V.tcol(r[0]) + '"></i>' + esc(short(r[0])) + '</th><td>' + pct1(a.length / tot) + '</td><td>' + a.length + '</td><td>' + rng(a) + '</td><td>' + av(a, 'ivb', 1) + '</td><td>' + av(a, 'hb', 1) + '</td><td>' + av(a, 'spin', 0) + '</td><td>' + av(a, 'ext', 1) + '</td></tr>'; }).join('') + '</tbody></table>';
    var hasMove = ps.some(function (p) { return p.ivb != null && p.hb != null; });
    var splitTbl = function (title, a, cls) {
      var h = '<div class="pg-card tight"><div class="pg-h ' + cls + '">' + title + '</div><table class="pgt"><thead><tr><th></th><th>P%</th><th>P</th><th>Stk%</th><th>Whf%</th><th>Chs%</th></tr></thead><tbody>', t = typeStats(a);
      h += '<tr class="tot"><th>Total</th><td>' + (a.length ? '100%' : '–') + '</td><td>' + a.length + '</td><td' + tint(t.strike, .65, .4) + '>' + pct1(t.strike) + '</td><td' + tint(t.whiff, .3, -1) + '>' + pct1(t.whiff) + '</td><td' + tint(t.chase, .35, -1) + '>' + pct1(t.chase) + '</td></tr>';
      rows.forEach(function (r) { var b = a.filter(function (p) { return (p.type || 'Other') === r[0]; }), s = typeStats(b); h += '<tr><th>' + esc(short(r[0])) + '</th><td>' + (a.length ? pct1(b.length / a.length) : '–') + '</td><td>' + b.length + '</td><td' + tint(s.strike, .65, .4) + '>' + (b.length ? pct1(s.strike) : '–') + '</td><td' + tint(s.whiff, .3, -1) + '>' + (b.length ? pct1(s.whiff) : '–') + '</td><td' + tint(s.chase, .35, -1) + '>' + (b.length ? pct1(s.chase) : '–') + '</td></tr>'; });
      return h + '</tbody></table></div>';
    };
    var L = ps.filter(function (p) { return side(p.bs) === 'L'; }), Rr = ps.filter(function (p) { return side(p.bs) === 'R'; }), two = function (a) { return a.filter(function (p) { return p.s === 2; }); }, lt = function (a) { return a.filter(function (p) { return p.s < 2; }); };
    var types = rows.slice(0, +ctx._types || 3).map(function (r) { return r[0]; });
    var cols = [['&lt;2K vs LHH', lt(L), 'L'], ['2K vs LHH', two(L), 'L'], ['&lt;2K vs RHH', lt(Rr), 'R'], ['2K vs RHH', two(Rr), 'R']];
    var grid = '<div class="pg-locgrid"><div class="pg-lh"></div>' + cols.map(function (c, i) { return '<div class="pg-lh ' + (c[2] === 'L' ? 'l' : 'r') + '">' + c[0] + '</div>'; }).join('') + types.map(function (t) {
      return '<div class="pg-lt"><i style="background:' + V.tcol(t) + '"></i>' + esc(short(t)) + '</div>' + cols.map(function (c) { return '<div>' + V.dots(c[1].filter(function (p) { return (p.type || 'Other') === t; }), { hand: c[2], legend: false }) + '</div>'; }).join('');
    }).join('') + '</div>' + V.shapeLegend();
    return '<div class="pg-sheet">' + hdr(sub, ctx, 'pit') + '<div class="pg-row2"><div class="pg-card tight"><div class="pg-h">Movement (pitcher’s view)</div>' + (hasMove ? V.move(ps) : '<div class="mempty">No movement data in this game.</div>') + '</div><div class="pg-card tight"><div class="pg-h">Overall</div>' + ov + '</div></div>' +
      '<div class="pg-row4">' + splitTbl('vs LHH', L, 'l') + splitTbl('2 strikes vs LHH', two(L), 'l') + splitTbl('vs RHH', Rr, 'r') + splitTbl('2 strikes vs RHH', two(Rr), 'r') + '</div>' + grid + '</div>';
  }
  var resText = function (last) {
    if (!last) return '–'; var o = S.outcome(last), bt = { GB: 'Ground Ball', LD: 'Line Drive', FB: 'Fly Ball', PU: 'Pop Up' }[S.bbType(last)] || '';
    if (o === 'K') return last.call === 'StrikeSwinging' ? 'Strikeout swinging' : 'Strikeout looking'; if (o === 'BB') return 'Walk'; if (o === 'HBP') return 'Hit by pitch';
    var nm = { '1B': 'Single', '2B': 'Double', '3B': 'Triple', HR: 'Home run', OUT: 'Out', ERR: 'Reached on error', SAC: 'Sacrifice' }[o]; if (last.res === 'FieldersChoice') nm = "Fielder's choice";
    return o ? nm + (bt && o !== 'HR' ? ' on a ' + bt : '') : 'In progress';
  };
  function hitterCard(sub, ctx) {
    var ps = sub.ps, m = hitM(ps), loc = ps.filter(S.hasLoc), iz = loc.filter(function (p) { return S.inZone(p); }), izsw = iz.filter(S.swing), strikes = ps.filter(function (p) { return p.call === 'StrikeCalled' || S.swing(p); }), balls = ps.filter(function (p) { return /^Ball|Intentional/.test(p.call || ''); });
    var tile = function (k, v) { return '<div class="pg-t"><span>' + k + '</span><b>' + v + '</b></div>'; };
    var stat = '<div class="pg-tiles">' + tile('PA', m.l.PA) + tile('P', ps.length) + tile('H', m.H) + tile('XBH', m.XBH) + tile('BB', m.l.BB) + tile('K', m.l.K) + tile('BIP', m.l.bip) + tile('MxEV', m.mx == null ? '–' : n1(m.mx)) + '</div>';
    var perc = '<div class="pg-tiles">' + tile('Swing%', pct1(m.sw)) + tile('InZoneSwing%', iz.length ? pct1(izsw.length / iz.length) : '–') + tile('Chase%', pct1(m.chase)) + tile('Whiff%', pct1(m.miss)) + tile('Strike%', ps.length ? pct1(strikes.length / ps.length) : '–') + tile('Ball%', ps.length ? pct1(balls.length / ps.length) : '–') + '</div>';
    var hh = side(sub.hand), vs = function (sd) { return ps.filter(function (p) { return side(p.ph) === sd; }); }, sw = function (a) { return a.filter(S.swing); }, ms = function (a) { return a.filter(S.whiff); };
    var dots = function (t, a) { return '<div class="pg-card tight"><div class="pg-h">' + t + '</div>' + V.dots(a, { hand: hh === 'L' || hh === 'R' ? hh : null, legend: true }) + '</div>'; };
    var pas = S.group(ps, function (p) { return (p.inn || 0) + '|' + (p.tb || '') + '|' + (p.pa || ''); }), paCards = pas.keys.map(function (k, i) {
      var a = pas.map[k], last = a[a.length - 1];
      return '<div class="pg-card tight pa"><div class="pg-h">PA #' + (i + 1) + (a[0].inn ? ' · inn ' + a[0].inn : '') + '</div>' + V.dots(a, { hand: hh === 'L' || hh === 'R' ? hh : null, num: 'seq', legend: true }) + '<div class="pg-res"><b>' + a.length + '</b> ' + (S.paEnd(last) ? esc(resText(last)) : '<span class="mut">No result recorded</span>') + '</div></div>';
    }).join('');
    return '<div class="pg-sheet">' + hdr(sub, ctx, 'bat') + '<div class="pg-row3"><div class="pg-card tight"><div class="pg-h">Game stat line</div>' + stat + '</div><div class="pg-card tight"><div class="pg-h">Game percentages</div>' + perc + '</div><div class="pg-card tight">' + V.pie(ps, { title: 'Pitch types seen' }) + '</div></div>' +
      '<div class="pg-row5">' + dots('Swings vs RHP', sw(vs('R'))) + dots('Swings vs LHP', sw(vs('L'))) + dots('Misses vs RHP', ms(vs('R'))) + dots('Misses vs LHP', ms(vs('L'))) + '<div class="pg-card tight"><div class="pg-h">Exit velocity spray</div>' + (ps.some(S.bip) ? V.spray(ps) : '<div class="mempty">No balls in play with distance data.</div>') + '</div></div>' +
      '<div class="pg-pas">' + paCards + '</div>' + V.shapeLegend() + '</div>';
  }

  /* ---------- modules ---------- */
  var SIDE = { k: 'side', label: 'Whose', type: 'select', choices: ['focus', 'ours', 'theirs', 'both'], def: 'focus' }, TOP = function (d) { return { k: 'top', label: 'How many', type: 'number', def: d }; }, MINN = function (d) { return { k: 'minN', label: 'Min pitches', type: 'number', def: d }; }, NAMES = { k: 'names', label: 'Only these players (optional, comma separated)', type: 'text', def: '' };
  var M = R.PMODULES = {
    ptitle: { label: 'Game header', desc: 'Logo, matchup, date and final score (from box scores when available).', opts: [{ k: 'sub', label: 'Subtitle', type: 'text', def: 'Post-game report' }], render: function (ctx, o) {
      var b = ctx.box; return '<div class="mtitle"><img src="logo.jpg" alt=""><div><h1>Cal vs ' + esc(ctx.opp || '') + '</h1><div class="sub">' + esc(o.sub || '') + ' · ' + esc(ctx.date || '') + (b && b.rs != null ? ' · <b>' + (b.result || '') + ' ' + b.rs + '-' + b.ra + '</b>' : '') + '</div></div></div>'; } },
    pcompare: { label: 'Game replay: team comparison', desc: 'Hitting and pitching metrics for both teams side by side, with each team’s per-game average.', opts: [], render: function (ctx) {
      var hc = hitM(ctx.cal.bats), ho = hitM(ctx.them.bats), pc = pitM(ctx.cal.pits), po = pitM(ctx.them.pits);
      return '<div class="pg-pair">' + compareTable('Hitting metric', HROWS, hc, ho, teamAvg(ctx, 'cal', 'hit'), teamAvg(ctx, 'them', 'hit'), ctx) + compareTable('Pitching metric', PROWS, pc, po, teamAvg(ctx, 'cal', 'pit'), teamAvg(ctx, 'them', 'pit'), ctx) + '</div>'; } },
    pusage: { label: 'Pitch usage by team', desc: 'Pitch mix, strike, zone, chase and miss rates for each staff, with usage against lefties and righties.', opts: [], render: function (ctx) { return usageCard('California', ctx.cal.pits, ctx, 'cal') + usageCard(ctx.opp, ctx.them.pits, ctx, 'them'); } },
    ppitchers: { label: 'Pitchers used', desc: 'Every pitcher in the game with pitches, strike rate and top velocity.', opts: [], render: function (ctx) {
      var tbl = function (name, ps) { var by = S.group(ps, function (p) { return p.pk; }); return '<div class="pg-card"><div class="pg-h">' + esc(name) + ' pitchers</div><table class="pgt"><thead><tr><th>Player</th><th>P</th><th>Strike%</th><th>K</th><th>BB</th><th>MxVel</th></tr></thead><tbody>' + (by.keys.map(function (k) { var a = by.map[k], l = S.batLine(a, {}), v = a.map(function (p) { return p.spd; }).filter(function (x) { return x != null; }); return { a: a, l: l, v: v }; }).sort(function (x, y) { return y.a.length - x.a.length; }).map(function (r) { return '<tr><th>' + esc(SE.cleanName(r.a[0].pit)) + '</th><td>' + r.a.length + '</td><td>' + pct1(pitM(r.a).strike) + '</td><td>' + r.l.K + '</td><td>' + r.l.BB + '</td><td>' + (r.v.length ? n1(Math.max.apply(null, r.v)) : '–') + '</td></tr>'; }).join('') || '<tr><td colspan="6">No pitches</td></tr>') + '</tbody></table></div>'; };
      return '<div class="pg-pair">' + tbl('California', ctx.cal.pits) + tbl(ctx.opp, ctx.them.pits) + '</div>'; } },
    ptopev: { label: 'Top exit velocities', desc: 'Hardest-hit balls for each team (needs TrackMan exit velocity).', opts: [{ k: 'top', label: 'How many', type: 'number', def: 5 }], render: function (ctx, o) {
      var tbl = function (name, ps) { var t = topEV(ps).slice(0, +o.top || 5); return '<div class="pg-card"><div class="pg-h">Top EV by ' + esc(name) + '</div><table class="pgt"><thead><tr><th>Batter</th><th>EV</th><th>LA</th><th>Result</th></tr></thead><tbody>' + (t.map(function (p) { return '<tr><th>' + esc(SE.cleanName(p.bat)) + '</th><td>' + n1(p.ev) + '</td><td>' + n0(p.la) + '</td><td>' + esc(S.outcome(p) || '') + '</td></tr>'; }).join('') || '<tr><td colspan="4" class="mut">No exit velocity recorded</td></tr>') + '</tbody></table></div>'; };
      return '<div class="pg-pair">' + tbl('California', ctx.cal.bats) + tbl(ctx.opp, ctx.them.bats) + '</div>'; } },
    pspray: { label: 'Batted-ball spray', desc: 'Where each team’s balls in play landed this game.', opts: [], render: function (ctx) {
      var one = function (n, ps) { return '<div class="pg-card tight"><div class="pg-h">' + esc(n) + '</div>' + (ps.some(S.bip) ? V.spray(ps) : '<div class="mempty">No balls in play with distance data.</div>') + '</div>'; };
      return '<div class="pg-pair">' + one('California', ctx.cal.bats) + one(ctx.opp, ctx.them.bats) + '</div>'; } },
    pbox: { label: 'Box score lines', desc: 'Batting and pitching lines from the box score for this game (needs the box score saved on the Data page).', opts: [], render: function (ctx) {
      if (!ctx.box) return empty('No box score saved for this date yet.'); var b = S.boxBat([ctx.box]), p = S.boxPit([ctx.box]);
      return '<div class="pg-pair"><div class="pg-card"><div class="pg-h">Batting</div><table class="pgt"><thead><tr><th>Player</th><th>AB</th><th>R</th><th>H</th><th>RBI</th><th>BB</th><th>SO</th></tr></thead><tbody>' + b.map(function (x) { return '<tr><th>' + esc(x.name) + '</th><td>' + x.ab + '</td><td>' + x.r + '</td><td>' + x.h + '</td><td>' + x.rbi + '</td><td>' + x.bb + '</td><td>' + x.so + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="pg-card"><div class="pg-h">Pitching</div><table class="pgt"><thead><tr><th>Player</th><th>IP</th><th>H</th><th>R</th><th>ER</th><th>BB</th><th>SO</th></tr></thead><tbody>' + p.map(function (x) { return '<tr><th>' + esc(x.name) + '</th><td>' + esc(x.ipTxt) + '</td><td>' + x.h + '</td><td>' + x.r + '</td><td>' + x.er + '</td><td>' + x.bb + '</td><td>' + x.so + '</td></tr>'; }).join('') + '</tbody></table></div></div>'; } },
    pgamepit: { label: 'Pitcher post-game cards', desc: 'One page per pitcher: movement, pitch-type table, splits vs lefties and righties (all counts and two strikes) and pitch locations.', opts: [SIDE, TOP(4), MINN(8), { k: 'types', label: 'Pitch types shown in location grid', type: 'number', def: 3 }, NAMES], render: function (ctx, o) {
      var rows = subjects(ctx, o, 'pit'); var c2 = Object.assign({}, ctx, { _types: o.types }); return rows.map(function (r) { return '<div class="pg-break">' + pitcherCard(r, c2) + '</div>'; }).join('') || empty('No pitchers with enough pitches in this game.'); } },
    pgamehit: { label: 'Hitter post-game cards', desc: 'One page per hitter: stat line, swing and miss locations, pitch types seen, exit velocity spray and every plate appearance pitch by pitch.', opts: [SIDE, TOP(9), MINN(3), NAMES], render: function (ctx, o) {
      var rows = subjects(ctx, o, 'bat'); return rows.map(function (r) { return '<div class="pg-break">' + hitterCard(r, ctx) + '</div>'; }).join('') || empty('No hitters with enough pitches in this game.'); } }
  };
  ['notes', 'counts', 'typegrid', 'percentiles'].forEach(function (k) { if (R.MODULES[k]) M[k] = R.MODULES[k]; });
  R.PTEMPLATES = {
    game: { name: 'Full post-game report', mods: [{ id: 'ptitle' }, { id: 'pcompare' }, { id: 'pusage' }, { id: 'ppitchers' }, { id: 'ptopev' }, { id: 'pspray' }, { id: 'pgamepit', pb: true, opts: { side: 'ours' } }, { id: 'pgamehit', pb: true, opts: { side: 'ours' } }, { id: 'notes' }] },
    replay: { name: 'Game replay (team comparison)', mods: [{ id: 'ptitle' }, { id: 'pcompare' }, { id: 'pusage' }, { id: 'ppitchers' }, { id: 'ptopev' }, { id: 'notes' }] },
    pitching: { name: 'Pitching post-game (our pitchers)', mods: [{ id: 'ptitle', opts: { sub: 'Pitching post-game report' } }, { id: 'ppitchers' }, { id: 'pgamepit', pb: true, opts: { side: 'ours' } }, { id: 'notes' }] },
    hitting: { name: 'Hitting post-game (our hitters)', mods: [{ id: 'ptitle', opts: { sub: 'Hitting post-game report' } }, { id: 'pcompare' }, { id: 'pspray' }, { id: 'pgamehit', pb: true, opts: { side: 'ours' } }, { id: 'notes' }] },
    opponent: { name: 'Opponent breakdown (their hitters and pitchers)', mods: [{ id: 'ptitle', opts: { sub: 'Opponent breakdown' } }, { id: 'pgamepit', pb: true, opts: { side: 'theirs' } }, { id: 'pgamehit', pb: true, opts: { side: 'theirs' } }] }
  };
})();
