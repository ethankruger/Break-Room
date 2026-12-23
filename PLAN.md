# Break Room: plan

Six quick games for work downtime. Static files, no build step, no backend.

## Visual direction: the canteen vending machine

The home screen is a vending machine. Each game is a product on a lit shelf with a slot number (1 to 6, also its keyboard shortcut), a shelf label carrying your best score, and a daily lamp. Picking one makes the product drop into the tray, then the game opens. That is the one loud idea; everything around it stays flat and quiet.

| Token | Value | Use |
|---|---|---|
| Wall mint | `#BFDCCF` | page, the tiled canteen wall |
| Enamel cobalt | `#2440B0` | machine body, primary surfaces |
| Tube light | `#F4F7DC` | lit shelf interior, panels |
| Mustard | `#F6B91C` | main action |
| Tomato | `#D9382B` | misses, warnings (always with a symbol) |
| Ink navy | `#111C44` | text, outlines |

- **Type:** Bagel Fat One (fat snack-wrapper lettering) for names, scores and headings. Barlow (road-sign grotesque) for everything else. Both self-hosted, SIL OFL.
- **Shape:** thick ink outlines and solid enamel edges, not soft shadows.
- **Motion:** product idles on the shelf, the vend drop, and in-game feedback. All cut under reduced motion.
- Each game has its own scene, drawn in code: ocean, gauge, scoreboard, archive tape, loading dock, crate floor.

## Architecture

- `js/core/`: pure logic, no DOM where possible: seeded RNG, dates, fuzzy matching, scoring, save store and migrations, progress (XP, streaks, achievements), challenge links.
- `js/games/<id>.js`: each exports `{ meta, create(ctx) }`. `create` returns `{ pause, resume, serialize, destroy }`. Rules live in `js/games/rules/` so they can be unit tested.
- `js/ui/`: home, play shell, results, stats, settings, boss screen.
- `js/main.js`: hash router (`#/`, `#/play/<id>/<mode>`, `#/c/<id>/<seed>/<score>/<rev>`, `#/stats`, `#/badges`, `#/settings`).
- `data/`: content JSON. `tools/validate.mjs` checks it. `tools/stamp.mjs` writes the offline file list and hash into `sw.js`; a test fails if it is stale.

The shell owns the clock, pausing, saving and results, so a game only handles its rules and drawing.

## Decisions

- **Daily seed** is the local date (`d20260131`). Decks are dealt in full cycles, so a daily category does not repeat until its topic is used up.
- **Daily counts once.** Leaving mid-round keeps your place; it does not reset the round.
- **Deep Cut length:** 7 prompts at 25 seconds is 2:55 at worst, over the 2 minute limit. The brief is specific about 7 x 25, so that stands. It saves after every prompt, and submitting early is normal.
- **Other games** have a shift clock that ends the round inside 2 minutes.
- **Deep Cut scoring:** tiers 1 to 5 are worth 100, 180, 280, 420, 600 metres. A correct answer ends the prompt, so the choice is safe now or rarer later.
- **Ambiguous last names** resolve to the best-known player, which is the lowest score.
- **No year questions in Closest Call,** since percentage error on a year means nothing. Years live in Timeline.
