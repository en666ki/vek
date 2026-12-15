# Век

A Russian-language historical life game. The protagonist is born in 1898 and starts making decisions in summer 1906. Family, education, work, political borders, wartime choices and the people who remember them shape the rest of the life.

## Play locally

The game uses browser ES modules. No build or package installation is required. From the project root, run

```sh
python3 -m http.server 8932 --bind 127.0.0.1
```

Open [the game](http://127.0.0.1:8932/). Use **Выбрать самому** to lock any part of the origin before drawing a life. **До выбора** advances through the same simulation as normal playback. **Дневник** pauses playback while you read.

## Saves and replays

- One local bookmark tracks a life in progress. Previewing a new origin leaves this bookmark intact. Starting the new life replaces it.
- At death the bookmark is removed. Answer **Да, сохранить** to keep a completed life in the local archive. Declining still lets you explore the tree. Refreshing or closing the page discards unsaved endings. Up to 12 recent endings are held in memory for comparison.
- A point on the map opens a decision. Selecting another available answer replays the original history from the same seed up to that decision. An archived ending stays intact. A later change to the game rules may prevent exact replay.
- Data stays in local storage for this browser profile and origin. Use the same host and port when returning. Clearing site data removes the local saves.

## Verification

Node.js 22 was used for development. The simulation and tests have no external dependencies.

```sh
npm run lint
npm test
npm run audit:life
npm run readthrough
```

For the optional Chromium check, keep the local server running. Install the test dependency and its browser if they are missing.

```sh
npm install --no-save --package-lock=false playwright-core@1.58.2
npx playwright-core install chromium
npm run test:browser
```

The browser check uses isolated contexts at 375 and 1280 pixels. It exercises the bookmark, diary, end-of-life question, archive, map and replay.

## Design notes

- [Playthrough audit and before/after metrics](docs/AUDIT.md)
- [Mechanics and state](docs/DESIGN.md)
- [Content review and acceptance rules](docs/CONTENT.md)
- [Historical sources and open questions](docs/HISTORY.md)

Historical events serve as constraints on fictional biographies. Risk weights are gameplay estimates. The simulated cohorts do not measure historical population outcomes.
