/* Shared navigation: three sections (Season, Fall 2026, Chart) plus a sub-navigation bar.
   Loaded by every page except chart.html. Fills the header's .hnav element and adds the sub-nav under the header. */
(function () {
  var SECTIONS = [
    { id: 'season', label: 'Season', pages: [['index.html', 'Dashboard'], ['players.html', 'Players'], ['scout.html', 'Scouting'], ['models.html', 'Models'], ['manage.html', 'Data']] },
    { id: 'fall', label: 'Fall 2026', pages: [['fall.html', 'Overview'], ['stats.html', 'Fall data'], ['rapsodo.html', 'Rapsodo'], ['lab.html', 'Analytics lab']] },
    { id: 'chart', label: 'Chart', pages: [['chart.html', 'Chart a game'], ['bullpen.html', 'Bullpen']] }
  ];
  var cur = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  var base = function (p) { return p.replace(/\.html$/, ''); };
  var active = SECTIONS.filter(function (s) { return s.pages.some(function (p) { return base(p[0]) == cur; }); })[0] || SECTIONS[0];
  var css = document.createElement('style');
  css.textContent =
    '.hnav a.sec{color:#fff;font-weight:600;text-decoration:none;padding:8px 14px;border-radius:6px;font-size:14px}' +
    '.hnav a.sec:hover{background:rgba(255,255,255,.14)}.hnav a.sec.on{background:rgba(255,255,255,.16);box-shadow:inset 0 -3px 0 #FDB515}' +
    '.subnav{display:flex;gap:2px;flex-wrap:wrap;align-items:center;background:#fff;border-bottom:1px solid #DDE2E9;padding:0 16px}' +
    '.subnav a{color:#5B6778;font-weight:600;text-decoration:none;font-size:13.5px;padding:11px 12px;border-bottom:3px solid transparent;margin-bottom:-1px}' +
    '.subnav a:hover{color:#003262}.subnav a.on{color:#003262;border-bottom-color:#FDB515}' +
    '.subnav .lab{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#8793A4;font-weight:700;margin-right:8px}' +
    '@media print{.subnav{display:none!important}}';
  document.head.appendChild(css);
  var nav = document.querySelector('header .hnav');
  if (nav) {
    nav.innerHTML = SECTIONS.map(function (s) {
      return '<a class="sec' + (s.id == active.id ? ' on' : '') + '" href="' + s.pages[0][0] + '">' + s.label + '</a>';
    }).join('');
  }
  var hdr = document.querySelector('header');
  if (hdr) {
    var sub = document.createElement('div');
    sub.className = 'subnav';
    sub.innerHTML = '<span class="lab">' + active.label + '</span>' + active.pages.map(function (p) {
      return '<a href="' + p[0] + '"' + (base(p[0]) == cur ? ' class="on"' : '') + '>' + p[1] + '</a>';
    }).join('');
    hdr.parentNode.insertBefore(sub, hdr.nextSibling);
  }
})();
