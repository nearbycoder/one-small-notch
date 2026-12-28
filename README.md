# One Small Notch

*Cut one small notch. Let the water do the rest.*

[**Play it**](https://nearbycoder.github.io/one-small-notch/play/) · [Website and trailer](https://nearbycoder.github.io/one-small-notch/) · [Buy me a coffee](https://buymeacoffee.com/nearbycoder)

![Water wheels, buckets and a goat in the path of a flood](docs/media/shot-3.jpg)

A free incremental game for your browser. You drag a spade across an earth dam. A trickle widens its own cut, the bank goes, and the water finds its own way down a staircase of clay terraces, turning whatever it meets. It earns by what it does: soaking ground until it's green, turning wheels, filling basins, tripping one thing after another.

The sea left ninety years ago. Everybody knows that. Tamsin Oke has her grandmother's spade, a house on top of the hill, and a voice in a pipe telling her where to dig.

- Real water. A heightfield simulation that erodes the clay it runs over, at the same rules on every device
- 96 upgrades on a hand-drawn map, and two oaths, Torrent and Patience, that shut each other's doors
- A full story with voices and captions, a finale you play, and twelve more valleys after the credits
- Mouse, touch, keyboard or gamepad, for the whole game
- Saves in your browser. No sign-in, no tracking

## Controls

| | Dig | Look around | Map |
|---|---|---|---|
| Mouse | Drag across the dam | Drag elsewhere, wheel to zoom | Click it |
| Touch | One finger across the dam | One finger elsewhere, two to zoom | Tap it |
| Keyboard | Arrows and Space | W A S D, Q E, + − | M |
| Gamepad | Left stick and A | Right stick, triggers | Y |

Settings has reduced motion, larger text, caption and volume controls, and dig-by-tap for anyone who would rather not hold a button.

## Build it

You need Node 22 or later and [Blood](https://blood-lang.org) 0.0.24. The built game is already in `docs/`, so to play from a checkout you only need the last line.

```sh
npm ci
npm run build          # src/*.blood -> docs/play/game.wasm and docs/play/js/layout.js
npm run serve          # then open the address it prints
```

`BLOOD=/path/to/blood` picks a compiler. There is no bundler: the page loads plain JavaScript modules.

### Where things are

| | |
|---|---|
| `src/` | The whole game in Blood: water, erosion, machines, upgrades, money, story gates, finale, postgame |
| `docs/play/js/` | What draws it, plays it, listens to your hands and saves |
| `docs/` | The website, served by GitHub Pages |
| `tests/` | Rules, saves, upgrades, builds, simulated campaigns, and real-input playthroughs |
| `tools/trailer/` | The trailer as code: shot list, cut, narration, music and mix |

### Tests

```sh
bash tools/build.sh check                     # blood test, check and lint
npm test                                      # shaders, saves, story, builds, layout and a quick look at pace (minutes)
npm run pace                                  # eleven simulated campaigns and the weak spot: never 15 minutes without something new
node tests/upgrades.mjs                       # buys all 96 and measures what each one does
node tests/campaign.mjs torrent 5 all         # one simulated player, start to credits
node tests/hands.mjs mouse 1280x720 40        # real browser, real input events; prints its seed, SEED=n plays it again
node tests/layout.mjs firefox                 # everything open at 21 sizes: nothing may lie over anything else
node tests/pages.mjs chromium 390x844         # every page and menu: labels, targets, text size, frame times
DRIVER=gl node tools/trailer/film.mjs OUT --still dry look  # the same scenes on another graphics driver, for tests/drivers.py
```

### The trailer

```sh
node tools/trailer/film.mjs FRAMES            # films every shot, one frame at a time
python tools/trailer/mix.py FRAMES OUT        # needs numpy and ffmpeg
```

## Credits and licence

Made with AI tools: designed, written and coded by Claude, voices and sound from ElevenLabs, portraits from OpenAI ImageGen. [CREDITS.md](CREDITS.md) says exactly what made what. Code is MIT; original media is CC BY 4.0.
