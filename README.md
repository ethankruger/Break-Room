# Break Room

Six quick games for work downtime, in one vending machine. Plain HTML, CSS and JavaScript: no framework, no build step, no backend, no tracking. It installs to a home screen and works offline after the first load.

| Game | The idea |
|---|---|
| Deep Cut | Seven prompts, 25 seconds each. Rarer correct answers take you deeper. |
| Closest Call | Five numeric guesses, scored by how far out you are on a log scale. |
| Higher or Lower | One wrong call ends the streak. |
| Timeline | Slot eleven events into order. Three mistakes allowed. |
| Dock Stacker | Drop pallets, keep the stack balanced. |
| Merge Crates | Swipe to merge crates and fill orders. |

Every game has a daily round, the same for everyone on that date, and unlimited practice. Challenge links carry the game, seed and score, so a coworker plays the same round. Esc, or the sheet button, is the boss key.

## Run it

```
npm run serve     # http://127.0.0.1:8080/Break-Room/
npm run check     # validate content, then unit tests
npm run e2e       # play every game in Chromium (needs Playwright)
```

There is nothing to install to play or to run `check`. Node 22 or newer.

## Publish it

In the repository: Settings, Pages, Source, GitHub Actions. Each push to `main` then runs the tests and deploys. All paths are relative, so any repository name works.

## Change it

- After editing any shipped file, run `npm run stamp`. It rewrites the offline file list and version in `sw.js`. A test fails if you forget.
- Content lives in `data/`. Deep Cut answers are `["Name", tier, ["alias"]]`. `npm run validate` catches duplicates, missing fields, bad aliases and thin categories.
- If a content change alters what existing seeds deal, raise `CONTENT_REV` in `js/core/challenge.js`. Old challenge links then warn that the round may differ.
- `PLAN.md` covers the architecture and design decisions.

## About the content

Rarity tiers in Deep Cut are estimates, not survey results, and the game says so. Facts were written by hand from general knowledge and have not been checked line by line against sources. Anything likely to change carries an "as of" date.

A Deep Cut round can last 2 minutes 55 seconds if you use every second. The other games end within 2 minutes.

## Licences

Bagel Fat One and Barlow are under the SIL Open Font License. The texts are in `fonts/`. All art is drawn in code for this project.
