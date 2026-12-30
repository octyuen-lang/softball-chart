/* Parsers: box-score HTML (NCAA / Sidearm style) and TrackMan CSV -> normalized records. */
(function () {
  var SE = window.SE = window.SE || {};
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var txt = function (el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); };

  /* ---------- names ---------- */
  SE.cleanName = function (s) {
    s = String(s || '').replace(/\s+/g, ' ').trim().replace(/^[a-z0-9]{1,2}-\s*/i, '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
    if (s.indexOf(',') > 0) { var p = s.split(','); s = (p.slice(1).join(' ').trim() + ' ' + p[0].trim()).trim(); }
    return s.replace(/\s+/g, ' ');
  };
  /* Roster-aware matching: "J. Koontz", "Koontz, J." or just "Koontz" resolve to the roster's "Jayda Koontz" when it is unambiguous. */
  var RIDX = null;
  function rosterIndex() {
    if (RIDX || !window.ROSTER) return RIDX;
    RIDX = ROSTER.map(function (r) { var k = String(r.name).toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(), t = k.split(' '); return { key: k, first: t[0], last: t.slice(1).join(' ') }; });
    return RIDX;
  }
  function rosterKey(k) {
    var ix = rosterIndex(); if (!ix || !k) return k;
    for (var i = 0; i < ix.length; i++) if (ix[i].key === k) return k;
    var t = k.split(' '), hit = [];
    ix.forEach(function (r) {
      if (t.length >= 2 && t[0].length === 1 && r.last === t.slice(1).join(' ') && r.first[0] === t[0]) hit.push(r);       // "j koontz"
      else if (t.length >= 2 && t[t.length - 1].length === 1 && r.last === t.slice(0, -1).join(' ') && r.first[0] === t[t.length - 1]) hit.push(r); // "koontz j"
      else if (k === r.last) hit.push(r);                                                                                   // "koontz"
    });
    return hit.length === 1 ? hit[0].key : k;
  }
  SE.nameKey = function (s, team) {
    var k = SE.cleanName(s).toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
    var al = (SE.cfg && SE.cfg.nameAlias) || {}; if (al[k]) return al[k];
    if (team && !(SE.isOurs(team) || /\b(cal|california|berkeley)\b/i.test(team))) return k;   // never map an opponent onto our roster
    return rosterKey(k);
  };
  /* What kind of TrackMan session is this? game | bullpen | practice (guess from who is hitting and pitching) */
  SE.guessKind = function (data) {
    var h = data.h, ip = h.indexOf('pt'), ib = h.indexOf('bt'), ibat = h.indexOf('bat'), g = 0, n = 0, nb = 0;
    data.r.forEach(function (r) { n++; var pt = String(r[ip] || ''), bt = String(r[ib] || ''); if (!r[ibat]) nb++; if (pt && bt && pt.toLowerCase() !== bt.toLowerCase()) g++; });
    if (!n) return 'game'; if (g / n > .5) return 'game'; if (nb / n > .5) return 'bullpen'; return 'practice';
  };
  SE.KINDS = [['game', 'Game'], ['bullpen', 'Bullpen'], ['cage', 'Cage / batting practice'], ['practice', 'Practice / scrimmage']];
  SE.isOurs = function (team) {
    var t = String(team || '').trim().toLowerCase(); if (!t) return false;
    return ((SE.cfg && SE.cfg.ourTeam) || []).some(function (a) { return a.toLowerCase() === t; });
  };

  /* ---------- box score ---------- */
  function rowsOf(t) { return Array.prototype.slice.call(t.rows).map(function (tr) { return Array.prototype.slice.call(tr.cells).map(txt); }); }
  var BAT = { ab: 'ab', r: 'r', h: 'h', rbi: 'rbi', bb: 'bb', so: 'so', k: 'so', '2b': 'd', '3b': 't', hr: 'hr', sb: 'sb', cs: 'cs', hbp: 'hbp', sf: 'sf', sh: 'sh', lob: 'lob', gdp: 'gdp', ibb: 'ibb', dp: 'gdp', tb: 'tb' };
  var PIT = { ip: 'ip', h: 'h', r: 'r', er: 'er', bb: 'bb', so: 'so', k: 'so', hr: 'hr', bf: 'bf', np: 'np', ab: 'ab', wp: 'wp', hbp: 'hbp', ibb: 'ibb', '2b': 'd', '3b': 't', 'p': 'np', pitches: 'np', fo: 'fo', go: 'go' };
  var num = function (v) { var n = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; };

  function findHeader(rows, need) {
    for (var i = 0; i < Math.min(rows.length, 4); i++) {
      var low = rows[i].map(function (c) { return c.toLowerCase().trim(); });
      if (need.every(function (n) { return low.indexOf(n) >= 0; })) return i;
    }
    return -1;
  }
  function nearestHeading(t) {
    var cap = t.querySelector('caption'); if (cap && txt(cap)) return txt(cap);
    var el = t, hops = 0;
    while (el && hops < 6) {
      var s = el.previousElementSibling;
      while (s && hops < 6) {
        if (/^(H[1-6]|CAPTION|STRONG|B|SPAN|P|DIV)$/.test(s.tagName) && !s.querySelector('table')) { var x = txt(s); if (x && x.length < 80) return x; }
        s = s.previousElementSibling; hops++;
      }
      el = el.parentElement; hops++;
    }
    return '';
  }
  function parseBatting(rows, h) {
    var head = rows[h].map(function (c) { return c.toLowerCase().trim(); }), map = {}, nameCol = -1, posCol = -1;
    head.forEach(function (c, i) {
      if (BAT[c] && map[BAT[c]] == null) map[BAT[c]] = i;
      if (nameCol < 0 && /^(player|name|batter|hitters?)$/.test(c)) nameCol = i;
      if (posCol < 0 && /^(pos|p)$/.test(c) && i !== map.ab) posCol = i;
    });
    if (nameCol < 0) nameCol = head.indexOf('pos') === 0 ? 1 : 0;
    if (posCol < 0 && head.indexOf('pos') >= 0) posCol = head.indexOf('pos');
    var out = [];
    rows.slice(h + 1).forEach(function (r) {
      var nm = SE.cleanName(r[nameCol] || ''); if (!nm || /^(totals?|team)$/i.test(nm) || r.length < 4) return;
      var o = { name: nm, pos: posCol >= 0 ? (r[posCol] || '') : '' };
      Object.keys(map).forEach(function (k) { o[k] = num(r[map[k]]); });
      if (o.ab == null) return;
      out.push(o);
    });
    return { players: out, cols: Object.keys(map).length, hdr0: rows[h][0] };
  }
  function parsePitching(rows, h) {
    var head = rows[h].map(function (c) { return c.toLowerCase().trim(); }), map = {}, nameCol = -1;
    head.forEach(function (c, i) {
      if (PIT[c] && map[PIT[c]] == null && c !== 'p') map[PIT[c]] = i;
      if (nameCol < 0 && /^(player|name|pitcher|pitchers)$/.test(c)) nameCol = i;
    });
    if (nameCol < 0) nameCol = 0;
    var out = [];
    rows.slice(h + 1).forEach(function (r) {
      var raw = r[nameCol] || '', nm = SE.cleanName(raw.replace(/\s*\(\s*[WLS][^)]*\)\s*/i, ' ')); if (!nm || /^(totals?|team)$/i.test(nm) || r.length < 4) return;
      var o = { name: nm, dec: (raw.match(/\(\s*([WLS])\b/i) || [])[1] || '' };
      Object.keys(map).forEach(function (k) { o[k] = k === 'ip' ? SE.ipToOuts(r[map[k]]) / 3 : num(r[map[k]]); });
      out.push(o);
    });
    return { players: out, cols: Object.keys(map).length, hdr0: rows[h][0] };
  }
  // "6.1" means 6 1/3 innings; returns outs
  SE.ipToOuts = function (v) { var s = String(v || '0').trim(), p = s.split('.'); return (parseInt(p[0], 10) || 0) * 3 + (parseInt(p[1], 10) || 0); };
  SE.outsToIP = function (o) { return Math.floor(o / 3) + (o % 3) / 10; };

  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  SE.findDate = function (text) {
    var m, p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    if ((m = text.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/))) return m[0];
    if ((m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/))) return m[3] + '-' + p2(+m[1]) + '-' + p2(+m[2]);
    if ((m = text.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/i))) return m[3] + '-' + p2(MONTHS[m[1].toLowerCase()]) + '-' + p2(+m[2]);
    return '';
  };

  // Returns {teams:[{name,runs,hits,err}], batting:[[..],[..]] by team order, pitching:[..], date, warnings[]}
  SE.parseBox = function (html) {
    var doc = new DOMParser().parseFromString(html, 'text/html'), warn = [];
    var tables = Array.prototype.slice.call(doc.querySelectorAll('table')), bat = [], pit = [], teams = [];
    tables.forEach(function (t) {
      var rows = rowsOf(t); if (rows.length < 2) return;
      var hb = findHeader(rows, ['ab', 'h']), hp = findHeader(rows, ['ip', 'er']);
      if (hb >= 0 && hp < 0) { var b = parseBatting(rows, hb); if (b.players.length) bat.push({ t: t, p: b, head: nearestHeading(t), first: b.hdr0 }); }
      else if (hp >= 0) { var q = parsePitching(rows, hp); if (q.players.length) pit.push({ t: t, p: q, head: nearestHeading(t), first: q.hdr0 }); }
      else {
        var hl = findHeader(rows, ['r', 'h', 'e']);
        if (hl >= 0 && teams.length < 2) {
          var hh = rows[hl].map(function (c) { return c.toLowerCase().trim(); }), ri = hh.lastIndexOf('r'), hi = hh.lastIndexOf('h'), ei = hh.lastIndexOf('e');
          rows.slice(hl + 1, hl + 3).forEach(function (r) { if (r[0] && r.length > 3) teams.push({ name: SE.cleanName(r[0]).replace(/\s*\(\d+-\d+.*\)$/, '').trim(), runs: num(r[ri]), hits: num(r[hi]), err: num(r[ei]) }); });
        }
      }
    });
    function group(list) { // group tables by team: heading/name match, else overlap of player names, in document order
      var gs = [];
      list.forEach(function (x) {
        var names = x.p.players.map(function (p) { return SE.nameKey(p.name); }), g = null;
        gs.forEach(function (c) { if (!g && names.filter(function (n) { return c.names.indexOf(n) >= 0; }).length >= Math.max(2, names.length * 0.4)) g = c; });
        if (!g) { g = { names: [], tables: [] }; gs.push(g); }
        g.tables.push(x); names.forEach(function (n) { if (g.names.indexOf(n) < 0) g.names.push(n); });
      });
      return gs;
    }
    var bg = group(bat), pg = group(pit);
    var best = function (g) { return g.tables.slice().sort(function (a, b) { return b.p.cols - a.p.cols || b.p.players.length - a.p.players.length; })[0]; };
    // merge the summary table's players into the best table if it has players the best lacks
    var batting = bg.map(function (g) {
      var b = best(g), have = {}; b.p.players.forEach(function (p) { have[SE.nameKey(p.name)] = 1; });
      g.tables.forEach(function (o) { if (o !== b) o.p.players.forEach(function (p) { if (!have[SE.nameKey(p.name)]) { b.p.players.push(p); have[SE.nameKey(p.name)] = 1; } }); });
      return { head: g.tables.map(function (x) { return x.head + ' ' + x.first; }).join(' '), players: b.p.players };
    });
    var pitching = pg.map(function (g) { var b = best(g); return { head: g.tables.map(function (x) { return x.head + ' ' + x.first; }).join(' '), players: b.p.players }; });
    // order teams: line score first; match batting/pitching groups to team names by heading text, else by order
    var names = teams.map(function (t) { return t.name; });
    function assign(groups) {
      var res = [null, null];
      groups.forEach(function (g, gi) {
        var hit = -1; names.forEach(function (n, i) { if (hit < 0 && n && norm(g.head).indexOf(norm(n)) >= 0 && !res[i]) hit = i; });
        if (hit < 0 && gi < 2 && !res[gi]) hit = gi;
        if (hit >= 0) res[hit] = g;
      });
      return res;
    }
    if (!teams.length) { warn.push('No line score found, so team names and final score are blank. Enter them below.'); teams = [{ name: '', runs: 0 }, { name: '', runs: 0 }]; names = ['', '']; }
    if (!bg.length) warn.push('No batting table was recognized in that page.');
    if (!pg.length) warn.push('No pitching table was recognized in that page.');
    var B = assign(batting), P = assign(pitching), text = txt(doc.body || doc.documentElement);
    return {
      teams: teams.slice(0, 2), batting: B, pitching: P, date: SE.findDate((doc.title || '') + ' ' + text.slice(0, 4000)) || SE.findDate(text), warnings: warn,
      title: (doc.title || '').trim()
    };
  };

  /* Turn a parse result into a stored game record. */
  SE.boxToGame = function (pr, opt) {
    opt = opt || {};
    var ci = opt.calIndex != null ? opt.calIndex : (SE.isOurs(pr.teams[0].name) ? 0 : (SE.isOurs(pr.teams[1].name) ? 1 : -1));
    if (ci < 0) ci = 1;
    var oi = 1 - ci, cal = pr.teams[ci], opp = pr.teams[oi];
    var g = {
      date: opt.date || pr.date || '', opp: opt.opp || opp.name || 'Opponent', home: opt.home != null ? opt.home : (ci === 1),
      rs: cal.runs, ra: opp.runs, h: cal.hits, e: cal.err, oppH: opp.hits,
      bat: (pr.batting[ci] ? pr.batting[ci].players : []), pit: (pr.pitching[ci] ? pr.pitching[ci].players : []),
      obat: (pr.batting[oi] ? pr.batting[oi].players : []), opit: (pr.pitching[oi] ? pr.pitching[oi].players : []),
      src: opt.src || ''
    };
    g.result = g.rs > g.ra ? 'W' : g.rs < g.ra ? 'L' : 'T';
    g.id = opt.id || ('g' + (g.date || 'undated').replace(/-/g, '') + '_' + norm(g.opp).slice(0, 12) + (opt.gameNo ? '_' + opt.gameNo : ''));
    return g;
  };

  /* ---------- TrackMan CSV ---------- */
  SE.TMKEYS = ['date', 'time', 'inn', 'tb', 'pa', 'pn', 'b', 's', 'o', 'pit', 'pt', 'ph', 'bat', 'bt', 'bs', 'call', 'kb', 'type', 'res', 'outs', 'runs', 'spd', 'spin', 'ivb', 'hb', 'relh', 'rels', 'ext', 'py', 'px', 'ev', 'la', 'dir', 'dist', 'hang', 'catcher', 'uid', 'home', 'away'];
  var TMNUM = { pa: 1, pn: 1, b: 1, s: 1, o: 1, inn: 1, outs: 1, runs: 1, spd: 1, spin: 1, ivb: 1, hb: 1, relh: 1, rels: 1, ext: 1, py: 1, px: 1, ev: 1, la: 1, dir: 1, dist: 1, hang: 1 };
  // header spellings (normalized: lowercase, letters and digits only) -> our key
  var TMMAP = {
    date: 'date', utcdate: 'date', localdate: 'date', time: 'time', localtime: 'time', inning: 'inn', topbottom: 'tb', paofinning: 'pa', pitchofpa: 'pn', balls: 'b', strikes: 's', outs: 'o',
    pitcher: 'pit', pitcherteam: 'pt', pitcherthrows: 'ph', batter: 'bat', batterteam: 'bt', batterside: 'bs', pitchcall: 'call', korbb: 'kb', taggedpitchtype: 'type', autopitchtype: 'type2',
    playresult: 'res', outsonplay: 'outs', runsscored: 'runs', relspeed: 'spd', spinrate: 'spin', inducedvertbreak: 'ivb', vertbreak: 'vb', horzbreak: 'hb', relheight: 'relh', relside: 'rels', extension: 'ext',
    platelocheight: 'py', platelocside: 'px', exitspeed: 'ev', angle: 'la', direction: 'dir', distance: 'dist', hangtime: 'hang', catcher: 'catcher', pitchuid: 'uid', hometeam: 'home', awayteam: 'away'
  };
  SE.csvRows = function (text) {
    var rows = [], row = [], f = '', q = false, i = 0, n = text.length, d = ',';
    var first = text.slice(0, 2000).split('\n')[0]; if ((first.match(/;/g) || []).length > (first.match(/,/g) || []).length) d = ';'; else if ((first.match(/\t/g) || []).length > (first.match(/,/g) || []).length) d = '\t';
    if (text.charCodeAt(0) === 0xFEFF) i = 1;
    for (; i < n; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === d) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  };
  function isoDate(s) { s = String(s || '').trim(); var m; if ((m = s.match(/^(20\d\d)-(\d\d)-(\d\d)/))) return m[1] + '-' + m[2] + '-' + m[3]; if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) { var y = +m[3]; if (y < 100) y += 2000; return y + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2); } return s.slice(0, 10); }
  SE.normType = function (raw) {
    var s = String(raw || '').trim(), al = (SE.cfg && SE.cfg.typeAlias) || {}; if (al[s]) return al[s];
    var l = s.toLowerCase();
    if (!l || l === 'undefined' || l === 'other') return 'Other';
    if (l.indexOf('rise') >= 0) return 'Riseball'; if (l.indexOf('drop') >= 0) return 'DropBall'; if (l.indexOf('change') >= 0) return 'Changeup';
    if (l.indexOf('curve') >= 0) return 'Curveball'; if (l.indexOf('screw') >= 0) return 'Screwball'; if (l.indexOf('fast') >= 0 || l === 'ff' || l === 'fb') return 'Fastball';
    if (l.indexOf('slider') >= 0) return 'Slider'; if (l.indexOf('knuckle') >= 0) return 'Knuckleball'; if (l.indexOf('sinker') >= 0 || l.indexOf('two') >= 0) return 'Sinker';
    return s;
  };
  // Parses CSV text into the compact stored form {h:[keys], r:[rows]} plus a report on which columns were found.
  SE.parseTM = function (text) {
    var all = SE.csvRows(text); if (all.length < 2) throw new Error('That file has no data rows.');
    var hdr = all[0].map(function (h) { return norm(h); }), idx = {};
    hdr.forEach(function (h, i) { var k = TMMAP[h]; if (k && idx[k] == null) idx[k] = i; });
    var need = ['pit', 'bat', 'call']; var missing = need.filter(function (k) { return idx[k] == null; });
    if (missing.length) throw new Error('This does not look like a TrackMan pitch file (missing: ' + missing.join(', ') + ').');
    var rows = [], dateSeen = {}, hasType = idx.type != null, vbMode = idx.ivb == null && idx.vb != null;
    for (var r = 1; r < all.length; r++) {
      var src = all[r]; if (src.length < 3) continue;
      var o = [];
      SE.TMKEYS.forEach(function (k) {
        var i = idx[k], v = i == null ? '' : src[i];
        if (k === 'type') { v = hasType && src[idx.type] && String(src[idx.type]).toLowerCase() !== 'undefined' ? src[idx.type] : (idx.type2 != null ? src[idx.type2] : v); }
        if (k === 'ivb' && vbMode) v = src[idx.vb];
        if (k === 'date') v = isoDate(v);
        else if (TMNUM[k]) { var n = parseFloat(v); v = isNaN(n) ? null : n; }
        else v = (v == null ? '' : String(v).trim());
        o.push(v);
      });
      if (!o[SE.TMKEYS.indexOf('pit')] && !o[SE.TMKEYS.indexOf('bat')]) continue;
      dateSeen[o[0]] = 1; rows.push(o);
    }
    var found = SE.TMKEYS.filter(function (k) { return idx[k] != null || (k === 'ivb' && vbMode); });
    return { data: { h: SE.TMKEYS, r: rows }, found: found, missing: SE.TMKEYS.filter(function (k) { return found.indexOf(k) < 0 && !{ time: 1, home: 1, away: 1, uid: 1, catcher: 1 }[k]; }), dates: Object.keys(dateSeen).filter(Boolean).sort(), n: rows.length, vbMode: vbMode };
  };
  // Stored file -> array of pitch objects with derived fields.
  SE.rowsToPitches = function (data, meta) {
    var h = data.h, out = [], cfg = SE.cfg || SE.DEFAULTS;
    for (var i = 0; i < data.r.length; i++) {
      var r = data.r[i], p = { gid: meta.id };
      for (var j = 0; j < h.length; j++) p[h[j]] = r[j];
      if (!p.date) p.date = meta.date || '';
      p.type = SE.normType(p.type);
      if (cfg.flipX && p.px != null) p.px = -p.px;
      if (cfg.flipDir && p.dir != null) p.dir = -p.dir;
      p.pk = SE.nameKey(p.pit, p.pt || 'Cal'); p.bk = SE.nameKey(p.bat, p.bt || 'Cal');
      p.ours_p = SE.isOurs(p.pt); p.ours_b = SE.isOurs(p.bt); p.kind = (meta && meta.kind) || 'game';
      out.push(p);
    }
    return out;
  };
  /* ---------- charted games (our own charting app) -> same pitch records as TrackMan ---------- */
  var CRES = { 'Ball': 'BallCalled', 'Called Strike': 'StrikeCalled', 'Swinging Strike': 'StrikeSwinging', 'Foul': 'FoulBall', 'In Play': 'InPlay', 'HBP': 'HitByPitch', 'Pitchout': 'BallCalled' };
  var CTYPE = { Rise: 'Riseball', Drop: 'DropBall', Curve: 'Curveball', Screw: 'Screwball', Changeup: 'Changeup', Offspeed: 'Changeup', Fastball: 'Fastball', Unknown: 'Other' };
  var CHT = { 'Ground Ball': 3, 'Line Drive': 15, 'Fly Ball': 35, 'Pop Up': 60, 'Bunt': -5 };
  SE.chartToPitches = function (g) {
    var h = g.header, m = g.meta, ix = {}, out = [], cfg = SE.cfg || SE.DEFAULTS;
    h.forEach(function (k, i) { ix[k] = i; });
    var v = function (r, k) { return ix[k] == null ? '' : r[ix[k]]; }, n = function (r, k) { var x = v(r, k); return x === '' || x == null ? null : +x; };
    var d = String(m.date || '').slice(0, 10), mm;
    if ((mm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(m.date || '')))) d = mm[3] + '-' + ('0' + mm[1]).slice(-2) + '-' + ('0' + mm[2]).slice(-2);
    g.rows.forEach(function (r) {
      var cnt = String(v(r, 'Count')).split('-'), res = CRES[v(r, 'Pitch Result')]; if (!res || !v(r, 'Pitcher') || !v(r, 'Batter')) return;
      var par = v(r, 'PA Result') || '', x = n(r, 'Zone X'), y = n(r, 'Zone Y'), sx = n(r, 'Spray X'), sy = n(r, 'Spray Y'), ht = v(r, 'Hit Type'), bats = v(r, 'Bats');
      var p = { gid: 'c_' + m.id, src: 'chart', date: d, time: '', inn: +v(r, 'Inning') || null, tb: /top/i.test(v(r, 'Half')) ? 'Top' : 'Bottom', pa: +v(r, 'PA') || null, pn: +v(r, 'Pitch#') || null, b: +cnt[0], s: +cnt[1], o: n(r, 'Outs'),
        pit: v(r, 'Pitcher'), pt: v(r, 'Pitcher Team'), ph: v(r, 'Throws'), bat: v(r, 'Batter'), bt: v(r, 'Batting Team'), bs: /^(S|Slapper)$/.test(bats) ? 'Left' : (bats === 'L' ? 'Left' : 'Right'),
        call: res, kb: par === 'K' ? 'Strikeout' : par === 'BB' ? 'Walk' : 'Undefined', type: CTYPE[v(r, 'Pitch Type')] || SE.normType(v(r, 'Pitch Type')),
        res: !par || par === 'K' || par === 'BB' || par === 'HBP' ? 'Undefined' : par === 'Home Run' ? 'HomeRun' : par === 'Out' ? 'Out' : par === "Fielder's Choice" ? 'FieldersChoice' : par,
        spd: n(r, 'Velo'), px: x == null ? null : (x - 150) / 108, py: y == null ? null : 3.5 - (y - 60) / 105, ev: null, la: CHT[ht] == null ? null : CHT[ht], dir: null, dist: null };
      if (sx != null && sy != null && res === 'InPlay') { var dx = sx - 200, dy = 370 - sy; p.dist = Math.min(260, Math.sqrt(dx * dx + dy * dy) / 1.25); p.dir = Math.atan2(dx, dy) * 180 / Math.PI; }
      if (cfg.flipX && p.px != null) p.px = -p.px; if (cfg.flipDir && p.dir != null) p.dir = -p.dir;
      p.pk = SE.nameKey(p.pit, p.pt || 'Cal'); p.bk = SE.nameKey(p.bat, p.bt || 'Cal'); p.kind = 'game';
      p.ours_p = /\b(cal|california|berkeley)\b/i.test(p.pt) || SE.isOurs(p.pt); p.ours_b = /\b(cal|california|berkeley)\b/i.test(p.bt) || SE.isOurs(p.bt);
      out.push(p);
    });
    return out;
  };
})();
