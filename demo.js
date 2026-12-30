/* Demo data: invented players, pitches and box scores so reports and models can be designed before real TrackMan data arrives. */
(function () {
  var SE = window.SE = window.SE || {};
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var FIRST = ['Maya', 'Jordan', 'Riley', 'Avery', 'Kendall', 'Sam', 'Taylor', 'Morgan', 'Alex', 'Casey', 'Dana', 'Harper', 'Jules', 'Logan', 'Peyton', 'Quinn', 'Reese', 'Sky', 'Tatum', 'Emery'];
  var LAST = ['Alvarez', 'Brooks', 'Chen', 'Diaz', 'Ellis', 'Foster', 'Garcia', 'Hayes', 'Ito', 'Jensen', 'Kim', 'Lopez', 'Miller', 'Nguyen', 'Ortiz', 'Patel', 'Reyes', 'Silva', 'Torres', 'Usher', 'Vega', 'Walsh', 'Young', 'Zhao', 'Baker', 'Cole', 'Dunn', 'Flores', 'Grant', 'Hill'];
  SE.buildDemo = function () {
    var R = rng(2027), pick = function (a) { return a[Math.floor(R() * a.length)]; }, nrm = function () { return (R() + R() + R() + R() - 2) / 0.58; }, used = {};
    var person = function () { var n; do { n = pick(LAST) + ', ' + pick(FIRST); } while (used[n]); used[n] = 1; return n; };
    var TYPES = [['Riseball', 0.30, [0, 3.4], 62, 14, 7], ['DropBall', 0.25, [0, 1.3], 60, -12, 5], ['Changeup', 0.2, [0.1, 1.9], 53, -3, 4], ['Curveball', 0.15, [-.5, 2.3], 55, -8, -14], ['Fastball', 0.1, [0, 2.6], 64, 3, 2]];
    var mkTeam = function (name, code) {
      var t = { name: name, code: code, bats: [], pits: [] };
      for (var i = 0; i < 11; i++) t.bats.push({ n: person(), side: R() < .3 ? 'Left' : 'Right', contact: 0.7 + R() * .6, pow: 58 + R() * 9, chase: 0.15 + R() * 0.3, pull: (R() < .5 ? -1 : 1) * (6 + R() * 12), pos: ['C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF', 'DP', 'UT', 'UT'][i], eye: R() });
      for (var j = 0; j < 4; j++) { var mix = TYPES.map(function (x) { return x[1] * (0.4 + R() * 1.2); }); t.pits.push({ n: person(), hand: R() < .25 ? 'Left' : 'Right', mix: mix, ctl: 0.45 + R() * 0.4, vel: 58 + R() * 6 }); }
      return t;
    };
    var cal = mkTeam('Cal', 'CAL_BEARS'), opps = [mkTeam('Stanford', 'STA_CAR'), mkTeam('Oregon', 'ORE_DUC'), mkTeam('UCLA', 'UCL_BRU'), mkTeam('Arizona', 'ARI_WIL')];
    var box = [], tm = [], zone = SE.DEFAULTS.zone;
    var simPA = function (bt, pt, ctxo, side) {
      var bat = ctxo.b, pit = ctxo.p, b = 0, s = 0, pn = 0, rows = [], res = null;
      while (true) {
        pn++;
        var w = TYPES.map(function (t, i) { var m = pit.mix[i]; if (s === 2 && (i === 0 || i === 1)) m *= 1.3; if (b >= 2 && i === 4) m *= 1.5; if (s === 0 && b === 0 && i === 2) m *= .5; return m; }), tot = w.reduce(function (a, c) { return a + c; }, 0), r = R() * tot, ti = 0; while (r > w[ti] && ti < 4) { r -= w[ti]; ti++; }
        var T = TYPES[ti], aimx = nrm() * 0.12 + (ti === 3 ? (bat.side === 'Right' ? 0.5 : -0.5) : ti === 2 ? (bat.side === 'Right' ? 0.35 : -0.35) : 0), aimy = (T[2][0] + T[2][1]) / 2 + 0.7, sd = 0.95 - pit.ctl * .45 + (b >= 3 ? -0.1 : 0.05);
        var px = aimx + nrm() * sd * 0.8, py = Math.max(0.2, 2.5 + (aimy - 2.2) * 0.9 + nrm() * sd * 0.75);
        var inz = px >= zone.xl && px <= zone.xr && py >= zone.yb && py <= zone.yt, near = Math.abs(px) < 1.35 && py > 0.9 && py < 4.1;
        var psw = inz ? 0.72 : near ? 0.07 + bat.chase * .45 * (ti === 0 ? 1.3 : 1) : 0.03 + bat.chase * 0.2; if (s === 2) psw = Math.min(.95, psw * 1.25);
        var call, ev = null, la = null, dir = null, dist = null, hang = null, pres = 'Undefined', kb = 'Undefined', outs = 0;
        if (R() < psw) {
          var pm = (0.92 - (ti === 0 && py > 3 ? .24 : 0) - (ti === 1 && py < 1.8 ? .22 : 0) - (ti === 3 ? .1 : 0) - (inz ? 0 : .18)) * bat.contact; pm = Math.max(.25, Math.min(.96, pm));
          if (R() > pm) call = 'StrikeSwinging';
          else if (R() < 0.42 && s < 2 || R() < 0.3) call = 'FoulBall';
          else {
            call = 'InPlay'; ev = Math.max(25, bat.pow + nrm() * 9 - (inz ? 0 : 5)); la = (ti === 0 ? 14 : ti === 1 ? 2 : 9) + nrm() * 17; dir = Math.max(-48, Math.min(48, bat.pull * (0.6 + R() * .6) + nrm() * 16));
            var rad = la * Math.PI / 180; dist = Math.max(8, Math.min(230, ev * 2.2 * (0.5 + Math.max(0, Math.sin(2 * Math.max(0.05, rad)) + 0.15)) * (la < 8 ? 0.8 : 1) + nrm() * 8)); if (la < 5) dist = Math.min(dist, 90 + R() * 60); hang = Math.max(.3, dist / 85);
            var ph = (ev - 45) / 40 * (la >= 4 && la <= 32 ? 0.8 : la < 4 ? 0.45 : la > 50 ? 0.05 : 0.3); ph = Math.max(.03, Math.min(.85, ph)); var hit = R() < ph;
            if (hit) { var tbp = Math.min(.9, Math.max(0, (ev - 55) / 30)) * (la >= 10 && la <= 40 ? 1 : .4); var u = R(); pres = u < tbp * .35 && dist > 175 ? 'HomeRun' : u < tbp * .6 ? 'Double' : u < tbp * .66 ? 'Triple' : 'Single'; } else pres = R() < .04 ? 'Error' : 'Out'; outs = pres === 'Out' ? 1 : 0;
          }
        } else call = inz ? (R() < 0.85 ? 'StrikeCalled' : 'BallCalled') : (R() < 0.07 ? 'StrikeCalled' : 'BallCalled');
        var row = { b: b, s: s, pn: pn, call: call, type: T[0], px: Math.round(px * 100) / 100, py: Math.round(py * 100) / 100, spd: Math.round((pit.vel + (T[3] - 62) + nrm() * 1.2) * 10) / 10, ivb: Math.round((T[4] + nrm() * 3) * 10) / 10, hb: Math.round((T[5] * (pit.hand === 'Right' ? 1 : -1) + nrm() * 2.5) * 10) / 10, spin: Math.round(1100 + ti * 120 + nrm() * 90), ev: ev == null ? null : Math.round(ev * 10) / 10, la: la == null ? null : Math.round(la * 10) / 10, dir: dir == null ? null : Math.round(dir * 10) / 10, dist: dist == null ? null : Math.round(dist), hang: hang == null ? null : Math.round(hang * 10) / 10 };
        if (call === 'BallCalled') b++; else if (call === 'StrikeCalled' || call === 'StrikeSwinging') s++; else if (call === 'FoulBall' && s < 2) s++;
        if (call === 'InPlay') { row.res = pres; res = pres; }
        else if (b >= 4) { row.kb = 'Walk'; res = 'BB'; } else if (s >= 3) { row.kb = 'Strikeout'; res = 'K'; }
        rows.push(row); if (res) return { rows: rows, res: res };
      }
    };
    var dates = ['02-06', '02-07', '02-08', '02-09', '02-10', '02-11', '02-12', '02-13', '02-14', '02-15', '02-20', '02-21', '02-27', '02-28'];
    dates.forEach(function (dd, gi) {
      var opp = opps[gi % opps.length], date = '2027-' + dd, home = gi % 2 === 0, gid = 'g' + date.replace(/-/g, '') + '_' + opp.name.toLowerCase(), pitches = [], uidn = 0;
      var lines = { cal: { bat: {}, pit: {}, runs: 0, h: 0 }, opp: { bat: {}, pit: {}, runs: 0, h: 0 } };
      [['cal', cal, opp], ['opp', opp, cal]].forEach(function (pair) {
        var key = pair[0], bt = pair[1], pt = pair[2], lineup = bt.bats.slice(0, 9), pi = 0, outsTotal = 0, bi = 0, inn = 1, order = (key === 'cal' ? (home ? 'B' : 'T') : (home ? 'T' : 'B'));
        var starter = pt.pits[gi % 2], reliever = pt.pits[2 + (gi % 2)];
        while (outsTotal < 24) {
          var pr = outsTotal < 12 ? starter : reliever, batter = lineup[bi % 9]; bi++;
          var out = simPA(bt, pt, { b: batter, p: pr }, key), L = lines[key], PL = lines[key === 'cal' ? 'opp' : 'cal'];
          var bl = L.bat[batter.n] = L.bat[batter.n] || { name: batter.n, pos: batter.pos, ab: 0, r: 0, h: 0, d: 0, t: 0, hr: 0, rbi: 0, bb: 0, so: 0, hbp: 0, sf: 0, sh: 0, sb: 0 };
          var pl = PL.pit[pr.n] = PL.pit[pr.n] || { name: pr.n, outs: 0, h: 0, r: 0, er: 0, bb: 0, so: 0, hr: 0, bf: 0 };
          pl.bf++; var rs = out.res;
          if (rs === 'BB') { bl.bb++; pl.bb++; } else { bl.ab++; if (rs === 'K') { bl.so++; pl.so++; outsTotal++; pl.outs++; } else if (['Single', 'Double', 'Triple', 'HomeRun'].indexOf(rs) >= 0) { bl.h++; pl.h++; L.h++; if (rs === 'Double') bl.d++; if (rs === 'Triple') bl.t++; if (rs === 'HomeRun') { bl.hr++; pl.hr++; } } else if (rs === 'Out') { outsTotal++; pl.outs++; } }
          if ((rs === 'HomeRun') || (['Single', 'Double', 'Triple'].indexOf(rs) >= 0 && R() < .38)) { var rn = rs === 'HomeRun' ? 1 : 1; L.runs += rn; bl.rbi += rn; bl.r += rs === 'HomeRun' ? 1 : 0; pl.r += rn; pl.er += rn; }
          out.rows.forEach(function (rw, i) {
            var o = { date: date, time: '', inn: Math.min(7, 1 + Math.floor((outsTotal - (rw.res === 'Out' ? 1 : 0)) / 3)), tb: order, pa: bi, pn: rw.pn, b: rw.b, s: rw.s, o: outsTotal % 3, pit: pr.n, pt: pt.code, ph: pr.hand, bat: batter.n, bt: bt.code, bs: batter.side, call: rw.call, kb: rw.kb || 'Undefined', type: rw.type, res: rw.res || 'Undefined', outs: 0, runs: 0, spd: rw.spd, spin: rw.spin, ivb: rw.ivb, hb: rw.hb, relh: 4.2, rels: 0, ext: 5.5, py: rw.py, px: rw.px, ev: rw.ev, la: rw.la, dir: rw.dir, dist: rw.dist, hang: rw.hang, catcher: '', uid: gid + (++uidn), home: home ? cal.code : opp.code, away: home ? opp.code : cal.code };
            pitches.push(SE.TMKEYS.map(function (k) { return o[k] == null ? '' : o[k]; }));
          });
        }
      });
      pitches = pitches.map(function (r) { return r.map(function (v, i) { return v === '' && ['b', 's', 'ev', 'la', 'dir', 'dist', 'hang', 'outs', 'runs'].indexOf(SE.TMKEYS[i]) >= 0 ? null : v; }); });
      tm.push({ meta: { id: gid, date: date, home: home ? cal.code : opp.code, away: home ? opp.code : cal.code, n: pitches.length, src: 'demo' }, data: { h: SE.TMKEYS, r: pitches } });
      var fin = function (L, pitchSide) { return { bat: Object.keys(L.bat).map(function (k) { return Object.assign({}, L.bat[k], { name: SE.cleanName(L.bat[k].name) }); }), pit: Object.keys(L.pit).map(function (k) { var q = L.pit[k]; return { name: SE.cleanName(q.name), ip: Math.floor(q.outs / 3) + (q.outs % 3) / 3, h: q.h, r: q.r, er: q.er, bb: q.bb, so: q.so, hr: q.hr, bf: q.bf, dec: '' }; }) }; };
      var cb = fin(lines.cal), ob = fin(lines.opp);
      box.push({ meta: { id: gid, date: date, opp: opp.name, home: home, result: lines.cal.runs > lines.opp.runs ? 'W' : 'L', rs: lines.cal.runs, ra: lines.opp.runs }, data: { date: date, opp: opp.name, home: home, rs: lines.cal.runs, ra: lines.opp.runs, result: lines.cal.runs > lines.opp.runs ? 'W' : 'L', h: lines.cal.h, oppH: lines.opp.h, e: 0, bat: cb.bat, pit: cb.pit, obat: ob.bat, opit: ob.pit} });
    });
    var lastF = tm[tm.length - 1], hh = SE.TMKEYS, ipt = hh.indexOf('pt'), ibt = hh.indexOf('bt'), ibat = hh.indexOf('bat'), idt = hh.indexOf('date');
    var bp = lastF.data.r.filter(function (r) { return r[ipt] === cal.code; }).slice(0, 70).map(function (r) { r = r.slice(); r[idt] = '2027-02-16'; r[ibt] = ''; r[ibat] = ''; return r; });
    tm.push({ meta: { id: 'bp_20270216', date: '2027-02-16', home: cal.code, away: '', n: bp.length, src: 'demo', kind: 'bullpen' }, data: { h: SE.TMKEYS, r: bp } });
    SE.setDemoData(box, tm);
  };
})();
