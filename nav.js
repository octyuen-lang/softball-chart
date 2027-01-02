/* Shared shell (Teamworks-style): fixed left sidebar, top bar with search + primary action, light/dark theme.
   Loaded by every page except chart.html. Wraps the page's existing content, so older pages keep working. */
(function () {
  var SECTIONS = [
    { id: 'season', label: 'Season 2027', pages: [['index.html', 'Dashboard', 'grid'], ['schedule.html', 'Schedule', 'doc'], ['roster.html', 'Roster', 'users'], ['players.html', 'Players', 'users'], ['leaders.html', 'Leaderboards', 'bars'], ['manage.html', 'Data', 'db']] },
    { id: 'scouting', label: 'Scouting', pages: [['reports.html', 'Player reports', 'users'], ['sheet.html', 'Scouting sheet', 'doc'], ['scout.html', 'Pre-game scouting', 'doc'], ['post.html', 'Post-game reports', 'doc'], ['pack.html', 'Report packs', 'doc'], ['splits.html', 'Count explorer', 'bars']] },
    { id: 'advanced', label: 'Advanced', pages: [['models.html', 'Models', 'bars'], ['lab.html', 'Analytics lab', 'flask'], ['rapsodo.html', 'Rapsodo', 'dot']] },
    { id: 'fall', label: 'Fall 2026', pages: [['fall.html', 'Overview', 'cal'], ['stats.html', 'Fall data', 'bars']] },
    { id: 'chart', label: 'Chart', pages: [['chart.html', 'Chart a game', 'pen'], ['bullpen.html', 'Bullpen', 'pen']] }
  ];
  var ICON = {
    grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.3c2 .7 3.5 2.6 3.5 5.7"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    bars: '<path d="M3 20h18M6 16V9M11 16V5M16 16v-4M21 16V8"/>',
    db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    dot: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
  };
  var svg = function (n, s) { return '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>'; };
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var theme = ls.get('se.theme') || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  var setTheme = function (t) { theme = t; document.documentElement.setAttribute('data-theme', t); ls.set('se.theme', t); var b = document.getElementById('themebtn'); if (b) { b.innerHTML = svg(t === 'dark' ? 'sun' : 'moon'); b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); } };
  document.documentElement.setAttribute('data-theme', theme);

  var cur = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  var base = function (p) { return p.replace(/\.html$/, ''); };
  var active = SECTIONS.filter(function (s) { return s.pages.some(function (p) { return base(p[0]) == cur; }); })[0] || SECTIONS[0];
  var page = null; SECTIONS.forEach(function (s) { s.pages.forEach(function (p) { if (base(p[0]) == cur) page = p; }); });
  var isApp = !!document.querySelector('link[href="app.css"]');

  var css = document.createElement('style');
  css.textContent =
    ':root{--sb-bg:#F8F9FA;--sb-ln:#E2E8F0;--sb-tx:#0F172A;--sb-mut:#475569;--sb-brand:#003262;--sb-hover:#EDF1F6;--sb-surface:#fff}' +
    ':root[data-theme=dark]{--sb-bg:#111A2B;--sb-ln:#243247;--sb-tx:#E8EDF5;--sb-mut:#A3B1C6;--sb-brand:#1D4F91;--sb-hover:#1B2638;--sb-surface:#0B1220}' +
    '.sb-shell{display:flex;min-height:100vh}.sb-shell>.sb-content{flex:1 1 0;min-width:0;display:flex;flex-direction:column}' +
    '.sb-sidebar{flex:0 0 248px;box-sizing:border-box;background:var(--sb-bg);border-right:1px solid var(--sb-ln);padding:18px 14px;display:flex;flex-direction:column;gap:18px;position:sticky;top:0;height:100vh;overflow:auto;font-family:Inter,system-ui,sans-serif}' +
    '.sb-sidebar .sb-brand{display:flex;align-items:center;gap:12px;padding:0 8px;color:var(--sb-tx);text-decoration:none}.sb-sidebar .sb-brand img{width:44px;height:44px;border-radius:8px;display:block;object-fit:cover}.sb-sidebar .sb-brand b{font-size:15px;display:block;line-height:1.2}.sb-sidebar .sb-brand span{font-size:12px;color:var(--sb-mut)}' +
    '.sb-sidebar .sb-grp{display:flex;flex-direction:column;gap:2px}.sb-sidebar .sb-grp>.sb-lab{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--sb-mut);padding:8px 8px 5px}' +
    '.sb-sidebar a.sb-it{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:8px;color:var(--sb-tx);font-size:14px;font-weight:500;text-decoration:none}.sb-sidebar a.sb-it:hover{background:var(--sb-hover)}' +
    '.sb-sidebar a.sb-it.sb-on{background:var(--sb-brand);color:#fff;font-weight:600}' +
    '.sb-sidebar .sb-foot{margin-top:auto;display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--sb-ln);border-radius:8px;background:var(--sb-surface);color:var(--sb-tx);font-size:13px}.sb-sidebar .sb-foot span{flex:1}' +
    '.sb-topbar{display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:14px 28px;border-bottom:1px solid var(--ln,#E2E8F0);background:var(--p,#fff);font-family:Inter,system-ui,sans-serif}' +
    '.sb-topbar h1{margin:0;font-size:21px;font-weight:700;letter-spacing:-.01em;color:var(--tx,#0F172A)}.sb-topbar .sb-tl{flex:1 1 180px;min-width:0}.sb-topbar .sb-tl small{display:block;font-size:12.5px;color:var(--mut,#475569)}' +
    '.sb-topbar .sb-sr{position:relative;flex:1 1 240px;max-width:360px;display:flex;align-items:center}.sb-topbar .sb-sr svg{position:absolute;left:11px;color:var(--mut,#475569)}.sb-topbar .sb-sr input{width:100%;box-sizing:border-box;height:40px;padding:0 12px 0 36px;border:1px solid var(--ln,#E2E8F0);border-radius:8px;background:var(--card,#F8F9FA);color:var(--tx,#0F172A);font:inherit;font-size:14px}' +
    '.sb-topbar .sb-ic{width:40px;height:40px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--ln,#E2E8F0);border-radius:8px;background:var(--card,#F8F9FA);color:var(--tx,#0F172A);cursor:pointer;padding:0}' +
    '.sb-topbar .sb-primary{height:40px;display:inline-flex;align-items:center;gap:8px;padding:0 16px;border:0;border-radius:8px;background:var(--brand,#003262);color:#fff;font:inherit;font-size:14px;font-weight:600;cursor:pointer;text-decoration:none}' +
    '.sb-sidebar svg,.sb-topbar svg{display:block;width:18px;height:18px;max-width:none;margin:0;flex:none}.sb-sr svg{width:16px;height:16px}' +
    '.sb-menubtn{display:none}.sb-collapsible{display:contents}.sidebar-reset{}' +
    '.sb-sidebar a.sb-it{justify-content:flex-start;text-align:left;flex:none;width:auto;margin:0;box-shadow:none}.sb-sidebar .sb-grp{display:flex;flex-direction:column;gap:2px;flex:none;width:auto}' +
    'body.has-side.app>.sb-shell>.sb-content>header{display:none}body.has-side:not(.app) .hnav,body.has-side:not(.app) header img{display:none}' +
    '@media(max-width:900px){.sb-shell{flex-direction:column}.sb-sidebar{position:static;height:auto;flex:none;gap:10px}.sb-sidebar .sb-collapsible{display:none}.sb-sidebar.open .sb-collapsible{display:flex;flex-direction:column;gap:14px}.sb-menubtn{display:inline-flex;margin-left:auto}.sb-topbar{padding:12px 16px}}' +
    '@media print{.sb-sidebar,.sb-topbar{display:none!important}.sb-shell{display:block}}';
  document.head.appendChild(css);

  function build() {
    var body = document.body; body.classList.add('has-side'); if (isApp) body.classList.add('app');
    var shell = document.createElement('div'); shell.className = 'sb-shell';
    var content = document.createElement('div'); content.className = 'sb-content';
    var kids = Array.prototype.slice.call(body.childNodes).filter(function (n) { return !(n.nodeType === 1 && (n.tagName === 'SCRIPT' || n.classList.contains('gate') || n.classList.contains('toast'))); });
    var side = document.createElement('aside'); side.className = 'sb-sidebar'; side.setAttribute('aria-label', 'Main');
    side.innerHTML = '<a class="sb-brand" href="index.html"><img src="logo.jpg" alt="Cal Softball logo"><div><b>Cal Softball</b><span>Analytics</span></div></a><button type="button" class="sb-ic sb-menubtn" id="menubtn" aria-label="Menu" style="width:40px;height:40px;border:1px solid var(--sb-ln);border-radius:8px;background:var(--sb-surface);color:var(--sb-tx);align-items:center;justify-content:center;padding:0;cursor:pointer;position:absolute;right:14px;top:18px">' + svg('menu') + '</button>' +
      '<div class="sb-collapsible">' + SECTIONS.map(function (s) {
        return '<div class="sb-grp"><span class="sb-lab">' + s.label + '</span>' + s.pages.map(function (p) { return '<a class="sb-it' + (base(p[0]) == cur ? ' sb-on' : '') + '" href="' + p[0] + '"' + (base(p[0]) == cur ? ' aria-current="page"' : '') + '>' + svg(p[2]) + p[1] + '</a>'; }).join('') + '</div>';
      }).join('') + '<div class="sb-foot"><span>Theme</span><button type="button" class="sb-ic" id="themebtn" style="width:34px;height:34px;border:1px solid var(--sb-ln);border-radius:8px;background:var(--sb-bg);color:var(--sb-tx);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0"></button></div></div>';
    side.style.position = 'sticky';
    kids.forEach(function (n) { content.appendChild(n); });
    shell.appendChild(side); shell.appendChild(content);
    body.insertBefore(shell, body.firstChild);
    if (isApp) {
      var tb = document.createElement('div'); tb.className = 'sb-topbar';
      var titles = { reports: 'Player reports', sheet: 'Scouting sheet', index: 'Dashboard', players: 'Players', scout: 'Pre-game scouting', post: 'Post-game reports', models: 'Models', manage: 'Data' };
      tb.innerHTML = '<div class="sb-tl"><h1>' + (titles[cur] || (page ? page[1] : '')) + '</h1><small>' + active.label + '</small></div><label class="sb-sr"><span class="sb-sr-l" style="position:absolute;left:-9999px">Search players</span>' + svg('search', 16) + '<input type="search" id="gsearch" placeholder="Search players"></label>' +
        '<button class="sb-ic sb-sync" id="sbsync" title="Sync new files from the TrackMan pool" style="width:auto;padding:0 12px;gap:6px;font:inherit;font-size:13px;font-weight:600">' + svg('db', 16) + '<span>Sync TrackMan</span></button>' + '<a class="sb-primary" href="scout.html">' + svg('plus', 16) + 'New scouting report</a>';
      content.insertBefore(tb, content.firstChild);
      var sy = tb.querySelector('#sbsync'), sl = sy.querySelector('span');
      var stamp = function () { var d = window.SE && SE.lastSync && SE.lastSync(); sy.title = d ? 'Last sync ' + d.toLocaleString() : 'Sync new files from the TrackMan pool'; };
      sy.onclick = function () {
        if (window.__syncing) return; if (!window.SE || !SE.syncTM) return; window.__syncing = true; sy.disabled = true; sl.textContent = 'Syncing…';
        SE.syncTM({ progress: function (m) { sl.textContent = m; } }).then(function (r) {
          sl.textContent = r.saved ? r.saved + ' new file' + (r.saved > 1 ? 's' : '') : 'Up to date'; if (SE.toast) SE.toast(r.saved ? 'Saved ' + r.saved + ' new TrackMan file(s)' + (r.left ? '. Press again for ' + r.left + ' more.' : '') : 'No new files in the pool (' + r.total + ' checked)');
          if (r.saved) setTimeout(function () { location.reload(); }, 900); else setTimeout(function () { sl.textContent = 'Sync TrackMan'; }, 3000);
        }).catch(function (e) { sl.textContent = 'Sync TrackMan'; if (SE.toast) SE.toast(e && e.message === 'NEED_PASS' ? 'Enter the passcode first' : (e.message || 'Sync failed')); })
          .then(function () { window.__syncing = false; sy.disabled = false; stamp(); });
      };
      stamp(); try { if (localStorage.getItem('se.demo') === '1') sy.style.display = 'none'; } catch (e) {}
      var gs = tb.querySelector('#gsearch'); gs.onkeydown = function (e) { if (e.key === 'Enter' && gs.value.trim()) location.href = 'players.html?q=' + encodeURIComponent(gs.value.trim()); };
    }
    document.getElementById('menubtn').onclick = function () { side.classList.toggle('open'); };
    document.getElementById('themebtn').onclick = function () { setTheme(theme === 'dark' ? 'light' : 'dark'); };
    setTheme(theme);
  }
  // script runs right after <header>, so wait until the page body has finished parsing
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
