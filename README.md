# Twin Lanterns

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/alovin/makefun-twin-lanterns/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/alovin/makefun-twin-lanterns/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

A spot-the-difference game set on a festival night. Two nearly identical
streets hang side by side — lantern strings, market stalls, blossom trees,
a bridge over the river, cats on the rooftops. One of the nights is lying:
find every difference before the lanterns dim.

## How to play

- Click either picture where the two nights differ. Found differences get a
  gold ring on both panels, and the remaining count sits in the HUD.
- A wrong guess costs **5 seconds**. Streaks of correct finds score more.
- **Hint** pulses a ring around one hiding difference (limited per level,
  −40 points).
- Eight levels: differences grow from **5 to 12** while the clock tightens.
- Keyboard: arrow keys move the mirrored ring cursor, `Enter` marks,
  `H` hint, `N` new scene. Sound is synthesized with WebAudio — plucked
  strings for finds, a wooden knock for misses, a gong for the clear.

Every street is generated from a seed, so each level (and each replay) is a
fresh arrangement of lanterns, windows, signs, kites, fireworks, boats and
reflections. Differences can be colour swaps, vanishings, growth or
shrinking, moved objects, windows lighting or going dark, and one roof cat
turning around.

## Run it

The game is plain static files with no build step and no dependencies.
Serve the `game/` folder over HTTP (ES modules do not load from `file://`):

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Screenshot presets used for the dossier live behind query parameters, e.g.
`?shot=cover&seed=20261215` (also `play`, `hint`, `win`).

## Layout

- `game/index.html`, `game/styles.css` — page and HUD
- `game/src/theme.js` — palettes, level table, seeded RNG
- `game/src/scene.js` — procedural festival street and element painters
- `game/src/differences.js` — choosing and describing each level's differences
- `game/src/audio.js` — WebAudio synth sound bank
- `game/src/main.js` — game flow, input, timer, overlays
- `main.ts` — copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via `vendor/makefun-game.ts` (from the make.fun kit)
- `screenshots/` — real renders of the game at 1280×720

## License

MIT — see [LICENSE](LICENSE).
