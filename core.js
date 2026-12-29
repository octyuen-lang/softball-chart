/* Season-side core: passcode gate, API calls, document store (live or demo), settings, data loading. */
(function () {
  var SE = window.SE = window.SE || {};
  var ls = SE.ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  var local = {}; try { local = JSON.parse(ls.get('sbcfg') || '{}') || {}; } catch (e) {}
  SE.pass = local.dbpass || '';
  SE.demo = ls.get('se.demo') === '1';
  SE.$ = function (s, r) { return (r || document).querySelector(s); };
  SE.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  SE.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  SE.setDemo = function (on) { SE.demo = !!on; ls.set('se.demo', on ? '1' : '0'); };

  /* ---------- defaults for settings ---------- */
  SE.DEFAULTS = {
    zone: { xl: -0.83, xr: 0.83, yb: 1.5, yt: 3.5 },   // feet; plate-relative, catcher's view. Change on the Data page if your zone differs.
    hardHit: 70,            // exit velocity (mph) counted as hard hit
    seasonStart: '2027-01-01',
    ourTeam: ['Cal', 'California', 'CAL_BEARS', 'Cal Bears', 'California Golden Bears', 'UC Berkeley', 'Berkeley'],
    flipX: false,           // flip PlateLocSide if your pool reports it the other way
    flipDir: false,         // flip Direction (spray) if left/right looks mirrored
    infieldDepth: 95,       // ft; batted balls shorter than this count as infield in spray charts
    minHeat: 8,             // minimum pitches for a zone cell to be colored
    typeAlias: {},          // e.g. {"Rise":"Riseball"}
    nameAlias: {}           // e.g. {"jane doe":"jane m doe"} maps a name variant to the one to use
  };
  SE.cfg = JSON.parse(JSON.stringify(SE.DEFAULTS));

  /* ---------- API ---------- */
  function need() { return new Error('NEED_PASS'); }
  SE.call = function (path, opts) {
    opts = opts || {};
    if (!SE.pass) return Promise.reject(need());
    return fetch(path, { method: opts.method || 'GET', headers: { 'x-passcode': SE.pass, 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined })
      .catch(function () { throw new Error('Could not reach the server. Open this page from your Vercel site.'); })
      .then(function (r) {
        return r.text().then(function (t) {
          var j; try { j = JSON.parse(t); } catch (e) { j = null; }
          if (r.status === 401) { throw need(); }
          if (!r.ok) throw new Error((j && j.error) || ('Server error ' + r.status));
          return j;
        });
      });
  };

  /* ---------- document store: live (Redis through /api/season) or demo (memory + localStorage for authored items) ---------- */
  var mem = {};                                       // demo store
  var AUTHORED = { doc: 1, tpl: 1, model: 1, cfg: 1, roster: 1, opp: 1 };
  function dkey(ns) { return 'se.demo.' + ns; }
  function dget(ns) {
    if (mem[ns]) return mem[ns];
    var o = {};
    if (AUTHORED[ns]) { try { o = JSON.parse(ls.get(dkey(ns)) || '{}') || {}; } catch (e) { o = {}; } }
    return (mem[ns] = o);
  }
  function dsave(ns) { if (AUTHORED[ns]) ls.set(dkey(ns), JSON.stringify(mem[ns])); }
  SE.setDemoData = function (box, tm) { // box, tm: arrays of {meta,data}
    mem.box = {}; box.forEach(function (x) { mem.box[x.meta.id] = x; });
    mem.tm = {}; tm.forEach(function (x) { mem.tm[x.meta.id] = x; });
  };
  var store = SE.store = {
    list: function (ns) {
      if (SE.demo) return Promise.resolve(Object.keys(dget(ns)).map(function (k) { return dget(ns)[k].meta; }));
      return SE.call('/api/season?ns=' + ns).then(function (j) { return j.items || []; });
    },
    get: function (ns, id) {
      if (SE.demo) { var v = dget(ns)[id]; return v ? Promise.resolve(v) : Promise.reject(new Error('Not found.')); }
      return SE.call('/api/season?ns=' + ns + '&id=' + encodeURIComponent(id));
    },
    many: function (ns, ids) {
      if (SE.demo) return Promise.resolve(ids.map(function (i) { return dget(ns)[i]; }).filter(Boolean));
      var parts = [], out = [];
      for (var i = 0; i < ids.length; i += 8) parts.push(ids.slice(i, i + 8));
      return parts.reduce(function (p, grp) {
        return p.then(function () { return SE.call('/api/season?ns=' + ns + '&ids=' + grp.map(encodeURIComponent).join(',')).then(function (j) { out = out.concat(j.items || []); }); });
      }, Promise.resolve()).then(function () { return out; });
    },
    put: function (ns, meta, data) {
      if (SE.demo) { meta = Object.assign({}, meta, { updated: Date.now() }); dget(ns)[meta.id] = { meta: meta, data: data }; dsave(ns); return Promise.resolve({ ok: true, meta: meta }); }
      return SE.call('/api/season?ns=' + ns, { method: 'POST', body: { meta: meta, data: data } });
    },
    del: function (ns, id) {
      if (SE.demo) { delete dget(ns)[id]; dsave(ns); return Promise.resolve({ ok: true }); }
      return SE.call('/api/season?ns=' + ns + '&id=' + encodeURIComponent(id), { method: 'DELETE' });
    }
  };

  /* ---------- settings ---------- */
  SE.loadCfg = function () {
    return store.get('cfg', 'main').then(function (r) { return r.data || {}; }, function (e) { if (e.message === 'NEED_PASS') throw e; return {}; })
      .then(function (c) {
        SE.cfg = Object.assign(JSON.parse(JSON.stringify(SE.DEFAULTS)), c || {});
        SE.cfg.zone = Object.assign({}, SE.DEFAULTS.zone, (c || {}).zone || {});
        return SE.cfg;
      });
  };
  SE.saveCfg = function (c) { SE.cfg = c; return store.put('cfg', { id: 'main' }, c); };

  /* ---------- load everything the dashboards need ---------- */
  SE.DATA = null;
  SE.load = function (force) {
    if (SE.DATA && !force) return Promise.resolve(SE.DATA);
    var out = { games: [], pitches: [], files: [] };
    return SE.loadCfg().then(function () { return store.list('box'); }).then(function (bm) {
      return store.many('box', bm.map(function (m) { return m.id; }));
    }).then(function (bx) {
      out.games = bx.map(function (x) { return Object.assign({ id: x.meta.id }, x.data, x.meta); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      return store.list('tm');
    }).then(function (tm) {
      out.files = tm.sort(function (a, b) { return String(a.date) < String(b.date) ? -1 : 1; });
      return store.many('tm', tm.map(function (m) { return m.id; }));
    }).then(function (files) {
      files.forEach(function (f) { out.pitches = out.pitches.concat(SE.rowsToPitches(f.data, f.meta)); });
      SE.DATA = out; return out;
    });
  };

  /* ---------- page boot: passcode gate + demo banner ---------- */
  SE.boot = function (run) {
    function gate(msg) {
      var d = document.createElement('div'); d.className = 'gate';
      d.innerHTML = '<div class="gatebox"><img src="logo.jpg" alt=""><h2>Cal Softball</h2><p>' + (msg || 'Enter the team passcode to open the season dashboard.') + '</p>' +
        '<input id="gpw" type="password" placeholder="Team passcode" autocomplete="current-password"><div class="gbtns"><button class="go" id="gok">Open</button><button id="gdemo">Try with demo data</button></div></div>';
      document.body.appendChild(d);
      var ok = function () { var v = SE.$('#gpw').value; if (!v) return; SE.pass = v; local.dbpass = v; ls.set('sbcfg', JSON.stringify(local)); d.remove(); start(); };
      SE.$('#gok').onclick = ok; SE.$('#gpw').onkeydown = function (e) { if (e.key === 'Enter') ok(); };
      SE.$('#gdemo').onclick = function () { SE.setDemo(true); d.remove(); start(); };
      SE.$('#gpw').focus();
    }
    function banner() {
      var old = SE.$('.demobar'); if (old) old.remove();
      if (!SE.demo) return;
      var b = document.createElement('div'); b.className = 'demobar';
      b.innerHTML = 'Demo data: made-up players and pitches so you can design reports before real data arrives. Nothing here touches your database. <button id="demooff">Use real data</button>';
      var h = SE.$('.subnav') || SE.$('header'); h.parentNode.insertBefore(b, h.nextSibling);
      SE.$('#demooff').onclick = function () { SE.setDemo(false); location.reload(); };
    }
    function start() {
      var go = function () {
        banner();
        Promise.resolve().then(run).catch(function (e) {
          if (e && e.message === 'NEED_PASS') { SE.pass = ''; local.dbpass = ''; ls.set('sbcfg', JSON.stringify(local)); gate('That passcode did not work. Try again.'); return; }
          var m = SE.$('main') || document.body; var p = document.createElement('div'); p.className = 'card err'; p.textContent = (e && e.message) || String(e); m.prepend(p); console.error(e);
        });
      };
      if (SE.demo && !mem.box) { SE.buildDemo(); }
      go();
    }
    if (!SE.demo && !SE.pass) gate(); else start();
  };
  SE.toast = function (msg) {
    var t = SE.$('.toast') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toast' }));
    t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); }, 2800);
  };
  SE.fmt = {
    n: function (v, d) { return v == null || isNaN(v) ? '–' : Number(v).toFixed(d == null ? 0 : d); },
    r3: function (v) { return v == null || isNaN(v) ? '–' : (v >= 1 ? v.toFixed(3) : v.toFixed(3).replace(/^0/, '')); },
    p: function (v, d) { return v == null || isNaN(v) ? '–' : (v * 100).toFixed(d == null ? 1 : d) + '%'; },
    date: function (s) { if (!s) return ''; var p = String(s).split('-'); return p.length === 3 ? (+p[1]) + '/' + (+p[2]) : s; }
  };
  SE.inSeason = function (d) { return String(d || '') >= SE.cfg.seasonStart; };
})();
