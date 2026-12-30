# Cal Softball site: season build

## Upload to GitHub (repo root, same place as your existing files)
New files: `package.json`, `nav.js`, `app.css`, `core.js`, `parse.js`, `stats.js`, `viz.js`, `report.js`, `ui.js`, `demo.js`,
`fall.html`, `players.html`, `scout.html`, `models.html`, `manage.html`, `api/_lib.js`, `api/season.js`, `api/ncaa.js`, `api/tmsync.js`.
Replaced files: `index.html` (now the Season dashboard; the old hub is `fall.html`), `stats.html`, `lab.html`, `rapsodo.html`, `bullpen.html`, `chart.html`.
Unchanged: `api/games.js`, `api/rapsodo.js`, `api/bullpen.js`, `logo.jpg`.

`package.json` must be in the repository root (not in `api/`); Vercel installs `basic-ftp` from it.

## Environment variables (Vercel > Settings > Environment Variables, then redeploy)
Already set: TEAM_PASSCODE, Upstash variables.
New, for the TrackMan sync button: TM_FTP_HOST, TM_FTP_USER, TM_FTP_PASS. Optional: TM_FTP_DIR (folder to start in), TM_FTP_PORT, TM_FTP_SECURE=true for FTPS.

## Workflow
1. Season > Data > TrackMan: Sync new files (or drag in CSVs). Check the "no column for" note after an upload.
2. Season > Data > Box scores: paste the stats.ncaa.org link (or paste the page source), review, Save.
3. Season > Data > Settings: set the zone, hard-hit speed, and our team names as they appear in TrackMan.
4. Season > Models: train xSLG / xBA / xWhiff, save. Saved models appear in lineup and model sections of reports.
5. Season > Scouting: pick opponent, pick a template, adjust sections, Save report, Print / Save as PDF.
Fall 2026 keeps all fall data (games dated before 2027-01-01). Chart has the live charting app and bullpen.
"Try with demo data" on the passcode screen shows everything with invented data; nothing is saved to your database.

## Look and feel
Every page except `chart.html` now loads `nav.js`, which adds the left sidebar, logo, and light/dark switch (saved per browser). Season pages also get the top bar with search and a "New scouting report" button. Scouting reports and printouts stay white in dark mode so PDFs print the same.
