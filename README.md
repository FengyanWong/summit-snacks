# Summit Snacks

<img src="dist/scout.svg" width="132" alt="A red panda hiker carrying a rolled blanket">

**Three dice · Seven days · One red panda**

Can you reach the summit before nightfall on day seven? A six can carry you six miles up the mountain, but it might be the only thing keeping you warm in tonight’s blizzard.

[Download Summit Snacks](https://github.com/FengyanWong/summit-snacks/archive/refs/heads/main.zip), extract the archive and open [dist/index.html](dist/index.html) in your browser. The game works offline.

## Choose a trail

| Trail | Difficulty | Distance | Starting snacks |
| --- | --- | ---: | ---: |
| Berry Pass | Easy | 26 miles | 4 |
| Copper Ridge | Tricky | 30 miles | 3 |
| Frost Peak | Expert | 33 miles | 2 |

## Plan your day

Check the seven-day forecast, then assign one die to each row. Swap as often as you like before choosing **End day**.

- **Hike** moves you one mile per pip. Reach the summit and you win immediately, before dinner or the overnight weather.
- **Forage** adds one snack per pip. Dinner costs three snacks. Each missing snack costs one energy, and your pack holds up to eight leftovers.
- **Shelter** protects you from tonight’s weather. Lose one energy for each pip below the forecast number. Beat it by at least two and eat a full dinner to recover one energy.

You start with six energy, the most you can carry. The trip ends if you run out of energy or finish day seven short of the summit.

## Controls

Tap two rows to swap their dice, or drag a die onto another row. Once per day you can spend one snack to reroll one die.

| Key | Action |
| --- | --- |
| `1`, `2`, `3` | Select Hike, Forage or Shelter. Select a second row to swap. |
| `R` | Reroll the selected die or choose one to reroll. |
| `Enter` | End the day. |
| `Esc` | Clear your selection. |

## Try another approach

Every trip has a winning plan that needs no rerolls. Replay the same trip to try a different strategy, or start with fresh rolls. The trip’s seed fixes each day’s dice and its optional reroll, so spending a snack today leaves tomorrow’s dice unchanged.

Your progress saves in this browser when local storage is available.

## Under the hood

The game code and SVG illustrations are original. The bundled fonts are [DM Sans](dist/assets/dm-sans-license.txt) and [Fraunces](dist/assets/fraunces-license.txt). Run `node verify.cjs` from the project root to check the rules, saved trips, solvability and offline files.

[Explore the rest of Pocket Arcade](https://github.com/FengyanWong/pocket-arcade)
