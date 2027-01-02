/* Multi-player scouting sheet: several players per letter page, one row each. Reuses PRO (zones, field, scales), R.applyFilters and S.batLine. */
var D, TPLS = [], ALL = [], LIST = [], open = {}, timer, dragFrom = null;
var esc = SE.esc, $ = SE.$, R = SE.R, S = SE.S, PRO = SE.PRO, V = SE.V;
var IN = 96, r3 = PRO.fmt.r3, pct = PRO.fmt.pct, pct0 = PRO.fmt.pct0, num1 = PRO.fmt.num1;
var CF = { team: '__cal', role: 'hit', players: [], perPage: 4, orient: 'portrait', title: 'Scouting sheet', cols: [], from: '', to: '', src: 'all', filters: {}, notes: {}, minPA: 20 };
var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
var tnk = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };

/* ---------- stats that can appear in the stat group / splits ---------- */
var STAT_HIT = { 'AVG': [function (l) { return l.BA; }, r3], 'OBP': [function (l) { return l.OBP; }, r3], 'SLG': [function (l) { return l.SLG; }, r3], 'OPS': [function (l) { return l.OPS; }, r3], 'K%': [function (l) { return l.Kp; }, pct], 'BB%': [function (l) { return l.BBp; }, pct], 'Swing%': [function (l) { return l.swp; }, pct], 'Whiff%': [function (l) { return l.miss; }, pct], 'Chase%': [function (l) { return l.chase; }, pct], 'Hard%': [function (l) { return l.hhp; }, pct0] };
var STAT_PIT = { 'K%': [function (l) { return l.Kp; }, pct], 'BB%': [function (l) { return l.BBp; }, pct], 'Whiff%': [function (l) { return l.miss; }, pct], 'Swing%': [function (l) { return l.swp; }, pct], 'Chase%': [function (l) { return l.chase; }, pct], 'Strike%': [function (l, p) { return p.strike; }, pct], 'CSW%': [function (l, p) { return p.csw; }, pct], 'Zone%': [function (l, p) { return p.zone; }, pct], 'Velo': [function (l, p) { return p.velo; }, num1], 'AVG vs': [function (l) { return l.BA; }, r3], 'SLG vs': [function (l) { return l.SLG; }, r3] };
var STATSET = function () { return CF.role === 'pit' ? STAT_PIT : STAT_HIT; };
var STAT_DEFAULT = { hit: ['AVG', 'OBP', 'SLG', 'K%', 'BB%', 'Whiff%'], pit: ['K%', 'BB%', 'Whiff%', 'Strike%', 'Velo', 'AVG vs'] };

/* ---------- columns: each has a minimum width (in) and a fit check for row height ---------- */
var COLDEF = {
  stats: { label: 'Stat group', w: 2, minW: .46, hdr: function (c) { return [c.opts.title || 'Key numbers', '']; } },
  spray: { label: 'Spray chart', w: 2.6, minW: 1.3, hdr: function (c) { return [c.opts.title || (CF.role === 'pit' ? 'Batted balls allowed' : 'Spray chart'), sprayKey()]; } },
  heat: { label: 'Strike zone heat map', w: 1.6, minW: .9, hdr: function (c) { var m = PRO.METRICS[c.opts.metric] || PRO.METRICS.whiff, rg = PRO.range(m, [], 1, false); return [c.opts.title || (m.label + ' by zone'), legendInline(m, rg, c.opts.scale) + ' catcher\u2019s view']; } },
  tend: { label: 'Pitch tendencies', w: 1.6, minW: 1.25, hdr: function (c) { return [c.opts.title || (CF.role === 'pit' ? 'Pitch mix' : 'Pitches seen'), 'usage and whiff%']; } },
  splits: { label: 'Splits', w: 1.9, minW: 1.3, hdr: function (c) { return [c.opts.title || 'Splits', 'pitch-based']; } },
  notes: { label: 'Coach note', w: 2.2, minW: .9, hdr: function (c) { return [c.opts.title || 'Coach note', '']; } }
};
var COLOPTS = {
  stats: function () { return [{ k: 'stats', label: 'Stats shown', type: 'multi', choices: Object.keys(STATSET()), def: STAT_DEFAULT[CF.role] }, { k: 'title', label: 'Column title', type: 'text', def: '' }]; },
  spray: function () { return [{ k: 'view', label: 'View', type: 'select', choices: [['dots', 'Dots'], ['sectors', 'Sector %'], ['heat', 'Heat map']], def: 'dots' }, { k: 'fence', label: 'Fence (ft)', type: 'number', def: 200 }, { k: 'title', label: 'Column title', type: 'text', def: '' }]; },
  heat: function () { return [{ k: 'metric', label: 'Metric', type: 'select', choices: PRO.metricChoices, def: 'whiff' }, { k: 'view', label: 'View', type: 'select', choices: [['heat', 'Smooth heat map'], ['grid', 'Zone cells']], def: 'heat' }, { k: 'scale', label: 'Color scale', type: 'select', choices: PRO.SCALES, def: 'navy' }, { k: 'ptype', label: 'Pitch type', type: 'select', choices: [['all', 'All'], 'Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball'], def: 'all' }, { k: 'title', label: 'Column title', type: 'text', def: '' }]; },
  tend: function () { return [{ k: 'top', label: 'Pitch types shown', type: 'number', def: 3 }, { k: 'title', label: 'Column title', type: 'text', def: '' }]; },
  splits: function () { return [{ k: 'stats', label: 'Stats shown', type: 'multi', choices: Object.keys(STATSET()), def: CF.role === 'pit' ? ['K%', 'Whiff%'] : ['AVG', 'SLG'] }, { k: 'types', label: 'Also show top pitch types', type: 'number', def: 0 }, { k: 'title', label: 'Column title', type: 'text', def: '' }]; },
  notes: function () { return [{ k: 'title', label: 'Column title', type: 'text', def: 'Coach note' }]; }
};
var defOpts = function (id) { var o = {}; COLOPTS[id]().forEach(function (d) { o[d.k] = d.def; }); return o; };
var C = function (id, w, opts) { return { id: id, w: w || COLDEF[id].w, on: true, opts: Object.assign(defOpts(id), opts || {}) }; };
var TEMPLATES = {
  lineup: { name: 'Lineup sheet (4 per page, portrait)', perPage: 4, orient: 'portrait', title: 'Scouting sheet', cols: function () { return [C('stats', 2), C('spray', 2.6), C('heat', 1.6), C('notes', 2.2)]; } },
  sixup: { name: 'Quick look (6 per page, portrait)', perPage: 6, orient: 'portrait', title: 'Scouting sheet', cols: function () { return [C('stats', 2.2, { stats: ['AVG', 'OBP', 'SLG', 'K%', 'Whiff%', 'Chase%'] }), C('spray', 2.5), C('heat', 1.5, { view: 'grid' }), C('notes', 1.8)]; } },
  wide: { name: 'Full detail (4 per page, landscape)', perPage: 4, orient: 'landscape', title: 'Scouting sheet', cols: function () { return [C('stats', 2.3), C('spray', 2.3), C('heat', 1.4), C('tend', 1.9), C('splits', 1.9), C('notes', 1.5)]; } }
};
function applyTemplate(t) { CF.perPage = t.perPage; CF.orient = t.orient; CF.title = t.title || CF.title; CF.cols = (typeof t.cols === 'function' ? t.cols() : clone(t.cols)); CF.role = t.role || CF.role; }

/* ---------- boot / data ---------- */
SE.boot(function () {
  return SE.load().then(function (d) { D = d; return SE.store.list('tpl'); }).then(function (t) {
    TPLS = t.filter(function (x) { return x.mode === 'sheet'; });
    var qs = new URLSearchParams(location.search); if (qs.get('role') === 'pit') CF.role = 'pit'; if (qs.get('team')) CF.team = qs.get('team');
    applyTemplate(TEMPLATES[qs.get('tpl')] || TEMPLATES.lineup); rebuild(); addLineup(); panel(); draw();
  });
});
function teams() { return ['__cal'].concat(R.teams(D.pitches)); }
function teamName(t) { return t === '__cal' ? 'Cal' : t; }
function teamOf(pp) {
  var hit = CF.role === 'hit', key = hit ? 'bk' : 'pk', nm = hit ? 'bat' : 'pit', tk = hit ? 'bt' : 'pt', ours = hit ? 'ours_b' : 'ours_p', ct = CF.team === '__cal', t = tnk(CF.team);
  var sub = pp.filter(function (p) { return ct ? p[ours] : tnk(p[tk]) === t; }), g = S.group(sub, function (p) { return p[key]; });
  return g.keys.map(function (k) { var a = g.map[k]; return { key: k, ps: a, n: a.length, raw: a[0][nm], name: SE.cleanName(a[0][nm]) }; });
}
function rebuild() {
  var base = D.pitches.filter(function (p) { return (!CF.from || p.date >= CF.from) && (!CF.to || p.date <= CF.to) && (CF.src === 'all' || p.src === CF.src); });
  ALL = teamOf(base).sort(function (a, b) { return b.n - a.n; });
  LIST = teamOf(R.applyFilters(base, CF.filters)); var m = {}; LIST.forEach(function (p) { m[p.key] = p; });
  ALL.forEach(function (p) { p.f = m[p.key] ? m[p.key].ps : []; p.fpa = S.batLine(p.f).PA; });
  ALL.sort(function (a, b) { return b.fpa - a.fpa || b.n - a.n; });
  CF.players = CF.players.filter(function (k) { return ALL.some(function (p) { return p.key === k; }); });
}
function addLineup() { CF.players = ALL.filter(function (p) { return p.n > 0; }).map(function (p) { return p.key; }); }

/* ---------- player model ---------- */
function model(key) {
  var a = ALL.filter(function (p) { return p.key === key; })[0]; if (!a) return null;
  var ps = a.f, role = CF.role, l = S.batLine(ps), pl = role === 'pit' ? S.pitLine(ps) : null, ro = CF.team === '__cal' ? PRO.rosterFor(a.raw) : null;
  var side = function (v) { return String(v || '?').toUpperCase()[0]; }, h = side(a.ps[0] && (role === 'pit' ? a.ps[0].ph : a.ps[0].bs));
  if (ro) { if (role === 'hit' && ro.bats && /^[RLSB]/i.test(ro.bats)) h = side(ro.bats).replace('B', 'S'); if (role === 'pit' && ro.throws && /^[RL]/i.test(ro.throws)) h = side(ro.throws); }
  return { key: key, name: a.name || 'Unnamed player', num: ro && ro.num ? ro.num : '', hand: h, pos: ro && ro.pos || '', yr: ro && ro.yr || '', ps: ps, l: l, pl: pl, pa: role === 'pit' ? l.PA : l.PA, n: ps.length, small: (role === 'pit' ? l.PA : l.PA) < CF.minPA };
}

/* ---------- geometry ---------- */
var PLAYERW = 1.5, M = { top: .32, bot: .28, side: .4 }, HDR = .5, CHDR = .46, FTR = .4;
function geo() {
  var land = CF.orient === 'landscape', PW = land ? 11 : 8.5, PH = land ? 8.5 : 11, cols = CF.cols.filter(function (c) { return c.on !== false; });
  var area = PH - M.top - M.bot - HDR - CHDR - FTR, rowH = area / CF.perPage, avail = PW - 2 * M.side - PLAYERW, sum = cols.reduce(function (s, c) { return s + (+c.w || 1); }, 0) || 1;
  return { land: land, PW: PW, PH: PH, cols: cols, rowH: rowH, avail: avail, sum: sum, colIn: cols.map(function (c) { return avail * (+c.w || 1) / sum; }), tmpl: PLAYERW + 'in ' + cols.map(function (c) { return 'minmax(0,' + (+c.w || 1) + 'fr)'; }).join(' ') };
}

/* ---------- cell renderers ---------- */
var noneTxt = function (t) { return '<div class="none">' + esc(t) + '</div>'; };
function sprayKey() {
  var it = function (sh, f, st, t) { return '<span class="lg"><svg viewBox="0 0 12 12" width="8" height="8">' + PRO.mark(sh, 6, 6, f, st, 3.4) + '</svg><em>' + t + '</em></span>'; };
  return it('c', '#fff', '#475569', 'GB') + it('d', '#fff', '#475569', 'LD') + it('t', '#fff', '#475569', 'FB') + it('s', '#fff', '#475569', 'PU') + ' · ' + it('c', '#fff', '#475569', 'out') + it('c', '#003262', '#003262', '1B') + it('c', '#FDB515', '#003262', 'XBH');
}
function legendInline(m, rg, sc) {
  var lo = m.lo, hi = m.hi; if (hi === 'auto') { lo = 0; hi = 1; }
  var g = [0, .5, 1].map(function (t) { return PRO.color(sc || 'navy', t).fill; });
  return '<span class="lg"><em>' + (m.hi === 'auto' ? 'few' : m.fmt(lo)) + '</em><i style="background:linear-gradient(90deg,' + g.join(',') + ')"></i><em>' + (m.hi === 'auto' ? 'many' : m.fmt(hi)) + '</em></span>';
}
var RENDER = {
  stats: function (p, c, g, ci) {
    var set = STATSET(), ks = (c.opts.stats || []).filter(function (k) { return set[k]; }), n = ks.length, cols = Math.max(1, Math.min(n || 1, Math.floor((g.colIn[ci] - .12) / .46)));
    if (!n) return noneTxt('Choose stats in the column options');
    return '<div class="stg' + (p.small ? ' lo' : '') + '" style="grid-template-columns:repeat(' + cols + ',1fr)">' + ks.map(function (k) { var v = p.n ? set[k][0](p.l, p.pl || {}) : null; return '<div><b>' + set[k][1](v) + '</b><span>' + esc(k) + '</span></div>'; }).join('') + '</div>';
  },
  spray: function (p, c) {
    var B = PRO.bips(p.ps); if (!B.length) return noneTxt('No batted balls with location');
    return '<div class="ch">' + PRO.field({ bips: B, mode: c.opts.view, fence: c.opts.fence || SE.cfg.fence || 200, mini: true, scale: 'navy', w: '100%' }) + '</div>';
  },
  heat: function (p, c) {
    var m = PRO.METRICS[c.opts.metric] || PRO.METRICS.whiff, sub = c.opts.ptype && c.opts.ptype !== 'all' ? p.ps.filter(function (x) { return x.type === c.opts.ptype; }) : p.ps;
    if (!sub.filter(S.hasLoc).length) return noneTxt('No pitch locations');
    var cells = PRO.cells(sub, m), rg = PRO.range(m, cells, m.minN, false);
    return '<div class="ch">' + PRO.zone({ compact: true, mode: c.opts.view === 'grid' ? 'values' : 'heat', cells: cells, lo: rg.lo, hi: rg.hi, fmt: m.fmt, scale: c.opts.scale || 'navy', minN: m.minN, size: 22, w: '100%' }) + '</div>';
  },
  tend: function (p, c) {
    var g = S.group(p.ps.filter(function (x) { return x.type; }), function (x) { return x.type; }), tot = p.ps.length;
    if (!g.keys.length) return noneTxt('No pitch types');
    var ks = g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).slice(0, Math.max(1, +c.opts.top || 3));
    return '<div class="tend">' + ks.map(function (t) { var a = g.map[t], u = a.length / tot, l = S.batLine(a); return '<div title="' + esc(t) + ' ' + a.length + ' pitches"><span class="tl"><s style="background:' + V.tcol(t) + '"></s>' + esc(V.shortType(t)) + '</span><i><u style="width:' + Math.round(u * 100) + '%"></u></i><em>' + pct0(u) + (l.sw >= 3 ? '' : '') + '</em></div>'; }).join('') + '</div>' +
      '<div style="font-size:6.8px;color:#64748B;margin-top:3px;letter-spacing:.04em">WHIFF% ' + ks.map(function (t) { var l = S.batLine(g.map[t]); return esc(V.shortType(t)) + ' ' + (l.sw >= 3 ? pct0(l.miss) : '–'); }).join(' · ') + '</div>';
  },
  splits: function (p, c) {
    var set = STATSET(), ks = (c.opts.stats || []).filter(function (k) { return set[k]; }), hit = CF.role === 'hit', rows = [];
    [['R', hit ? 'vs RHP' : 'vs RHB', hit ? 'ph' : 'bs'], ['L', hit ? 'vs LHP' : 'vs LHB', hit ? 'ph' : 'bs']].forEach(function (h) { rows.push([h[1], p.ps.filter(function (x) { return String(x[h[2]] || '?').toUpperCase()[0] === h[0]; })]); });
    var g = S.group(p.ps.filter(function (x) { return x.type; }), function (x) { return x.type; }); g.keys.sort(function (a, b) { return g.map[b].length - g.map[a].length; }).slice(0, +c.opts.types || 0).forEach(function (t) { rows.push([V.shortType(t), g.map[t]]); });
    return '<table class="st"><thead><tr><th></th><th>PA</th>' + ks.map(function (k) { return '<th>' + esc(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      var l = S.batLine(r[1]), pl = CF.role === 'pit' ? S.pitLine(r[1]) : {}; return '<tr' + (l.PA < 5 ? ' class="lo"' : '') + '><td>' + esc(r[0]) + '</td><td>' + (r[1].length ? l.PA : '–') + '</td>' + ks.map(function (k) { return '<td>' + (r[1].length ? set[k][1](set[k][0](l, pl)) : '–') + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  },
  notes: function (p) { return '<div class="nt" data-note="' + esc(p.key) + '">' + esc(CF.notes[p.key] || '').replace(/\n/g, '<br>') + '</div>'; }
};

/* ---------- fit checks: warn, never shrink ---------- */
function fitWarnings(g) {
  var w = [], rh = g.rowH, chartMax = rh - .12;
  if (rh < .75) w.push('Rows are only ' + rh.toFixed(2) + ' in tall, too short for the player name, number and sample size. Use fewer players per page.');
  g.cols.forEach(function (c, i) {
    var d = COLDEF[c.id], wi = g.colIn[i], nm = d.label;
    if (wi < d.minW) w.push(nm + ' column is ' + wi.toFixed(2) + ' in wide; it needs at least ' + d.minW.toFixed(2) + ' in. Widen it, remove another column, or use landscape.');
    if (c.id === 'spray') { var asp = 1.41, hh = Math.min(chartMax, (wi - .12) / asp); if (hh < .95) w.push('Spray charts would draw only ' + hh.toFixed(2) + ' in tall (minimum 0.95 in to stay readable). ' + (chartMax < .95 ? 'Rows are too short: use fewer players per page.' : 'Widen the spray column.')); }
    if (c.id === 'heat') { var h2 = Math.min(chartMax, (wi - .12) / .83); if (h2 < .95) w.push('Heat maps would draw only ' + h2.toFixed(2) + ' in tall (minimum 0.95 in to stay readable). ' + (chartMax < .95 ? 'Rows are too short: use fewer players per page.' : 'Widen the heat map column.')); }
    if (c.id === 'stats') { var n = (c.opts.stats || []).length, cs = Math.max(1, Math.floor((wi - .12) / .46)), need = Math.ceil(n / cs) * .3 + .1; if (need > rh) w.push('Stat group shows ' + n + ' stats in ' + Math.ceil(n / cs) + ' lines and needs ' + need.toFixed(2) + ' in; rows are ' + rh.toFixed(2) + ' in. Remove stats, widen the column, or use fewer players per page.'); }
    if (c.id === 'tend') { var need2 = Math.max(1, +c.opts.top || 3) * .2 + .3; if (need2 > rh) w.push('Pitch tendencies needs ' + need2.toFixed(2) + ' in of height; rows are ' + rh.toFixed(2) + ' in. Show fewer pitch types.'); }
    if (c.id === 'splits') { var need3 = (2 + (+c.opts.types || 0) + 1) * .19 + .12; if (need3 > rh) w.push('Splits needs ' + need3.toFixed(2) + ' in of height; rows are ' + rh.toFixed(2) + ' in. Drop the pitch-type rows or use fewer players per page.'); var nst = (c.opts.stats || []).length; if (wi < .5 + .33 * nst + .2) w.push('Splits column is too narrow for ' + nst + ' stats. Widen it or remove a stat.'); }
  });
  return w;
}

/* ---------- pages ---------- */
function playersModels() { return CF.players.map(model).filter(Boolean); }
function sheetPages(ms, g) {
  var pp = CF.perPage, pages = [], i; for (i = 0; i < ms.length; i += pp) pages.push(ms.slice(i, i + pp)); if (!pages.length) pages.push([]);
  var allps = []; ms.forEach(function (m) { allps = allps.concat(m.ps); }); var sp = S.span(allps), gm = {}; allps.forEach(function (p) { gm[p.gid || p.date] = 1; });
  var dd = function (s) { var m = String(s || '').split('-'); return m.length === 3 ? (+m[1]) + '/' + (+m[2]) + '/' + m[0] : s; };
  var n = pages.length, smallAny = ms.some(function (m) { return m.small; });
  var sub = [teamName(CF.team), CF.role === 'hit' ? 'hitters' : 'pitchers', ms.length + ' player' + (ms.length === 1 ? '' : 's')].join(' · ');
  return pages.map(function (rows, pi) {
    var head = '<div class="sch" style="height:' + CHDR + 'in;grid-template-columns:' + g.tmpl + ';padding-left:0"><div><span>Player</span><span class="hs">' + (CF.role === 'hit' ? 'bats · sample size' : 'throws · sample size') + '</span></div>' + g.cols.map(function (c) { var h = COLDEF[c.id].hdr(c); return '<div><span>' + esc(h[0]) + '</span><span class="hs">' + h[1] + '</span></div>'; }).join('') + '</div>';
    var body = rows.map(function (m) {
      return '<div class="srow" style="height:' + g.rowH + 'in;grid-template-columns:' + g.tmpl + '"><div class="cell pc"><div class="pn2" title="' + esc(m.name) + '">' + esc(m.name) + '</div><div class="pm2">' + (m.num ? '#' + esc(m.num) : '#–') + ' · ' + (m.hand === 'R' ? (CF.role === 'hit' ? 'Bats R' : 'Throws R') : m.hand === 'L' ? (CF.role === 'hit' ? 'Bats L' : 'Throws L') : m.hand === 'S' ? 'Switch' : (CF.role === 'hit' ? 'Bats –' : 'Throws –')) + (m.pos ? ' · ' + esc(m.pos) : '') + '</div><div class="ps">' + (CF.role === 'hit' ? m.pa + ' PA · ' : m.pa + ' BF · ') + m.n + ' P</div>' + (m.n === 0 ? '<span class="flag">NO DATA</span>' : m.small ? '<span class="flag">SMALL SAMPLE †</span>' : '') + '</div>' +
        g.cols.map(function (c, ci) { return '<div class="cell" data-col="' + c.id + '">' + (m.n === 0 && c.id !== 'notes' ? noneTxt('No pitches match the filters') : RENDER[c.id](m, c, g, ci)) + '</div>'; }).join('') + '</div>';
    }).join('');
    var foot = '<div class="sf"><div><b>Data</b> ' + (sp ? dd(sp[0]) + ' – ' + dd(sp[1]) : 'no pitches') + ' · ' + Object.keys(gm).length + ' games · ' + ({ all: 'TrackMan + charted', tm: 'TrackMan', chart: 'Charted' }[CF.src]) + ' &nbsp;·&nbsp; <b>Filters</b> ' + esc(PRO.filterText(CF)) + ' · runners: not tracked<br>' + (smallAny ? '† Small sample: fewer than ' + CF.minPA + (CF.role === 'hit' ? ' plate appearances' : ' batters faced') + '; numbers shown in gray italics. ' : '') + 'Heat cells with too few pitches are hatched. Generated ' + new Date().toLocaleDateString() + (SE.demo ? ' · SAMPLE DATA: invented players and pitches' : '') + '</div><div class="pgx">Page ' + (pi + 1) + ' of ' + n + '</div></div>';
    var hdr = '<div class="sh" style="height:' + HDR + 'in"><img src="logo.jpg" alt=""><div class="tt"><h1>' + esc(CF.title || 'Scouting sheet') + '</h1><div class="sub">' + esc(sub) + (CF.title && CF.team !== '__cal' ? '' : '') + '</div></div><div class="pn">Page ' + (pi + 1) + ' of ' + n + '</div></div>';
    return '<section class="sp" style="width:' + g.PW + 'in;height:' + g.PH + 'in;padding:' + M.top + 'in ' + M.side + 'in ' + M.bot + 'in">' + hdr + head + '<div class="srows" style="height:' + (g.rowH * CF.perPage) + 'in">' + (body || '<div class="none" style="padding:.6in 0">No players selected. Pick players in the panel, or use "Add whole lineup".</div>') + '</div><div style="flex:1"></div>' + foot + (SE.demo ? '<div class="sample" style="top:' + (M.top + .04) + 'in;right:' + (M.side + .9) + 'in">SAMPLE DATA</div>' : '') + '</section>';
  }).join('');
}
function draw() {
  var el = $('#sdoc'), bar = $('#bar'), wr = $('#warn'); el.style.zoom = 1;
  var st = document.getElementById('pgstyle'); if (!st) { st = document.createElement('style'); st.id = 'pgstyle'; document.head.appendChild(st); }
  st.textContent = '@page{size:' + (CF.orient === 'landscape' ? '11in 8.5in' : '8.5in 11in') + ';margin:0}';
  if (!D.pitches.length) { el.innerHTML = '<div class="pempty">No pitch data yet. Sync TrackMan or chart a game, or switch on the demo data to design a template.</div>'; bar.innerHTML = ''; wr.innerHTML = ''; return; }
  var g = geo(), ms = playersModels(); el.innerHTML = sheetPages(ms, g);
  var warns = fitWarnings(g);
  // measured check: anything that actually overflows its cell (notes too long, etc.)
  var clipped = {}; SE.$$('.cell', el).forEach(function (c) { if (c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2) { var k = c.dataset.col || 'player'; clipped[k] = (clipped[k] || 0) + 1; } });
  Object.keys(clipped).forEach(function (k) { if (k === 'notes') warns.push('The coach note for ' + clipped[k] + ' player' + (clipped[k] > 1 ? 's' : '') + ' is longer than the box and would be cut off. Shorten it or use fewer players per page.'); else if (k !== 'player') warns.push('The ' + (COLDEF[k] ? COLDEF[k].label.toLowerCase() : k) + ' column is clipped for ' + clipped[k] + ' row' + (clipped[k] > 1 ? 's' : '') + '. Widen it, remove stats, or use fewer players per page.'); });
  wr.innerHTML = warns.length ? '<div class="wbox"><b>This layout does not fit cleanly.</b> Nothing was shrunk to squeeze it in.<ul>' + warns.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '';
  var np = el.querySelectorAll('.sp').length;
  bar.innerHTML = '<span class="mut">' + ms.length + ' player' + (ms.length === 1 ? '' : 's') + ' · ' + np + ' page' + (np > 1 ? 's' : '') + ' · ' + CF.perPage + ' per page · ' + CF.orient + ' letter</span><span style="flex:1"></span><button id="print" class="pri">' + (warns.length ? 'Print / Save as PDF anyway' : 'Print / Save as PDF') + '</button>';
  $('#print').onclick = function () { window.print(); }; fit();
}
function fit() { var el = $('#sdoc'), w = el.parentNode.clientWidth, pw = (CF.orient === 'landscape' ? 11 : 8.5) * IN; if (w && w < pw + 10) el.style.zoom = Math.max(.3, (w - 6) / pw); }
window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(fit, 150); });
function later() { clearTimeout(timer); timer = setTimeout(draw, 200); }

/* ---------- builder panel ---------- */
var FT = ['Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball'];
function panel() {
  var tm = teams(), F = CF.filters;
  var sel = function (k, label, opts) { return '<label>' + label + '<select data-f="' + k + '">' + SE.opts(opts, F[k] || 'all') + '</select></label>'; };
  var h = '<h3>Sheet</h3><div class="row"><label>Team<select id="team">' + SE.opts(tm.map(function (t) { return [t, teamName(t)]; }), CF.team) + '</select></label><label>Players<select id="role">' + SE.opts([['hit', 'Hitters'], ['pit', 'Pitchers']], CF.role) + '</select></label></div>' +
    '<label style="margin-top:6px">Report title<input id="rtitle" value="' + esc(CF.title) + '" placeholder="e.g. Stanford series"></label>' +
    '<div class="row" style="margin-top:6px"><label>Players per page<select id="pp">' + SE.opts([2, 3, 4, 5, 6], CF.perPage) + '</select></label><label>Page<select id="orient">' + SE.opts([['portrait', 'Portrait'], ['landscape', 'Landscape']], CF.orient) + '</select></label><label>Small sample (PA)<input id="minpa" type="number" min="0" value="' + CF.minPA + '" style="width:80px"></label></div>' +
    '<details class="fdet"' + (R.hasFilters(F) || CF.from || CF.to ? ' open' : '') + '><summary>Filters for the whole sheet' + (R.hasFilters(F) || CF.from || CF.to ? ' <span class="fon">on</span>' : '') + '</summary><div class="row"><label>From<input type="date" id="from" value="' + esc(CF.from) + '" style="width:138px"></label><label>To<input type="date" id="to" value="' + esc(CF.to) + '" style="width:138px"></label></div>' +
    '<div class="row">' + sel('cnt', 'Count', [['all', 'All'], ['first', 'First pitch'], ['hitter', 'Hitter counts'], ['even', 'Even counts'], ['pitcher', 'Pitcher counts'], ['two', '2 strikes'], ['lt2', 'Less than 2 strikes'], ['full', 'Full count']]) + sel('ph', 'Pitcher hand', [['all', 'All'], ['R', 'Right'], ['L', 'Left']]) + '</div>' +
    '<div class="fty">' + FT.map(function (t) { return '<label><input type="checkbox" data-ft="' + t + '" ' + ((F.types || []).indexOf(t) >= 0 ? 'checked' : '') + ' style="min-height:0"><i style="background:' + V.tcol(t) + '"></i>' + V.shortType(t) + '</label>'; }).join('') + '</div>' +
    '<label>Data source<select id="src">' + SE.opts([['all', 'TrackMan + charted games'], ['tm', 'TrackMan only'], ['chart', 'Charted games only']], CF.src) + '</select></label><button class="sm" id="fclear" style="margin-top:6px">Clear filters</button></details>' +
    '<h3 style="margin-top:14px">Start from</h3><div class="row"><select id="tpl" style="flex:1"><option value="">Choose a layout…</option>' + Object.keys(TEMPLATES).map(function (k) { return '<option value="b:' + k + '">' + esc(TEMPLATES[k].name) + '</option>'; }).join('') + TPLS.map(function (t) { return '<option value="s:' + esc(t.id) + '">' + esc(t.name) + ' (saved)</option>'; }).join('') + '</select><button class="sm" id="savetpl">Save layout</button></div><div class="sub">Saved layouts keep columns, sizes and stats, not players, so you can reuse them for the next opponent.</div>' +
    '<h3 style="margin-top:14px">Players (' + CF.players.length + ')</h3><div class="row"><select id="addp" style="flex:1"><option value="">Add a player…</option>' + ALL.filter(function (p) { return CF.players.indexOf(p.key) < 0; }).map(function (p) { return '<option value="' + esc(p.key) + '">' + esc(p.name) + ' (' + p.fpa + ' PA)</option>'; }).join('') + '</select></div>' +
    '<div class="row" style="margin:6px 0"><button class="sm" id="addall">Add whole lineup</button><button class="sm" id="clearp">Remove all</button></div><div id="plist">' + CF.players.map(function (k, i) {
      var a = ALL.filter(function (p) { return p.key === k; })[0]; if (!a) return '';
      return '<div class="pli" draggable="true" data-i="' + i + '"><span class="hd" title="Drag to reorder">⋮⋮</span><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(a.name) + '</b><button class="up" title="Move up">↑</button><button class="dn" title="Move down">↓</button><button class="danger rm" title="Remove">×</button><input class="note" data-nk="' + esc(k) + '" placeholder="Coach note" value="' + esc(CF.notes[k] || '') + '"></div>';
    }).join('') + '</div>' +
    '<h3 style="margin-top:14px">Columns</h3><div class="sub">Player name, number, hand and sample size are always first.</div><div id="cols">' + CF.cols.map(colHTML).join('') + '</div><div class="row" style="margin-top:6px"><select id="addc" style="flex:1"><option value="">Add a column…</option>' + Object.keys(COLDEF).map(function (k) { return '<option value="' + k + '">' + esc(COLDEF[k].label) + '</option>'; }).join('') + '</select></div>';
  $('#side').innerHTML = h; wire();
}
var WSEL = [[1, 'Narrow'], [1.5, 'Medium'], [2, 'Normal'], [2.6, 'Wide'], [3.4, 'Extra wide']];
function colHTML(c, i) {
  var d = COLDEF[c.id], isOpen = open[i], wv = WSEL.reduce(function (b, x) { return Math.abs(x[0] - c.w) < Math.abs(b[0] - c.w) ? x : b; }, WSEL[0])[0];
  return '<div class="mod' + (c.on === false ? ' off' : '') + '" data-i="' + i + '"><div class="mh2"><input type="checkbox" class="on" ' + (c.on === false ? '' : 'checked') + ' style="min-height:0;width:16px"><b>' + esc(d.label) + '</b><button class="up">↑</button><button class="dn">↓</button><button class="ex">' + (isOpen ? '▴' : '⚙') + '</button></div>' +
    (isOpen ? '<div class="mo"><label>Width<select class="wd">' + SE.opts(WSEL, wv) + '</select></label>' + COLOPTS[c.id]().map(function (q) {
      var v = c.opts[q.k]; if (v === undefined) v = q.def;
      if (q.type === 'select') return '<label>' + esc(q.label) + '<select data-k="' + q.k + '">' + SE.opts(q.choices, v) + '</select></label>';
      if (q.type === 'multi') return '<div class="fty" style="margin:2px 0">' + q.choices.map(function (s) { return '<label><input type="checkbox" data-km="' + q.k + '" value="' + esc(s) + '" ' + ((v || []).indexOf(s) >= 0 ? 'checked' : '') + ' style="min-height:0"> ' + esc(s) + '</label>'; }).join('') + '</div>';
      return '<label>' + esc(q.label) + '<input data-k="' + q.k + '" type="' + (q.type === 'number' ? 'number' : 'text') + '" value="' + esc(v == null ? '' : v) + '"></label>';
    }).join('') + '<button class="sm danger rm">Remove column</button></div>' : '') + '</div>';
}
function ref() { rebuild(); panel(); draw(); }
function wire() {
  $('#team').onchange = function () { CF.team = this.value; CF.players = []; rebuild(); addLineup(); panel(); draw(); };
  $('#role').onchange = function () { CF.role = this.value; CF.players = []; CF.cols.forEach(function (c) { c.opts = Object.assign(defOpts(c.id), c.opts.title ? { title: c.opts.title } : {}); if (c.id === 'stats' || c.id === 'splits') c.opts.stats = defOpts(c.id).stats; }); rebuild(); addLineup(); panel(); draw(); };
  $('#rtitle').oninput = function () { CF.title = this.value; later(); };
  $('#pp').onchange = function () { CF.perPage = +this.value; draw(); };
  $('#orient').onchange = function () { CF.orient = this.value; draw(); };
  $('#minpa').onchange = function () { CF.minPA = +this.value || 0; draw(); };
  SE.$$('[data-f]').forEach(function (el) { el.onchange = function () { var v = el.value; if (!v || v === 'all') delete CF.filters[el.dataset.f]; else CF.filters[el.dataset.f] = v; ref(); }; });
  SE.$$('[data-ft]').forEach(function (el) { el.onchange = function () { var a = SE.$$('[data-ft]').filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.ft; }); if (a.length) CF.filters.types = a; else delete CF.filters.types; ref(); }; });
  $('#from').onchange = function () { CF.from = this.value; ref(); }; $('#to').onchange = function () { CF.to = this.value; ref(); }; $('#src').onchange = function () { CF.src = this.value; ref(); };
  $('#fclear').onclick = function () { CF.filters = {}; CF.from = ''; CF.to = ''; CF.src = 'all'; ref(); };
  $('#tpl').onchange = function () {
    var v = this.value; if (!v) return;
    if (v[0] === 'b') { applyTemplate(TEMPLATES[v.slice(2)]); open = {}; panel(); draw(); }
    else SE.store.get('tpl', v.slice(2)).then(function (r) { CF.perPage = r.data.perPage; CF.orient = r.data.orient; CF.cols = clone(r.data.cols); if (r.data.minPA != null) CF.minPA = r.data.minPA; open = {}; panel(); draw(); });
  };
  $('#savetpl').onclick = function () { var n = prompt('Layout name (e.g. Conference series sheet)'); if (!n) return; var id = 't' + Date.now().toString(36); SE.store.put('tpl', { id: id, name: n, mode: 'sheet' }, { perPage: CF.perPage, orient: CF.orient, cols: CF.cols, minPA: CF.minPA }).then(function () { TPLS.push({ id: id, name: n, mode: 'sheet' }); panel(); SE.toast('Layout saved'); }); };
  $('#addp').onchange = function () { if (this.value) { CF.players.push(this.value); panel(); draw(); } };
  $('#addall').onclick = function () { addLineup(); panel(); draw(); };
  $('#clearp').onclick = function () { CF.players = []; panel(); draw(); };
  SE.$$('.pli').forEach(function (el) {
    var i = +el.dataset.i, mv = function (a, b) { var x = CF.players.splice(a, 1)[0]; CF.players.splice(b, 0, x); panel(); draw(); };
    el.querySelector('.up').onclick = function () { if (i > 0) mv(i, i - 1); }; el.querySelector('.dn').onclick = function () { if (i < CF.players.length - 1) mv(i, i + 1); };
    el.querySelector('.rm').onclick = function () { CF.players.splice(i, 1); panel(); draw(); };
    el.ondragstart = function (e) { dragFrom = i; try { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; } catch (x) {} };
    el.ondragover = function (e) { e.preventDefault(); el.classList.add('over'); }; el.ondragleave = function () { el.classList.remove('over'); };
    el.ondrop = function (e) { e.preventDefault(); if (dragFrom != null && dragFrom !== i) mv(dragFrom, i); dragFrom = null; };
  });
  SE.$$('[data-nk]').forEach(function (inp) { inp.oninput = function () { CF.notes[inp.dataset.nk] = this.value; later(); }; });
  $('#addc').onchange = function () { if (!this.value) return; CF.cols.push(C(this.value)); open[CF.cols.length - 1] = true; panel(); draw(); };
  SE.$$('#cols .mod').forEach(function (el) {
    var i = +el.dataset.i, c = CF.cols[i];
    el.querySelector('.on').onchange = function () { c.on = this.checked; panel(); draw(); };
    el.querySelector('.up').onclick = function () { if (i > 0) { CF.cols.splice(i - 1, 0, CF.cols.splice(i, 1)[0]); open = {}; panel(); draw(); } };
    el.querySelector('.dn').onclick = function () { if (i < CF.cols.length - 1) { CF.cols.splice(i + 1, 0, CF.cols.splice(i, 1)[0]); open = {}; panel(); draw(); } };
    el.querySelector('.ex').onclick = function () { open[i] = !open[i]; panel(); };
    var rm = el.querySelector('.rm'); if (rm) rm.onclick = function () { CF.cols.splice(i, 1); open = {}; panel(); draw(); };
    var wd = el.querySelector('.wd'); if (wd) wd.onchange = function () { c.w = +this.value; draw(); };
    SE.$$('[data-k]', el).forEach(function (inp) { var h = function () { c.opts[inp.dataset.k] = inp.type === 'number' ? (inp.value === '' ? '' : +inp.value) : inp.value; later(); }; inp.oninput = h; inp.onchange = function () { h(); if (inp.tagName === 'SELECT') panel(); }; });
    SE.$$('[data-km]', el).forEach(function (inp) { inp.onchange = function () { var k = inp.dataset.km, a = SE.$$('[data-km="' + k + '"]', el).filter(function (x) { return x.checked; }).map(function (x) { return x.value; }); c.opts[k] = a; draw(); }; });
  });
}
