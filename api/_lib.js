// Shared helpers for the season API functions (Upstash Redis REST + passcode check).
const crypto = require('crypto');
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const PASS = process.env.TEAM_PASSCODE;

async function redis(cmds) {
  const r = await fetch(URL_.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds)
  });
  const j = await r.json();
  if (!Array.isArray(j)) throw new Error(j && j.error ? j.error : 'Storage error');
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
function authed(req) {
  const a = Buffer.from(String(req.headers['x-passcode'] || '')), b = Buffer.from(PASS || '');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Returns true when the request may continue; otherwise it has already answered.
function gate(req, res, needDb) {
  res.setHeader('Cache-Control', 'no-store');
  if (!PASS) { res.status(500).json({ error: 'TEAM_PASSCODE is not set. Add it under Vercel > Settings > Environment Variables, then redeploy.' }); return false; }
  if (needDb && (!URL_ || !TOK)) { res.status(500).json({ error: 'The database is not connected to this project.' }); return false; }
  if (!authed(req)) { res.status(401).json({ error: 'Wrong passcode.' }); return false; }
  return true;
}
const body = req => { let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } } return b; };
module.exports = { redis, gate, body };
