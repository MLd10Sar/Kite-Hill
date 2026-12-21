# Kite Hill

A short 3D browser game set on a hillside inspired by old Kabul. One kite in the sky has no shadow. Follow it.

- 3 story chapters, plus two arcade modes: **Kite battle** and **Kite running**
- Marbles, a cat, football, pigeons, toys, butterflies, 18 journal stickers
- Kite painter, 8 papers and 7 marks, photo mode with filters
- Cel-shaded, painted look and plucked-lute music, all generated in code
- One file (`index.html`, about 690 KB). No server, no internet needed

Created by **BhmN**.

## Play

Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari). Progress saves automatically in that browser.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | W A S D or arrow keys | Left stick |
| Run | Shift | Push the stick all the way |
| Look around | Drag with the mouse | Drag on the screen |
| Use / pull the string | E or Space | Action button |
| Jump (while walking) | Space | Jump button |
| Let go / step back | Esc | Back button |
| Photo mode | P | Photo button |
| Journal | J | Journal button |
| Sound on or off | M | Sound button |

## Build

Needs Node.js 18 or newer.

```
npm install
node build.mjs
```

`build.mjs` bundles `src/main.js` with esbuild and inserts it into `src/page.html`, writing `index.html`.

## Test

Needs Python 3 and Playwright.

```
pip install playwright
python -m playwright install chromium
python3 playtest.py
```

The play test opens `index.html#test`, plays through every chapter and mode, and prints one line per check. The `#test` address turns on a test hook (`window.kite`); normal players never see it.

`shot.py` and `mob.py` take screenshots for visual checks (desktop and phone layouts).

## Files

```
src/
  main.js      renderer, frame loop, input, player, camera, chapter 1, saving
  world.js     the hill, houses, sky, collision areas, toon material
  people.js    characters and their animation
  chapters.js  chapters 2 and 3, kite making, night flight, kite battle
  play.js      marbles, cat, football, pigeons, toys, jump, particles
  extras.js    stickers and journal, butterflies, photo mode, kite painter
  running.js   kite running mode
  sound.js     all sound, synthesised with Web Audio
  page.html    page, HUD and styles
build.mjs      build script
playtest.py    automated play test
index.html     the built game
```

## Share it

Upload `index.html` to any static host:

- **itch.io:** new HTML project, upload a zip with `index.html` inside, choose "This file will be played in the browser".
- **GitHub Pages:** put `index.html` in a public repository and turn on Pages.
- **Offline:** send the file; it opens by double-click.

## Android (Google Play)

`android/` is a small Expo app that runs the game in a full-screen WebView, fully offline. `store/` holds the icon, feature graphic, screenshots and listing text (`store/listing.md`).

1. Create the Expo project and copy the files in:
   ```
   npx create-expo-app@latest kite-hill-android --template blank
   cd kite-hill-android
   npx expo install react-native-webview expo-status-bar
   ```
   Copy `App.js`, `app.json`, `eas.json`, `game.js` and the `assets/` folder from `android/` into it, replacing the template's files.
2. Try it on a phone: `npx expo start`, then open it in Expo Go.
3. Build for Google Play (EAS creates and keeps the signing key for you):
   ```
   npm install -g eas-cli
   eas login
   eas build -p android --profile production
   ```
   Download the `.aab` it produces and upload it in Play Console.

After changing the game: `node build.mjs`, then `node android/make-game.mjs`, copy the new `game.js` across, raise `versionCode` in `app.json` and build again.

The package name `com.bhmn.kitehill` is permanent once uploaded to Play Console. Change it in `app.json` before the first upload if you want another.

## Credits

Game, design and code: BhmN. Built with [three.js](https://threejs.org) and [esbuild](https://esbuild.github.io).
