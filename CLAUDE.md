# Anderson’s Game Night: working notes for Claude

## Where the game comes from
The game is built and edited as a Claude artifact, "Anderson’s Game Night"
(slug `f88bfc44-9c51-42f0-ac6d-e6bc80e53692`). This repo is the installable
PWA copy of it, published to GitHub Pages from `main`.

PWA-only files (not in the artifact, keep them when syncing): `manifest.webmanifest`,
`sw.js`, `icons/`, `.github/`, `README.md`, `CHANGELOG.md`, `CLAUDE.md`, and the
PWA block in `index.html` (manifest/icon tags in `<head>`, the `#pwaInstall` button
and `#pwaIosTip` after `#hubWho`, and the PWA `<script>` before `</body>`).

## Update workflow (agreed with the user)
1. When the user makes updates to the game, add them to the app here:
   pull the changed files from the artifact into the repo, re-apply the PWA
   block to `index.html` if it was overwritten, add any new game file to
   `PRECACHE` in `sw.js`, and test it (local server + offline check).
2. Commit the changes and log them under the in-progress version in `CHANGELOG.md`.
3. Then ASK the user: push this update to GitHub now, or wait for more changes?
   Never push to GitHub without asking.
4. When the user says push:
   - set `VERSION` in `sw.js` to the version being released (e.g. `v1.1.0`)
     so installed apps download the new files,
   - move the in-progress section in `CHANGELOG.md` to released, with the date,
   - push to `main` (this deploys to GitHub Pages),
   - then start the next version: add a new in-progress section to `CHANGELOG.md`.

## Versions
- 1.0 is the first release (the initial PWA).
- Each push to GitHub is one version; the next one counts up by one: 1.1, 1.2, 1.3 …
- The current version and what is in it are in `CHANGELOG.md`.
