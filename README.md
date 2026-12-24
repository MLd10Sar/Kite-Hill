# Kite Hill

A short 3D browser game set on a hillside inspired by old Kabul. One kite in the sky has no shadow. Follow it.

- 4 story chapters, plus arcade modes: **Kite battle** and **Kite running**
- **Kite festival**: five named rivals, each with a fighting style and wind, then chase the kite you cut to keep it
- **Daily challenge**: the same challenge for everybody on the same date
- **Your rooftop**: caught festival kites, a lantern per rival beaten, a marble jar and flower pots that grow with your stickers
- **Lantern flight**: fly over the old city at dusk with one candle, light 30 dark roof lanterns and watch the streets wake up
- **One place too many** (chapter 4): ten neighbours are home, each with a reason not to come to supper. Bake, chase, carry, listen and walk with them until every lantern over the cloth is lit
- **Street games**: three real Kabul games on the terrace against the neighbourhood kids: *tushla bazi* (glass marbles), *sangirag* (stone throwing) and *tokhm jangi* (egg fighting), in short versions
- Balls that curl, bounce down the stairs and knock into each other; leaves that scatter, grass that parts, a pool that ripples
- **Every light has a name**: each roof belongs to a neighbour with a line of their own. Whoever you meet appears on a night map in the journal and keeps a light on in the valley, and the last window explains the kite with no shadow
- Marbles, a cat, football, pigeons, toys, butterflies, hens, 30 journal stickers
- Kite painter, 13 papers and 10 marks (some are festival prizes), a kite collection in the journal, photo mode with filters
- Cel-shaded, painted look and plucked-lute music, all generated in code
- One file (`index.html`, about 800 KB). No server, no internet needed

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

`build.mjs` bundles `src/main.js` with esbuild and inserts it, with the two font files, into `src/page.html`, writing `index.html`.

## Test

Needs Python 3 and Playwright.

```
pip install playwright
python -m playwright install chromium
python3 playtest.py     # the original 120 checks
python3 playtest2.py    # 94 checks for version 2: save migration, festival, chase, daily, rooftop, journal, menus, lantern flight
python3 playtest3.py    # chapter 4 played from start to end, twice, with different answers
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
  light.js     the finishing light: glow, sun and moon beams, colour grade (switches itself off on slow machines)
  play.js      marbles, cat, football, pigeons, toys, jump, particles
  extras.js    stickers and journal, butterflies, photo mode, kite painter
  glide.js     lantern flight over the city, the valley map
  street.js    the three street games
  folk.js      chapter 4: the neighbours, talking, followers, errands and the supper
  nature.js    leaves, pool water, and what the grass feels
  names.js     the 30 neighbours and the tune the roofs play
  running.js   kite running mode, the festival kite chase and the daily run
  rooftop.js   your rooftop and the neighbour's laundry
  sound.js     all sound, synthesised with Web Audio
  page.html    page, HUD and styles
  lora*.woff   the typeface, cut down to the letters the game uses
build.mjs      build script
playtest.py    automated play test (version 1 features)
playtest2.py   automated play test (version 2 features)
playtest3.py   automated play test (chapter 4)
shot4.py       pictures of chapter 4
kite-hill-v1.html  the version 1 build, kept
index.html     the built game
```

## Saves

Progress is stored in the browser under `kite-hill`. Version 2 adds `v`, `fest`, `trophies`, `daily` , `glow` (most roofs lit in one flight) , `names` (neighbours met) , `games` (street game wins), `guests` (who already sits at the supper) and `said` (what the supper remembers). A version 1 save loads with all of its progress and gets defaults for the new fields; every field is checked on load.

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

Game, design and code: BhmN. Built with [three.js](https://threejs.org) and [esbuild](https://esbuild.github.io). Typeface: [Lora](https://github.com/cyrealtype/Lora-Cyrillic), SIL Open Font License 1.1.
