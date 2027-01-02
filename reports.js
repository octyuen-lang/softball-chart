/* Player reports: pick a team and players, set filters, arrange modules, print letter-size pages (hitter, pitcher, dugout card). */
var D, TPLS = [], esc = SE.esc, $ = SE.$, R = SE.R, PRO = SE.PRO, timer, open = {}, LIST = [];
var CF = { team: '__cal', role: 'hit', picked: {}, title: '', from: '', to: '', src: 'all', filters: {}, mods: [], tpl: 'report' };
var tnk = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
var clone = function (x) { return JSON.parse(JSON.stringify(x)); };
var WIDTHS = [[3, '3 of 12'], [4, '4 of 12 (third)'], [5, '5 of 12'], [6, '6 of 12 (half)'], [7, '7 of 12'], [8, '8 of 12'], [9, '9 of 12'], [12, '12 of 12 (full width)']];
SE.boot(function () {
  return SE.load().then(function (d) { D = d; return SE.store.list('tpl'); }).then(function (t) {
    TPLS = t.filter(function (x) { return x.mode === 'pro'; });
    var qs = new URLSearchParams(location.search);
    if (qs.get('role') === 'pit') CF.role = 'pit';
    CF.mods = clone(PRO.TEMPLATES[CF.role].report.mods);
    if (qs.get('team')) CF.team = qs.get('team');
    if (qs.get('tpl') && PRO.TEMPLATES[CF.role][qs.get('tpl')]) { CF.tpl = qs.get('tpl'); CF.mods = clone(PRO.TEMPLATES[CF.role][CF.tpl].mods); }
    refreshList(); if (qs.get('all')) LIST.forEach(function (p) { CF.picked[p.key] = 1; });
    panel(); draw();
  });
});
function teams() { return ['__cal'].concat(R.teams(D.pitches)); }
function teamName(t) { return t === '__cal' ? 'Cal' : t; }
function pool() {
  var pp = D.pitches.filter(function (p) { return (!CF.from || p.date >= CF.from) && (!CF.to || p.date <= CF.to) && (CF.src === 'all' || p.src === CF.src); });
  return R.applyFilters(pp, CF.filters);
}
function refreshList() {
  var pp = pool(), hit = CF.role === 'hit', key = hit ? 'bk' : 'pk', nm = hit ? 'bat' : 'pit', tk = hit ? 'bt' : 'pt', ours = hit ? 'ours_b' : 'ours_p', ct = CF.team === '__cal', t = tnk(CF.team);
  var sub = pp.filter(function (p) { return ct ? p[ours] : tnk(p[tk]) === t; });
  var g = SE.S.group(sub, function (p) { return p[key]; });
  LIST = g.keys.map(function (k) { var a = g.map[k]; return { key: k, ps: a, n: a.length, name: SE.cleanName(a[0][nm]) }; }).sort(function (a, b) { return b.n - a.n; });
  Object.keys(CF.picked).forEach(function (k) { if (!LIST.some(function (p) { return p.key === k; })) delete CF.picked[k]; });
}
function reports() {
  var sel = LIST.filter(function (p) { return CF.picked[p.key]; }); if (!sel.length && LIST.length) sel = [LIST[0]];
  var teamLabel = CF.team === '__cal' ? 'Cal Softball' : CF.team;
  return sel.map(function (p) {
    var per = PRO.person(p.ps, CF.role, teamLabel, CF.team === '__cal'); per.keys = PRO.keys(p.ps, CF.role);
    if (CF.title) per.meta += (per.meta ? ' · ' : '') + CF.title;
    return { band: per, ps: p.ps, mods: CF.mods, role: CF.role, hand: per.hand };
  });
}
function draw() {
  var el = $('#pdoc'), bar = $('#bar'); el.style.zoom = 1;
  if (!D.pitches.length) { el.innerHTML = '<div class="pempty">No pitch data yet. Sync TrackMan or chart a game, or switch on the demo data to design a template.</div>'; bar.innerHTML = ''; return; }
  var rs = reports();
  if (!rs.length) {
    // empty state: still show a real page so the layout, header and footer can be reviewed
    var emp = [{ band: { name: 'No players match', meta: teamName(CF.team) + ' · ' + (CF.role === 'hit' ? 'hitters' : 'pitchers'), keys: PRO.keys([], CF.role) }, ps: [], mods: CF.mods, role: CF.role, hand: '?' }];
    var n0 = PRO.layout(el, emp, CF); bar.innerHTML = '<span class="mut">No players with pitches under these filters</span><span style="flex:1"></span><button id="print" class="pri">Print / Save as PDF</button>'; $('#print').onclick = function () { window.print(); }; fit(); return;
  }
  var n = PRO.layout(el, rs, CF);
  bar.innerHTML = '<span class="mut">' + rs.length + (CF.role === 'hit' ? ' hitter' : ' pitcher') + (rs.length > 1 ? 's' : '') + ' · ' + n + ' page' + (n > 1 ? 's' : '') + ' · letter size</span><span style="flex:1"></span><button id="print" class="pri">Print / Save as PDF</button>';
  $('#print').onclick = function () { window.print(); }; fit();
}
function fit() { var el = $('#pdoc'), w = el.parentNode.clientWidth; if (w && w < 8.5 * 96 + 10) el.style.zoom = Math.max(.35, (w - 6) / (8.5 * 96)); }
window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(fit, 150); });
function later() { clearTimeout(timer); timer = setTimeout(draw, 200); }

var FT = ['Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball'];
function filtersHTML() {
  var F = CF.filters, n = R.hasFilters(F) || CF.from || CF.to;
  var sel = function (k, label, opts) { return '<label>' + label + '<select data-f="' + k + '">' + SE.opts(opts, F[k] || 'all') + '</select></label>'; };
  return '<details class="fdet" open><summary>Filters' + (n ? ' <span class="fon">on</span>' : '') + '</summary>' +
    '<div class="row"><label>From<input type="date" id="from" value="' + esc(CF.from) + '" style="width:138px"></label><label>To<input type="date" id="to" value="' + esc(CF.to) + '" style="width:138px"></label></div>' +
    '<div class="row">' + sel('cnt', 'Count', [['all', 'All'], ['first', 'First pitch'], ['hitter', 'Hitter counts'], ['even', 'Even counts'], ['pitcher', 'Pitcher counts'], ['two', '2 strikes'], ['lt2', 'Less than 2 strikes'], ['full', 'Full count']]) + sel('ph', 'Pitcher hand', [['all', 'All'], ['R', 'Right'], ['L', 'Left']]) + '</div>' +
    '<div class="row">' + sel('bs', 'Batter side', [['all', 'All'], ['R', 'Right'], ['L', 'Left']]) + '<label>Runners<select disabled title="Base runners are not in your TrackMan or charted data yet"><option>Not tracked yet</option></select></label></div>' +
    '<div class="fty">' + FT.map(function (t) { return '<label><input type="checkbox" data-ft="' + t + '" ' + ((F.types || []).indexOf(t) >= 0 ? 'checked' : '') + ' style="min-height:0"><i style="background:' + SE.V.tcol(t) + '"></i>' + SE.V.shortType(t) + '</label>'; }).join('') + '</div>' +
    '<label>Data source<select id="src">' + SE.opts([['all', 'TrackMan + charted games'], ['tm', 'TrackMan only'], ['chart', 'Charted games only']], CF.src) + '</select></label><button class="sm" id="fclear" style="margin-top:6px">Clear filters</button></details>';
}
function panel() {
  var tm = teams(), tpls = PRO.TEMPLATES[CF.role];
  var h = '<h3>Report</h3><div class="row"><label>Team<select id="team">' + SE.opts(tm.map(function (t) { return [t, teamName(t)]; }), CF.team) + '</select></label><label>Players<select id="role">' + SE.opts([['hit', 'Hitters'], ['pit', 'Pitchers']], CF.role) + '</select></label></div>' +
    '<label style="margin-top:6px">Report title (optional)<input id="rtitle" value="' + esc(CF.title) + '" placeholder="e.g. Stanford series, Feb 20"></label>' +
    '<div class="row" style="margin-top:8px;justify-content:space-between"><b style="font-size:12px">Players (' + LIST.length + ')</b><span><button class="sm" id="pall">All</button> <button class="sm" id="pnone">None</button></span></div>' +
    '<div class="plist" style="max-height:170px;overflow:auto;border:1px solid var(--ln);border-radius:8px;padding:4px 8px;background:var(--p)">' + (LIST.length ? LIST.map(function (p) { return '<label style="flex-direction:row;align-items:center;gap:6px;margin:2px 0;font-size:12.5px"><input type="checkbox" data-pl="' + esc(p.key) + '" ' + (CF.picked[p.key] ? 'checked' : '') + ' style="min-height:0"><span style="flex:1">' + esc(p.name) + '</span><span class="mut">' + p.n + '</span></label>'; }).join('') : '<span class="sub">No players with pitches yet.</span>') + '</div><div class="sub">Select several for a full-lineup export. None selected shows the first player.</div>' +
    filtersHTML() +
    '<h3 style="margin-top:14px">Start from</h3><div class="row"><select id="tpl" style="flex:1"><option value="">Choose a template…</option>' + Object.keys(tpls).map(function (k) { return '<option value="b:' + k + '">' + esc(tpls[k].name) + '</option>'; }).join('') + TPLS.filter(function (t) { return !t.role || t.role === CF.role; }).map(function (t) { return '<option value="s:' + esc(t.id) + '">' + esc(t.name) + ' (saved)</option>'; }).join('') + '</select><button class="sm" id="savetpl">Save as template</button></div>' +
    '<h3 style="margin-top:14px">Modules</h3><div id="mods">' + CF.mods.map(modHTML).join('') + '</div><div class="row" style="margin-top:6px"><select id="addm" style="flex:1"><option value="">Add a module…</option>' + Object.keys(PRO.MODS).map(function (k) { return '<option value="' + k + '">' + esc(PRO.MODS[k].label) + '</option>'; }).join('') + '</select></div>';
  $('#side').innerHTML = h; wire();
}
function modHTML(m, i) {
  var d = PRO.MODS[m.id], o = Object.assign(PRO.defOpts(m.id), m.opts || {}), isOpen = open[i], lab = d.label + (m.id === 'zone' ? ' · ' + (PRO.METRICS[o.metric] || {}).label : m.id === 'spray' ? ' · ' + o.view : '');
  return '<div class="mod' + (m.on === false ? ' off' : '') + '" data-i="' + i + '"><div class="mh2"><input type="checkbox" class="on" ' + (m.on === false ? '' : 'checked') + ' style="min-height:0;width:16px"><b>' + esc(lab) + '</b><button class="up" title="Move up">↑</button><button class="dn" title="Move down">↓</button><button class="ex" title="Size and options">' + (isOpen ? '▴' : '⚙') + '</button></div>' +
    (isOpen ? '<div class="mo"><div class="sub">' + esc(d.desc) + '</div><label>Width<select class="wd">' + SE.opts(WIDTHS, m.w || d.w) + '</select></label>' +
      d.opts.map(function (q) {
        var v = o[q.k];
        if (q.type === 'select') return '<label>' + esc(q.label) + '<select data-k="' + q.k + '">' + SE.opts(q.choices, v) + '</select></label>';
        if (q.type === 'check') return '<label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-k="' + q.k + '" ' + (v ? 'checked' : '') + ' style="min-height:0"> ' + esc(q.label) + '</label>';
        if (q.type === 'area') return '<label>' + esc(q.label) + '<textarea data-k="' + q.k + '">' + esc(v || '') + '</textarea></label>';
        return '<label>' + esc(q.label) + '<input data-k="' + q.k + '" type="' + (q.type === 'number' ? 'number' : 'text') + '" value="' + esc(v == null ? '' : v) + '"></label>';
      }).join('') + '<button class="sm danger rm">Remove module</button></div>' : '') + '</div>';
}
function wire() {
  $('#team').onchange = function () { CF.team = this.value; CF.picked = {}; refreshList(); panel(); draw(); };
  $('#role').onchange = function () { CF.role = this.value; CF.picked = {}; CF.mods = clone(PRO.TEMPLATES[CF.role].report.mods); open = {}; refreshList(); panel(); draw(); };
  $('#rtitle').oninput = function () { CF.title = this.value; later(); };
  SE.$$('[data-pl]').forEach(function (c) { c.onchange = function () { if (c.checked) CF.picked[c.dataset.pl] = 1; else delete CF.picked[c.dataset.pl]; draw(); }; });
  $('#pall').onclick = function () { LIST.forEach(function (p) { CF.picked[p.key] = 1; }); panel(); draw(); };
  $('#pnone').onclick = function () { CF.picked = {}; panel(); draw(); };
  var ref = function () { refreshList(); panel(); draw(); };
  SE.$$('[data-f]').forEach(function (el) { el.onchange = function () { var v = el.value; if (!v || v === 'all') delete CF.filters[el.dataset.f]; else CF.filters[el.dataset.f] = v; ref(); }; });
  SE.$$('[data-ft]').forEach(function (el) { el.onchange = function () { var a = SE.$$('[data-ft]').filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.ft; }); if (a.length) CF.filters.types = a; else delete CF.filters.types; ref(); }; });
  $('#from').onchange = function () { CF.from = this.value; ref(); }; $('#to').onchange = function () { CF.to = this.value; ref(); };
  $('#src').onchange = function () { CF.src = this.value; ref(); };
  $('#fclear').onclick = function () { CF.filters = {}; CF.from = ''; CF.to = ''; CF.src = 'all'; ref(); };
  $('#tpl').onchange = function () {
    var v = this.value; if (!v) return;
    if (v[0] === 'b') { CF.mods = clone(PRO.TEMPLATES[CF.role][v.slice(2)].mods); open = {}; panel(); draw(); }
    else SE.store.get('tpl', v.slice(2)).then(function (r) { CF.mods = clone(r.data.mods); open = {}; panel(); draw(); });
  };
  $('#savetpl').onclick = function () { var n = prompt('Template name'); if (!n) return; var id = 't' + Date.now().toString(36); SE.store.put('tpl', { id: id, name: n, mode: 'pro', role: CF.role }, { mods: CF.mods, role: CF.role }).then(function () { TPLS.push({ id: id, name: n, mode: 'pro', role: CF.role }); panel(); SE.toast('Template saved'); }); };
  $('#addm').onchange = function () { if (!this.value) return; var d = PRO.MODS[this.value]; CF.mods.push({ id: this.value, w: d.w, opts: {} }); open[CF.mods.length - 1] = true; panel(); draw(); };
  SE.$$('#mods .mod').forEach(function (el) {
    var i = +el.dataset.i, m = CF.mods[i];
    el.querySelector('.on').onchange = function () { m.on = this.checked; panel(); draw(); };
    el.querySelector('.up').onclick = function () { if (i > 0) { CF.mods.splice(i - 1, 0, CF.mods.splice(i, 1)[0]); open = {}; panel(); draw(); } };
    el.querySelector('.dn').onclick = function () { if (i < CF.mods.length - 1) { CF.mods.splice(i + 1, 0, CF.mods.splice(i, 1)[0]); open = {}; panel(); draw(); } };
    el.querySelector('.ex').onclick = function () { open[i] = !open[i]; panel(); };
    var rm = el.querySelector('.rm'); if (rm) rm.onclick = function () { CF.mods.splice(i, 1); open = {}; panel(); draw(); };
    var wd = el.querySelector('.wd'); if (wd) wd.onchange = function () { m.w = +this.value; draw(); };
    SE.$$('[data-k]', el).forEach(function (inp) { var h = function () { m.opts = m.opts || {}; var k = inp.dataset.k; m.opts[k] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? (inp.value === '' ? '' : +inp.value) : inp.value); later(); }; inp.oninput = h; inp.onchange = function () { h(); if (inp.tagName === 'SELECT') panel(); }; });
  });
}
