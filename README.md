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

## Whole-site theme (new)
- `theme.css` + `theme.js` give Fall, Rapsodo, Lab, Bullpen and Chart pages the same white / light-gray / blue-gold look with dark mode. Upload both files next to the HTML pages.
- `leaders.html` is the new Leaderboards page. Scouting reports, players and leaderboards can now use our own charted games (Data source filter; switch off in Data > Settings).
- `schedule.html` + `schedule.js`: the 2027 schedule (52 games) with Next up card and Prep buttons. Edit schedule.js to change it.
- `roster.html` + `roster.js`: 2027 roster (24 players). Also feeds the name pickers in chart.html and bullpen.html. Add bats/throws in roster.js.

## Series prep, packs, splits, names, sessions, pitch mix (new)
- **Series prep** (Schedule page): opens the full report for that opponent using their last 8 games in our data. Change "Only their last N games" in the builder.
- **Last-N splits**: Players page has a Games filter (3/5/8/10). Box-score line follows it.
- **Report packs**: in the builder, "Report pack" bundles reports; `pack.html` prints them as one PDF with a cover page.
- **Roster-aware names**: "J. Koontz", "Koontz, J." and "Koontz" resolve to the roster name (roster.js must load first). Opponent names are never mapped onto our roster.
- **Session types**: TrackMan files are tagged game / bullpen / cage / practice (auto-detected on upload, editable in Data > TrackMan). Data > Settings > "Which sessions count" controls what feeds stats. Players page can include them with the Sessions filter.
- **Optimal pitch mix**: report section "Optimal pitch mix" and a block on each pitcher in Players. Run values are in `S.RV` in stats.js.

## Count-by-count scouting and TrackMan sync (new)
- `splits.html` (Count explorer): split any hitter, pitcher or team by count, count group, pitch type, batter side or pitcher hand. Heat map / zone grid / table, stat, spectrum, perspective, last N games, CSV export. Modeled on the TruMedia Count split page.
- Reports have a new "Count-by-count" section (12 count heat maps, or 4 grouped maps when a player has under 150 pitches, plus the split table). It is in the Full, Offense and Defense templates.
- "Sync TrackMan" button in the top bar pulls new files from the FTP pool. Turn on auto-sync in Data > Settings to do it when the site opens (at most every 20 minutes).

## Pre-game and post-game reports (new)
- `scout.html` = Pre-game scouting, `post.html` = Post-game reports. Both use `builder.js`; post-game modules live in `postgame.js`.
- Post-game sections: game header, team comparison (game replay), pitch usage by team, pitchers used, top exit velocities, batted-ball spray, box score lines, pitcher post-game cards, hitter post-game cards (every PA pitch by pitch). Templates: Full, Game replay, Pitching, Hitting, Opponent breakdown.
- Both builders have Filters (batter side, pitcher hand, count, pitch result, zone, innings, velocity, pitch types) and Look and layout (accent, density, portrait or landscape).
- New pre-game sections: Percentile snapshot and Pitch-type maps.
- Plate plots follow Settings > flip PlateLocSide. If lefties and righties look mirrored on real TrackMan data, toggle it there.
