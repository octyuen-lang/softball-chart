/* Small UI helpers: sortable tables and the page shell. */
(function () {
  var SE = window.SE = window.SE || {}, esc = SE.esc;
  // cols: [{k,label,fmt(v,row),dir:'desc'|'asc' first-click direction, tint(row)->css color, left:true}]
  SE.table = function (el, cols, rows, opt) {
    opt = opt || {}; var st = { k: opt.sort || cols[1].k, asc: opt.asc === true };
    function draw() {
      var c = cols.filter(function (x) { return x.k === st.k; })[0] || cols[0];
      var rs = rows.slice().sort(function (a, b) { var x = a[st.k], y = b[st.k]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; var r = typeof x === 'string' ? x.localeCompare(y) : x - y; return st.asc ? r : -r; });
      el.innerHTML = '<div class="wrap"><table class="dt"><thead><tr>' + cols.map(function (x) { return '<th data-k="' + x.k + '" class="' + (x.k === st.k ? 's' + (st.asc ? ' asc' : '') : '') + '"' + (x.tip ? ' title="' + esc(x.tip) + '"' : '') + '>' + esc(x.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        rs.map(function (r) { return '<tr' + (r._tot ? ' class="tot"' : '') + '>' + cols.map(function (x) { var v = r[x.k], t = x.tint && v != null ? x.tint(v, r) : ''; return '<td' + (t ? ' style="background:' + t + '"' : '') + '>' + (x.fmt ? x.fmt(v, r) : (v == null ? '–' : esc(v))) + '</td>'; }).join('') + '</tr>'; }).join('') +
        (rs.length ? '' : '<tr><td colspan="' + cols.length + '" class="mut" style="text-align:center;padding:18px">' + esc(opt.empty || 'No rows yet.') + '</td></tr>') + '</tbody></table></div>';
      Array.prototype.forEach.call(el.querySelectorAll('th[data-k]'), function (th) { th.onclick = function () { var k = th.getAttribute('data-k'); if (st.k === k) st.asc = !st.asc; else { st.k = k; var cc = cols.filter(function (x) { return x.k === k; })[0]; st.asc = !!(cc && (cc.dir === 'asc' || cc.left)); } draw(); }; });
    }
    draw();
  };
  // colour a value against the group (higher = red); invert for stats where lower is good for the hitter
  SE.tintFn = function (rows, key, spreadMul, invert) {
    var v = rows.map(function (r) { return r[key]; }).filter(function (x) { return x != null && !isNaN(x); }); if (v.length < 3) return null;
    var m = v.reduce(function (a, b) { return a + b; }, 0) / v.length, sd = Math.sqrt(v.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / v.length) || 1;
    return function (x) { return SE.V.tint(x, m, sd * (spreadMul || 2), invert); };
  };
  SE.shell = function (title) { // set the page title
    document.title = 'Cal Softball · ' + title;
  };
  SE.opts = function (arr, sel) { return arr.map(function (a) { var v = Array.isArray(a) ? a[0] : a, l = Array.isArray(a) ? a[1] : a; return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''); };
  SE.printPDF = function () { window.print(); };
})();
