# Dinger

An installable, spoiler-free NFL PWA for GitHub Pages. No build step, Firebase, Cloudinary, API key, or server required.

## Publish

1. Create or use a GitHub repository (for example, `sports`).
2. Copy the contents of this folder into the repository root. `index.html` must be at the root, alongside `app.js`, `sw.js`, and the `logos` folder. Include `.nojekyll` (a hidden file).
3. Commit and push to `main` using GitHub Desktop or Git.
4. In the repository, go to Settings → Pages. Choose Deploy from a branch, `main`, and `/(root)`, then Save.
5. Open the HTTPS URL shown by GitHub Pages once publication finishes.
6. In Dinger, open Settings → Install app. You can also use your browser's install option. On iPhone, open the site in Safari and use Share → Add to Home Screen.

The app uses relative paths and supports project URLs such as `https://YOUR-USERNAME.github.io/football/` and custom domains.

## Data

Game information comes directly from ESPN's unofficial, publicly accessible JSON feeds. The app calculates watch recommendations in the browser. Feed access and availability can change.

All 32 logos and both font weights are included locally. The service worker caches the app shell. Live game updates need an internet connection; saved matchups and ratings can be viewed offline.

Watched games, settings, and cached ratings stay in this browser on this device. There is no account or cross-device sync. Use Settings → Export backup / Import backup to move watched games and settings.

If moving from the ChatGPT-hosted version, export your backup there first and import it on the GitHub Pages version. Different website addresses have separate local storage.

## Updates

Replace the app files and push your changes. When changing the offline shell, increment the `football-shell-v50` cache name in `sw.js` so cached assets refresh. Preserve the relative file paths.

## Reference

GitHub Pages setup: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## v1.2

Best Games includes only regular-season and playoff games, including when an older cache contains preseason games.

Tap any game and choose Reveal Stats to view its score, quarter scoring, scoring summary, team comparison, and basic player box scores. Marking a game watched reveals these automatically. Hide Stats conceals the game again during that session. Removing its watched mark conceals its stats. Manual reveal choices apply to the current session; watched marks persist.

Stats use ESPN's box-score feed rather than Google. Standard categories cover passing, rushing, receiving, defense, interceptions, fumbles, kicking, punting, and returns; advanced QBR is omitted. Unavailable data is shown clearly. Revealed live stats refresh every 30 seconds while the details are open and Auto-refresh is enabled.

## Season Stats

Revealing scores through the current NFL regular-season week requires explicit confirmation; canceling preserves the prior cutoff. Stats is the fourth tab, with Settings fifth. Choose any NFL team (49ers by default), season, and regular-season week cutoff. The app loads completed games from that team's ESPN schedule and aggregates player box scores. Passing and rushing trends, receiving leaders, touchdown leaders, and all standard player-stat tables use actual loaded box scores. Rates are calculated from cumulative attempts/receptions, and longest plays use the maximum. Missing games are reported as partial totals. Refresh retries and updates the data; recent team-season data is cached on this device. Preseason and playoffs are excluded from season totals.

The game modal locks background scrolling. Its player subtabs group Offense, Defense, and Special Teams. Personal game ratings have been removed; older backups remain importable.

Validation: `npm ci` then `npm test` (development checks only; deployment needs no build).

### MLB

Use the NFL / MLB switch at the top of the app. MLB starts with the Texas Rangers
and Seattle Mariners as favorites. Games are organized by Eastern game date;
Best Games ranks completed regular-season and postseason games in 7- or 30-day
windows. The baseball rating weights sustained win-probability tension and late
swings. Games with insufficient data remain unrated.

Score and box-score reveals, watched games, favorite teams, and season-specific
reveal dates are saved locally, separately from NFL preferences. Division
standings require a separate reveal since they reflect the latest available
results for the selected season. The MLB views use the same unofficial ESPN
feed family and static hosting as the NFL views.

## Dinger navigation

The installed app is named Dinger. The existing repository URL, manifest ID, storage keys, and backup format remain compatible with previous versions. The World Cup tab appears from January 1 of the year before the men's tournament until one calendar month after its final. The 2026 final was July 19; subsequent finals are read from the ESPN feed when identifiable, and cached locally. If the final date is unknown, the tab remains available through the tournament calendar year. During hidden periods, direct World Cup section links open FIFA instead.

## All Sports
The All Sports tab provides cross-sport match discovery, a spoiler-safe watchlist, unified backup and restoration, and API diagnostics. Ratings remain sport-specific and have not been statistically calibrated across sports. Gladhander 1.1.0 is vendored at commit 5db84a55e18af271bc179da0786862bb4f317aba; Dinger-specific layouts retain their existing DOM.

The All Sports > Explore tab includes team directories, selected-season schedules and rosters, explicitly revealed results and player game logs, published standings, and postseason round views. Feed coverage varies by competition; no inferred clinching scenarios or unverified advancement links are generated.

Explore supports observed postseason advancement links, published qualification indicators, conservative Premier League finish bounds, and career/season player comparisons when ESPN publishes the relevant data. Career statistics require explicit reveal.

## Regression checks
Run `npm ci && npm test`. For an offline-fixture browser smoke run, install Playwright with `npm install --no-save --package-lock=false playwright@1.51.1`, then `npx playwright install chromium` and `node tests/browser-smoke.mjs`. Tests cover nav, score reveal, data validation, qualification, reference samples and backup/restore. The ESPN feeds are unofficial, and real-feed coverage still requires live verification.

## Gladhander live integration
Dinger uses the exact vendored Gladhander 1.1.0 files from snowsences/Gladhander at 5db84a55e18af271bc179da0786862bb4f317aba. All six pages load the canonical tokens, components and icon factory. Sports-specific layout and statistical visualization rules remain local. Existing light-mode colors are retained as a local compatibility theme because Gladhander 1.1.0 defines dark themes only. Changes to shared tokens or components should be made in Gladhander after review, then pinned and vendored here; do not edit the vendored copies in Dinger.
