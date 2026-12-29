// TrackMan sharing-pool sync over FTP. Credentials live only in Vercel environment variables:
//   TM_FTP_HOST, TM_FTP_USER, TM_FTP_PASS, optional TM_FTP_DIR (start folder, default "/"), TM_FTP_SECURE ("true" for FTPS), TM_FTP_PORT
// GET            -> lists every .csv in the pool folder (recursive): [{path,size,modified}]
// GET ?path=...  -> returns the text of one file: {path,text}
// The browser then parses and saves each new file, so each request stays small and fast.
const { gate } = require('./_lib');
const { Writable } = require('stream');

module.exports = async (req, res) => {
  if (!gate(req, res, false)) return;
  const { TM_FTP_HOST: host, TM_FTP_USER: user, TM_FTP_PASS: pass } = process.env;
  if (!host || !user) return res.status(500).json({ error: 'FTP is not set up. Add TM_FTP_HOST, TM_FTP_USER and TM_FTP_PASS under Vercel > Settings > Environment Variables, then redeploy.' });
  let ftp;
  try { ftp = require('basic-ftp'); } catch (e) { return res.status(500).json({ error: 'The basic-ftp package is missing. Make sure package.json is in the repository root and redeploy.' }); }
  const c = new ftp.Client(20000);
  try {
    await c.access({ host, user, password: pass || '', port: Number(process.env.TM_FTP_PORT) || 21, secure: process.env.TM_FTP_SECURE === 'true' });
    const root = process.env.TM_FTP_DIR || '/';
    const want = (req.query || {}).path;
    if (want) {
      const p = String(want);
      if (p.indexOf('..') >= 0 || !/\.csv$/i.test(p)) return res.status(400).json({ error: 'Bad path.' });
      const chunks = []; let n = 0;
      const sink = new Writable({ write(ch, enc, cb) { n += ch.length; if (n > 6e6) return cb(new Error('File too large')); chunks.push(ch); cb(); } });
      await c.downloadTo(sink, p);
      return res.status(200).json({ path: p, text: Buffer.concat(chunks).toString('utf8') });
    }
    const out = [];
    const walk = async (dir, depth) => {
      if (out.length > 3000 || depth > 6) return;
      const list = await c.list(dir);
      for (const f of list) {
        const p = (dir === '/' ? '' : dir.replace(/\/$/, '')) + '/' + f.name;
        if (f.isDirectory) await walk(p, depth + 1);
        else if (/\.csv$/i.test(f.name)) out.push({ path: p, size: f.size, modified: f.modifiedAt ? f.modifiedAt.toISOString() : '' });
      }
    };
    await walk(root, 0);
    return res.status(200).json({ files: out });
  } catch (e) {
    return res.status(502).json({ error: 'FTP error: ' + (e && e.message ? e.message : e) });
  } finally { c.close(); }
};
