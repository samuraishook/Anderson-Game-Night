# Anderson’s Game Night

A family game night hub: a shelf of games you tap to play, including Blitz, HangJr, Chess, Checkers, Four in a Row, card games, mini golf, pool, disc golf, a kart racer and a toddler-friendly racer.

It's a Progressive Web App (PWA). Open it in a phone browser and install it to the home screen. After the first visit it works offline.

## Install on a phone

- **Android / Chrome / Edge:** open the site and tap **📲 Install Game Night** on the home screen of the app (or use the browser menu, then *Install app*).
- **iPhone / iPad (Safari):** tap **Share**, then **Add to Home Screen**.

## What works where

| Feature | Installed app / GitHub Pages | Claude artifact link |
| --- | --- | --- |
| Play on one phone (pass and play) | ✅ | ✅ |
| Play vs the computer | ✅ | ✅ |
| Offline play after first visit | ✅ | ❌ |
| Online games with codes, live rooms | ✅ once Firebase is set up | ✅ |
| Shared scoreboard, leaderboards, chat, family names | ✅ once Firebase is set up | ✅ |

The two versions keep separate scoreboards: the Claude link uses Claude's storage,
the installed app uses your Firebase project.

## Turn on online play (one time, about 15 minutes)

Online play in the installed app runs on Firebase, a free Google service. `online.js`
connects the games to it; no game code changes.

1. Go to https://console.firebase.google.com and **Create a project** (any name, for
   example `anderson-game-night`). Google Analytics is not needed. The free Spark plan
   is enough.
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
   Each device signs itself in automatically; nobody needs an account.
3. Still in Authentication: **Settings → Authorized domains → Add domain →**
   `samuraishook.github.io`.
4. **Build → Firestore Database → Create database.** Pick a location near you, start in
   **production mode**. Open the **Rules** tab, replace everything with the contents of
   [`firebase/firestore.rules`](firebase/firestore.rules), and **Publish**.
5. **Build → Realtime Database → Create database.** Same location, start in **locked mode**.
   Open the **Rules** tab, replace everything with
   [`firebase/database.rules.json`](firebase/database.rules.json), and **Publish**.
6. **Project settings (gear icon) → General → Your apps → Web (`</>`)**. Register an app
   called "Game Night" (no Firebase Hosting). Copy the `firebaseConfig` values it shows
   into [`firebase-config.js`](firebase-config.js) (`apiKey`, `authDomain`, `projectId`,
   `databaseURL`, `appId`). These values are meant to be public.
7. Pick a **family code**: at least 6 letters or numbers, hard to guess
   (for example `anderson-blue-taco-42`). Don't post it anywhere public.
8. Publish the update. On each phone, open the app, enter the family code once, and
   online play is on.

**Privacy:** every game, score, name and chat message is stored under your family code.
Devices without the code can't see or join anything. To start fresh, pick a new code.

**Free plan limits:** Firebase's free plan allows about 50,000 reads and 20,000 writes a
day, which is plenty for family game nights. `online.js` combines very frequent saves
from the fast 3D games to stay well inside it.

## Project layout

```
index.html            The hub, plus Blitz, HangJr, Anagrams, Trash, Blackjack, Keno, scoreboard
*.html                One file per game, opened inside the hub
music.mp3             Background music
manifest.webmanifest  PWA manifest (name, colors, icons)
sw.js                 Service worker (offline cache)
online.js             Online play outside Claude (Firebase)
firebase-config.js    Your Firebase project settings (empty = offline only)
firebase/             Firebase security rules (and emulator config for testing)
vendor/               Bundled Firebase SDK and three.js (for the 3D games, offline too)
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
