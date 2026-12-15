# Anderson’s Game Night

A family game night hub: a shelf of games you tap to play, including Blitz, HangJr, Chess, Checkers, Four in a Row, card games, mini golf, pool, disc golf, a kart racer and a toddler-friendly racer.

It's a Progressive Web App (PWA). Open it in a phone browser and install it to the home screen. After the first visit it works offline.

## Install on a phone

- **Android / Chrome / Edge:** open the site and tap **📲 Install Game Night** on the home screen of the app (or use the browser menu, then *Install app*).
- **iPhone / iPad (Safari):** tap **Share**, then **Add to Home Screen**.

## What works where

| Feature | GitHub Pages (PWA) | Claude artifact link |
| --- | --- | --- |
| Play on one phone (pass and play) | ✅ | ✅ |
| Play vs the computer | ✅ | ✅ |
| Offline play after first visit | ✅ | ❌ |
| Online games with codes, live rooms | ❌ | ✅ |
| Shared scoreboard, leaderboards, chat, family names | ❌ | ✅ |

Online features use Claude's artifact runtime (`window.claude`: database, sign-in and live rooms), which only exists inside claude.ai. On GitHub Pages those buttons show a "couldn't connect" message and everything else keeps working. To get online play in the PWA, the games need to be moved onto a hosted backend (for example Firebase or Supabase).

## Project layout

```
index.html            The hub, plus Blitz, HangJr, Anagrams, Trash, Blackjack, Keno, scoreboard
*.html                One file per game, opened inside the hub
music.mp3             Background music
manifest.webmanifest  PWA manifest (name, colors, icons)
sw.js                 Service worker (offline cache)
icons/                App icons (icon.svg is the source)
.github/workflows/    GitHub Pages deploy
```

## Releasing a new version

1. Change the game files.
2. In `sw.js`, bump `VERSION` (for example `v1.0.0` → `v1.0.1`). Installed apps only download new files when this changes.
3. If you added a new game file, add it to the `PRECACHE` list in `sw.js`.
4. Merge to `main`. The **Deploy to GitHub Pages** workflow publishes it.

One-time setup: in the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.

## Run locally

```
python3 -m http.server 8080
```

Then open http://localhost:8080. Service workers need `localhost` or HTTPS.
