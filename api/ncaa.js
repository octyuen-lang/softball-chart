// Fetches a box-score page for the browser (browsers cannot read other sites directly).
// Only stats.ncaa.org and school Sidearm sites are allowed. If NCAA blocks the request, the Data page
// lets you paste the page source or upload the saved .html instead.
const { gate } = require('./_lib');
const OK = h => h === 'stats.ncaa.org' || h === 'www.stats.ncaa.org' || /\.?(calbears|sidearmsports)\.com$/.test(h) || /\.edu$/.test(h);
module.exports = async (req, res) => {
  if (!gate(req, res, false)) return;
  try {
    let u; try { u = new URL(String((req.query || {}).url || '')); } catch (e) { return res.status(400).json({ error: 'Enter a full web address.' }); }
    if (u.protocol !== 'https:' || !OK(u.hostname)) return res.status(400).json({ error: 'Only stats.ncaa.org and school athletics sites can be fetched.' });
    const r = await fetch(u.toString(), { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CalSoftballStats/1.0)', Accept: 'text/html' }, redirect: 'follow' });
    const t = await r.text();
    if (!r.ok) return res.status(502).json({ error: 'The site answered ' + r.status + '. NCAA often blocks automated requests: open the page in your browser, view source (or Save As .html) and paste or upload it on the Data page.' });
    if (t.length > 3e6) return res.status(413).json({ error: 'Page too large.' });
    return res.status(200).json({ html: t, url: u.toString() });
  } catch (e) { return res.status(502).json({ error: 'Could not fetch that page: ' + (e && e.message ? e.message : e) }); }
};
