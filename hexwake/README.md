# Hexwake

A strategy card game for 2 to 5 players about one shared spell that everybody rewrites.
Play against bots, pass one phone around, or mix the two. Works offline.

- **Rules:** [rules.md](src/main/assets/game/rules.md) (the same file the in-game rulebook shows)
- **Install:** download `Hexwake.apk` from **Hexwake (latest build)** on the repo's Releases page

## Layout

The game is plain JavaScript in `src/main/assets/game`, shown by a small Android shell (`MainActivity.kt`).

| File | What it holds |
| --- | --- |
| `engine.js` | All rules. Tunable numbers are in `RULES` and `RACES` at the top |
| `ai.js` | The three bot levels. Bots never look at hidden cards |
| `art.js` | Cards, portraits and icons, drawn as SVG |
| `ui.js`, `style.css` | Screens and animation |

## Try it, test it, balance it

```
cd hexwake/src/main/assets/game && python3 -m http.server   # play in a browser
node --test hexwake/test/*.test.mjs                         # rule tests
node hexwake/tools/sim.mjs 400 1                            # quick stats from bot games
hexwake/tools/races.sh                                      # race balance with strong bots, about a minute
./gradlew :hexwake:assembleDebug                            # build the APK
```

Try a rule change without editing anything: `node hexwake/tools/sim.mjs 200 1 '{"exposed":6}'`.

Fonts: Grenze Gotisch and Alegreya Sans, both under the SIL Open Font License.
