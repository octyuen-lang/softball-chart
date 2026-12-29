// One small document store for the regular-season side of the site.
//   ?ns=box   box-score games          ?ns=tm    TrackMan files (one per game)
//   ?ns=doc   scouting reports         ?ns=tpl   report templates
//   ?ns=model saved models             ?ns=cfg   settings (zone, thresholds, aliases)
//   ?ns=roster / ?ns=opp   rosters and opponent notes
// GET (no id) lists the small "meta" of each record; GET ?id= returns one; GET ?ids=a,b,c returns several.
// POST {meta:{id,...}, data:any} saves; DELETE ?id= removes.
const { redis, gate, body } = require('./_lib');
const NS = ['box', 'tm', 'doc', 'tpl', 'model', 'cfg', 'roster', 'opp'];
const validId = id => typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,120}$/.test(id);
const pairs = flat => { const o = []; for (let i = 0; i < (flat || []).length; i += 2) { try { o.push(JSON.parse(flat[i + 1])); } catch (e) {} } return o; };

module.exports = async (req, res) => {
  if (!gate(req, res, true)) return;
  try {
    const q = req.query || {}, ns = q.ns;
    if (NS.indexOf(ns) < 0) return res.status(400).json({ error: 'Unknown store.' });
    const key = id => 'se:' + ns + ':' + id, META = 'se:' + ns + ':meta';
    if (req.method === 'GET') {
      if (q.id) {
        if (!validId(q.id)) return res.status(400).json({ error: 'Bad id.' });
        const [v] = await redis([['GET', key(q.id)]]);
        return v ? res.status(200).json(JSON.parse(v)) : res.status(404).json({ error: 'Not found.' });
      }
      if (q.ids) {
        const ids = String(q.ids).split(',').filter(validId).slice(0, 25);
        if (!ids.length) return res.status(200).json({ items: [] });
        const [vals] = await redis([['MGET'].concat(ids.map(key))]);
        return res.status(200).json({ items: vals.filter(Boolean).map(v => JSON.parse(v)) });
      }
      const [h] = await redis([['HGETALL', META]]);
      return res.status(200).json({ items: pairs(h) });
    }
    if (req.method === 'POST') {
      const b = body(req), m = b && b.meta;
      if (!m || !validId(m.id)) return res.status(400).json({ error: 'Missing or invalid id.' });
      const raw = JSON.stringify({ meta: m, data: b.data });
      if (raw.length > 950000) return res.status(413).json({ error: 'That record is too large to store (limit about 950 KB).' });
      const meta = Object.assign({}, m, { updated: Date.now() });
      await redis([['SET', key(m.id), JSON.stringify({ meta, data: b.data })], ['HSET', META, m.id, JSON.stringify(meta)]]);
      return res.status(200).json({ ok: true, meta });
    }
    if (req.method === 'DELETE') {
      if (!validId(q.id)) return res.status(400).json({ error: 'Bad id.' });
      await redis([['DEL', key(q.id)], ['HDEL', META, q.id]]);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) { return res.status(500).json({ error: 'Server error: ' + (e && e.message ? e.message : e) }); }
};
