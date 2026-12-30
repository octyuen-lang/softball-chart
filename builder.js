var D, MODELS = {}, TPLS = [], DOCS = [], esc = SE.esc, $ = SE.$, R = SE.R;
var CFG = { name: '', opp: '', from: '', to: '', src: 'all', last: 0, title: '', date: '', mods: [] }, open = {}, timer, PACK = { id: '', name: '', reports: [] };
var MODE = window.MODE || 'pre', POST = MODE === 'post';
if (POST) { R.MODULES = R.PMODULES; R.TEMPLATES = R.PTEMPLATES; }
CFG.gid = ''; CFG.focus = 'ours'; CFG.filters = {}; CFG.style = { accent: 'blue', density: 'normal', orient: 'portrait' }; CFG.mode = MODE;
var tnk = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
function matchTeam(name, teams) { var k = tnk(name); if (!k) return ''; var a = teams.filter(function (t) { return tnk(t) === k; })[0] || teams.filter(function (t) { return tnk(t).indexOf(k) >= 0 || k.indexOf(tnk(t)) >= 0; })[0]; return a || name; }
SE.boot(function () {
  return SE.load().then(function (d) {
    D = d; return Promise.all([SE.store.list('model').then(function (m) { return SE.store.many('model', m.map(function (x) { return x.id; })); }), SE.store.list('tpl'), SE.store.list('doc')]);
  }).then(function (r) {
    r[0].forEach(function (x) { MODELS[x.meta.id] = Object.assign({ name: x.meta.name }, x.data); }); TPLS = r[1].filter(function (t) { return (t.mode || 'pre') === MODE; }); DOCS = r[2].filter(function (d) { return d.type === 'pack' ? !POST : (d.mode || 'pre') === MODE; });
    var teams = R.teams(D.pitches), qs = new URLSearchParams(location.search);
    if (POST) {
      var gl = R.games(D); CFG.gid = qs.get('gid') || (gl[0] && gl[0].gid) || ''; CFG.date = (gl.filter(function (g) { return g.gid === CFG.gid; })[0] || {}).date || new Date().toISOString().slice(0, 10); CFG.mods = clone(R.TEMPLATES.game.mods);
    } else {
    CFG.opp = qs.get('opp') ? matchTeam(qs.get('opp'), teams) : (teams[0] || ''); CFG.date = qs.get('date') || new Date().toISOString().slice(0, 10); CFG.mods = clone(R.TEMPLATES.defense.mods);
    if (qs.get('last')) CFG.last = +qs.get('last') || 0;
    if (qs.get('prep')) { CFG.mods = clone(R.TEMPLATES.full.mods); if (CFG.mods[0]) CFG.mods[0].opts = { sub: qs.get('sub') || 'Series prep' }; }
    }
    if (qs.get('doc')) return loadDoc(qs.get('doc')); panel(); draw();
  });
});
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function ctx() {
  if (POST) return R.postContext(D, CFG.gid, { src: CFG.src, filters: CFG.filters, models: MODELS, focus: CFG.focus, title: CFG.title, sessions: CFG.sessions });
  return R.context(D, CFG.opp, { from: CFG.from, to: CFG.to, src: CFG.src, models: MODELS, title: CFG.title, date: CFG.date, last: CFG.last, filters: CFG.filters });
}
function applyStyle() {
  var st = CFG.style || {}, sh = $('#sheet'); sh.className = 'sheet acc-' + (st.accent || 'blue') + ' den-' + (st.density || 'normal') + (POST ? ' post' : '');
  var el = document.getElementById('pgstyle'); if (!el) { el = document.createElement('style'); el.id = 'pgstyle'; document.head.appendChild(el); }
  el.textContent = '@media print{@page{size:letter ' + (st.orient || 'portrait') + ';margin:.4in}}';
}
function draw() {
  var c = ctx(), teams = R.teams(D.pitches); applyStyle();
  if (POST) {
    if (!D.pitches.length) $('#sheet').innerHTML = '<div class="mempty">No pitch data yet. Sync TrackMan or chart a game, or switch on the demo data to design a template.</div>';
    else if (c.empty || (!c.cal.bats.length && !c.cal.pits.length && !c.them.bats.length && !c.them.pits.length)) $('#sheet').innerHTML = '<div class="mempty">No pitches match this game and these filters.</div>';
    else $('#sheet').innerHTML = R.render(CFG.mods, c);
    $('#bar').innerHTML = '<span class="mut">' + (c.game ? esc(R.gameLabel(c.game)) : '') + '</span><span style="flex:1"></span><button class="pri" id="print">Print / Save as PDF</button>';
    $('#print').onclick = function () { window.print(); }; return;
  }
  if (!D.pitches.length) $('#sheet').innerHTML = '<div class="mempty">No TrackMan data yet. Upload or sync files on the Data page, or switch on the demo data to design a template.</div>';
  else if (!c.bats.length && !c.pits.length) $('#sheet').innerHTML = '<div class="mempty">No pitches found for “' + esc(CFG.opp) + '” in this date range.</div>';
  else $('#sheet').innerHTML = R.render(CFG.mods, c);
  $('#bar').innerHTML = '<span class="mut">' + c.bats.length + ' pitches by their hitters · ' + c.pits.length + ' by their pitchers</span><span style="flex:1"></span><button class="pri" id="print">Print / Save as PDF</button>';
  $('#print').onclick = function () { window.print(); };
}
function later() { clearTimeout(timer); timer = setTimeout(draw, 200); }

function preTop(teams) {
  return '<label>Opponent<select id="opp">' + SE.opts(teams.length ? teams : ['(no teams yet)'], CFG.opp) + '</select></label><div class="row" style="margin-top:6px"><label>From<input type="date" id="from" value="' + esc(CFG.from) + '" style="width:140px"></label><label>To<input type="date" id="to" value="' + esc(CFG.to) + '" style="width:140px"></label></div>' +
    '<label style="margin-top:6px">Only their last N games (0 = all)<input type="number" id="lastn" min="0" value="' + (CFG.last || 0) + '" style="width:110px"></label>';
}
function postTop() {
  var gl = R.games(D);
  return '<label>Game<select id="game">' + SE.opts(gl.map(function (g) { return [g.gid, R.gameLabel(g)]; }), CFG.gid) + '</select></label>' +
    '<label style="margin-top:6px">Focus team (for shared sections)<select id="focus">' + SE.opts([['ours', 'Cal'], ['theirs', 'Opponent']], CFG.focus) + '</select></label>' +
    '<label style="margin-top:6px;flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="sess" ' + (CFG.sessions ? 'checked' : '') + ' style="min-height:0"> Include bullpen / cage sessions in the list</label>';
}
var FTYPES = ['Riseball', 'DropBall', 'Changeup', 'Curveball', 'Screwball', 'Fastball'];
function filtersHTML() {
  var F = CFG.filters = CFG.filters || {}, n = R.hasFilters(F);
  var sel = function (k, label, opts) { return '<label>' + label + '<select data-f="' + k + '">' + SE.opts(opts, F[k] || 'all') + '</select></label>'; };
  return '<details class="fdet"' + (n ? ' open' : '') + '><summary>Filters' + (n ? ' <span class="fon">on</span>' : '') + '</summary><div class="sub">Apply to every section of this report.</div>' +
    '<div class="row">' + sel('bs', 'Batter side', [['all', 'All'], ['R', 'Right'], ['L', 'Left']]) + sel('ph', 'Pitcher hand', [['all', 'All'], ['R', 'Right'], ['L', 'Left']]) + '</div>' +
    '<div class="row">' + sel('cnt', 'Count', [['all', 'All'], ['first', 'First pitch'], ['hitter', 'Hitter counts'], ['even', 'Even counts'], ['pitcher', 'Pitcher counts'], ['two', '2 strikes'], ['lt2', 'Less than 2 strikes'], ['full', 'Full count']]) + sel('res', 'Pitch result', [['all', 'All'], ['swing', 'Swings'], ['whiff', 'Misses'], ['strike', 'Strikes'], ['ball', 'Balls'], ['inplay', 'In play'], ['paend', 'PA-ending']]) + '</div>' +
    '<div class="row">' + sel('zone', 'Zone', [['all', 'All'], ['in', 'In zone'], ['out', 'Out of zone']]) + '</div>' +
    '<div class="row"><label>Inning from<input type="number" min="1" data-f="inn1" value="' + (F.inn1 || '') + '" style="width:70px"></label><label>to<input type="number" min="1" data-f="inn2" value="' + (F.inn2 || '') + '" style="width:70px"></label><label>Velo from<input type="number" data-f="v1" value="' + (F.v1 || '') + '" style="width:70px"></label><label>to<input type="number" data-f="v2" value="' + (F.v2 || '') + '" style="width:70px"></label></div>' +
    '<div class="fty">' + FTYPES.map(function (t) { return '<label><input type="checkbox" data-ft="' + t + '" ' + ((F.types || []).indexOf(t) >= 0 ? 'checked' : '') + ' style="min-height:0"><i style="background:' + SE.V.tcol(t) + '"></i>' + SE.V.shortType(t) + '</label>'; }).join('') + '</div><button class="sm" id="fclear">Clear filters</button></details>';
}
function styleHTML() {
  var st = CFG.style = CFG.style || { accent: 'blue', density: 'normal', orient: 'portrait' };
  var sel = function (k, label, opts) { return '<label>' + label + '<select data-s="' + k + '">' + SE.opts(opts, st[k]) + '</select></label>'; };
  return '<details class="fdet"><summary>Look and layout</summary><div class="row">' + sel('accent', 'Accent', [['blue', 'Cal blue'], ['gold', 'Gold'], ['gray', 'Charcoal']]) + sel('density', 'Density', [['normal', 'Normal'], ['compact', 'Compact']]) + sel('orient', 'Page', [['portrait', 'Portrait'], ['landscape', 'Landscape']]) + '</div></details>';
}
function wireFilters() {
  SE.$$('[data-f]').forEach(function (el) { el.onchange = function () { var v = el.value; if (!v || v === 'all') delete CFG.filters[el.dataset.f]; else CFG.filters[el.dataset.f] = v; panelFilterTag(); draw(); }; });
  SE.$$('[data-ft]').forEach(function (el) { el.onchange = function () { var a = SE.$$('[data-ft]').filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.ft; }); if (a.length) CFG.filters.types = a; else delete CFG.filters.types; panelFilterTag(); draw(); }; });
  if ($('#fclear')) $('#fclear').onclick = function () { CFG.filters = {}; panel(); draw(); };
  SE.$$('[data-s]').forEach(function (el) { el.onchange = function () { CFG.style[el.dataset.s] = el.value; draw(); }; });
  if ($('#game')) $('#game').onchange = function () { CFG.gid = this.value; var g = R.games(D).filter(function (x) { return x.gid === CFG.gid; })[0]; if (g) CFG.date = g.date; draw(); };
  if ($('#focus')) $('#focus').onchange = function () { CFG.focus = this.value; draw(); };
  if ($('#sess')) $('#sess').onchange = function () { CFG.sessions = this.checked; panel(); draw(); };
}
function panelFilterTag() { var s = document.querySelector('.fdet summary'); if (s) s.innerHTML = 'Filters' + (R.hasFilters(CFG.filters) ? ' <span class="fon">on</span>' : ''); }
function panel() {
  var teams = R.teams(D.pitches); if (CFG.opp && teams.indexOf(CFG.opp) < 0) teams.unshift(CFG.opp);
  var top = POST ? postTop() : preTop(teams);
  var h = '<h3>Report</h3>' + top +
    '<label style="margin-top:6px">Data source<select id="src">' + SE.opts([['all', 'TrackMan + charted games'], ['tm', 'TrackMan only'], ['chart', 'Charted games only']], CFG.src) + '</select></label>' +
    (POST ? '' : '<label style="margin-top:6px">Date shown on report<input type="date" id="rdate" value="' + esc(CFG.date) + '"></label>') + filtersHTML() + styleHTML() +
    '<h3 style="margin-top:14px">Start from</h3><div class="row"><select id="tpl" style="flex:1"><option value="">Choose a template…</option>' + Object.keys(R.TEMPLATES).map(function (k) { return '<option value="b:' + k + '">' + esc(R.TEMPLATES[k].name) + '</option>'; }).join('') + TPLS.map(function (t) { return '<option value="s:' + esc(t.id) + '">' + esc(t.name) + ' (saved)</option>'; }).join('') + '</select><button id="savetpl" class="sm">Save as template</button></div>' +
    '<h3 style="margin-top:14px">Sections</h3><div id="mods">' + CFG.mods.map(modHTML).join('') + '</div><div class="row" style="margin-top:6px"><select id="addm" style="flex:1"><option value="">Add a section…</option>' + Object.keys(R.MODULES).map(function (k) { return '<option value="' + k + '">' + esc(R.MODULES[k].label) + '</option>'; }).join('') + '</select></div>' +
    (POST ? '' : '<h3 style="margin-top:14px">Report pack</h3><div class="sub">Bundle several reports for this opponent into one printable PDF.</div><div id="packbox">' + packHTML() + '</div>') +
    '<h3 style="margin-top:14px">Save this report</h3><div class="row"><input id="rname" placeholder="e.g. Stanford series, Feb 20" value="' + esc(CFG.name) + '" style="flex:1"><button id="saverep" class="go sm">Save</button></div>' +
    (DOCS.filter(function (d) { return d.type !== 'pack'; }).length ? '<div style="margin-top:8px">' + DOCS.filter(function (d) { return d.type !== 'pack'; }).sort(function (a, b) { return b.updated - a.updated; }).map(function (d) { return '<div class="row" style="justify-content:space-between;margin:3px 0"><a href="#" data-doc="' + esc(d.id) + '">' + esc(d.name) + '</a><button class="sm danger" data-del="' + esc(d.id) + '">×</button></div>'; }).join('') + '</div>' : '');
  $('#side').innerHTML = h; wire();
}
function modHTML(m, i) {
  var mod = R.MODULES[m.id], o = Object.assign(R.defaultOpts(m.id), m.opts || {}), isOpen = open[i];
  return '<div class="mod' + (m.on === false ? ' off' : '') + '" data-i="' + i + '"><div class="mh2"><input type="checkbox" class="on" ' + (m.on === false ? '' : 'checked') + ' style="min-height:0;width:16px"><b>' + esc(m.heading || mod.label) + '</b><button class="up" title="Move up">↑</button><button class="dn" title="Move down">↓</button><button class="ex" title="Options">' + (isOpen ? '▴' : '⚙') + '</button></div>' +
    (isOpen ? '<div class="mo"><div class="sub">' + esc(mod.desc) + '</div><label>Section heading<input class="hd_" value="' + esc(m.heading || '') + '" placeholder="' + esc(mod.label) + '"></label><label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" class="pb" ' + (m.pb ? 'checked' : '') + ' style="min-height:0"> Start on a new page</label>' +
      (mod.opts || []).map(function (d) {
        var v = o[d.k], id = 'o_' + d.k;
        if (d.type === 'select') return '<label>' + esc(d.label) + '<select data-k="' + d.k + '">' + SE.opts(d.choices, v) + '</select></label>';
        if (d.type === 'check') return '<label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-k="' + d.k + '" ' + (v ? 'checked' : '') + ' style="min-height:0"> ' + esc(d.label) + '</label>';
        if (d.type === 'area') return '<label>' + esc(d.label) + '<textarea data-k="' + d.k + '">' + esc(v || '') + '</textarea></label>';
        return '<label>' + esc(d.label) + '<input data-k="' + d.k + '" type="' + (d.type === 'number' ? 'number' : 'text') + '" value="' + esc(v == null ? '' : v) + '"></label>';
      }).join('') + '<button class="sm danger rm">Remove section</button></div>' : '') + '</div>';
}
function wire() {
  wireFilters(); if (!POST) wirePack(); if ($('#opp')) $('#opp').onchange = function () { CFG.opp = this.value; draw(); };
  $('#src').onchange = function () { CFG.src = this.value; draw(); }; if ($('#lastn')) $('#lastn').onchange = function () { CFG.last = +this.value || 0; draw(); };
  if ($('#from')) { $('#from').onchange = function () { CFG.from = this.value; draw(); }; $('#to').onchange = function () { CFG.to = this.value; draw(); }; $('#rdate').onchange = function () { CFG.date = this.value; draw(); }; }
  $('#tpl').onchange = function () {
    var v = this.value; if (!v) return;
    if (v[0] === 'b') { CFG.mods = clone(R.TEMPLATES[v.slice(2)].mods); open = {}; panel(); draw(); }
    else SE.store.get('tpl', v.slice(2)).then(function (r) { CFG.mods = clone(r.data.mods); open = {}; panel(); draw(); });
  };
  $('#savetpl').onclick = function () { var n = prompt('Template name'); if (!n) return; var id = 't' + Date.now().toString(36); SE.store.put('tpl', { id: id, name: n, mode: MODE }, { mods: CFG.mods }).then(function () { TPLS.push({ id: id, name: n, mode: MODE }); panel(); SE.toast('Template saved'); }); };
  $('#addm').onchange = function () { if (!this.value) return; CFG.mods.push({ id: this.value, pb: this.value !== 'notes' && this.value !== 'snapshot' }); open[CFG.mods.length - 1] = true; panel(); draw(); };
  SE.$$('#mods .mod').forEach(function (el) {
    var i = +el.dataset.i, m = CFG.mods[i];
    el.querySelector('.on').onchange = function () { m.on = this.checked; panel(); draw(); };
    el.querySelector('.up').onclick = function () { if (i > 0) { CFG.mods.splice(i - 1, 0, CFG.mods.splice(i, 1)[0]); open = {}; panel(); draw(); } };
    el.querySelector('.dn').onclick = function () { if (i < CFG.mods.length - 1) { CFG.mods.splice(i + 1, 0, CFG.mods.splice(i, 1)[0]); open = {}; panel(); draw(); } };
    el.querySelector('.ex').onclick = function () { open[i] = !open[i]; panel(); };
    var rm = el.querySelector('.rm'); if (rm) rm.onclick = function () { CFG.mods.splice(i, 1); open = {}; panel(); draw(); };
    var hd = el.querySelector('.hd_'); if (hd) hd.oninput = function () { m.heading = this.value; later(); };
    var pb = el.querySelector('.pb'); if (pb) pb.onchange = function () { m.pb = this.checked; draw(); };
    SE.$$('[data-k]', el).forEach(function (inp) { var h = function () { m.opts = m.opts || {}; var k = inp.dataset.k; m.opts[k] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? (inp.value === '' ? '' : +inp.value) : inp.value); later(); }; inp.oninput = h; inp.onchange = h; });
  });
  $('#saverep').onclick = function () {
    var n = $('#rname').value.trim() || ((CFG.opp || 'Game') + ' ' + CFG.date); CFG.name = n; var id = CFG.id || 'd' + Date.now().toString(36); CFG.id = id;
    CFG.mode = MODE; SE.store.put('doc', { id: id, name: n, opp: CFG.opp, mode: MODE }, CFG).then(function () { DOCS = DOCS.filter(function (d) { return d.id !== id; }); DOCS.push({ id: id, name: n, mode: MODE, updated: Date.now() }); panel(); SE.toast('Report saved'); });
  };
  SE.$$('[data-doc]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); loadDoc(a.dataset.doc); }; });
  SE.$$('[data-del]').forEach(function (b) { b.onclick = function () { if (confirm('Delete this saved report?')) SE.store.del('doc', b.dataset.del).then(function () { DOCS = DOCS.filter(function (d) { return d.id !== b.dataset.del; }); panel(); }); }; });
}
function packHTML() {
  var packs = DOCS.filter(function (d) { return d.type === 'pack'; });
  return '<div class="row"><input id="pname" placeholder="Pack name, e.g. Syracuse series" value="' + esc(PACK.name || (CFG.opp ? CFG.opp + ' series pack' : '')) + '" style="flex:1"></div>' +
    '<div style="margin:6px 0">' + (PACK.reports.length ? PACK.reports.map(function (r, i) { return '<div class="row" style="justify-content:space-between;margin:2px 0"><span>' + (i + 1) + '. ' + esc(r.name) + '</span><button class="sm danger" data-prm="' + i + '">×</button></div>'; }).join('') : '<span class="sub">No reports in this pack yet.</span>') + '</div>' +
    '<div class="row"><button class="sm" id="padd">Add current report</button><button class="sm" id="pstd">Add standard set</button></div>' +
    '<div class="row" style="margin-top:6px"><button class="go sm" id="psave">Save and open pack</button></div>' +
    (packs.length ? '<div style="margin-top:6px">' + packs.map(function (d) { return '<div class="row" style="justify-content:space-between;margin:2px 0"><a href="pack.html?id=' + encodeURIComponent(d.id) + '">' + esc(d.name) + '</a><button class="sm danger" data-pdel="' + esc(d.id) + '">×</button></div>'; }).join('') + '</div>' : '');
}
function wirePack() {
  var rd = function () { PACK.name = $('#pname').value; };
  $('#padd').onclick = function () { rd(); var n = prompt('Name for this report in the pack', (CFG.title || R.TEMPLATES.defense.name)); if (!n) return; PACK.reports.push({ name: n, mods: clone(CFG.mods) }); packRedraw(); };
  $('#pstd').onclick = function () { rd(); ['offense', 'defense'].forEach(function (k) { PACK.reports.push({ name: R.TEMPLATES[k].name, mods: clone(R.TEMPLATES[k].mods) }); }); packRedraw(); };
  SE.$$('[data-prm]').forEach(function (b) { b.onclick = function () { rd(); PACK.reports.splice(+b.dataset.prm, 1); packRedraw(); }; });
  SE.$$('[data-pdel]').forEach(function (b) { b.onclick = function () { if (confirm('Delete this pack?')) SE.store.del('doc', b.dataset.pdel).then(function () { DOCS = DOCS.filter(function (d) { return d.id !== b.dataset.pdel; }); packRedraw(); }); }; });
  $('#psave').onclick = function () {
    rd(); if (!PACK.reports.length) { SE.toast('Add at least one report first'); return; }
    var n = PACK.name || (CFG.opp + ' series pack'), id = PACK.id || 'p' + Date.now().toString(36); PACK.id = id; PACK.name = n;
    SE.store.put('doc', { id: id, name: n, opp: CFG.opp, type: 'pack' }, { opp: CFG.opp, from: CFG.from, to: CFG.to, src: CFG.src, last: CFG.last, date: CFG.date, name: n, reports: PACK.reports }).then(function () {
      DOCS = DOCS.filter(function (d) { return d.id !== id; }); DOCS.push({ id: id, name: n, type: 'pack', updated: Date.now() }); location.href = 'pack.html?id=' + encodeURIComponent(id); });
  };
}
function packRedraw() { $('#packbox').innerHTML = packHTML(); wirePack(); }
function loadDoc(id) {
  if ((DOCS.filter(function (d) { return d.id === id; })[0] || {}).type === 'pack') { location.href = 'pack.html?id=' + encodeURIComponent(id); return Promise.resolve(); } return SE.store.get('doc', id).then(function (r) { CFG = Object.assign({ name: '', opp: '', from: '', to: '', mods: [], filters: {}, style: { accent: 'blue', density: 'normal', orient: 'portrait' }, gid: '', focus: 'ours' }, r.data, { id: id }); open = {}; panel(); draw(); }); }
