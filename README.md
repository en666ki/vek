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
- [Chance, versioned replays and paired checks](docs/CHANCE.md)
- [Content review and acceptance rules](docs/CONTENT.md)
- [Historical sources and open questions](docs/HISTORY.md)

Historical events serve as constraints on fictional biographies. Risk weights are gameplay estimates. The simulated cohorts do not measure historical population outcomes.

## Reproducible starting draws

Each press of «Родиться» draws a new seed. A starting link recreates one birth. It contains no choices. With the same game version, seed, origin and choices, the same history plays again. The speed controls and saving have no effect on the outcome.

New games and links with `rng=2` use separate draws for each person and risk. Decisions can change where someone lives, who helps, or whether the same illness proves fatal. Adding a friend no longer changes when an unrelated brother dies in another city.

- [Evdokia Ermakova, St Petersburg](http://127.0.0.1:8932/?start=243&place=spb.city&sex=f&rng=2). Take the first available answer four times. At «Горячка» in July 1912, compare home care with calling the doctor. You can reopen this choice from the final tree.
- [Alexei Sorokin, Ryazan](http://127.0.0.1:8932/?start=16&place=ryazan.village&sex=m&rng=2). Take the first available answer apart from the two alternatives to try at «На чёрный день» in 1932. Look for the changed offer the following spring and the same letter from Moscow.
- [Priska Kravchenko, Poltava](http://127.0.0.1:8932/?start=1&place=poltava.village&sex=f&rng=2). Follow the first answers. Try staying in 1922 instead of leaving for Siberia. Compare illnesses and local reports in 1932–33.

### Original starting links

Bookmarks, saved lives and unversioned links preserve the original sequence. Press «Жить» on these links for the original version. «Та же семья, новые правила» previews the same birth under version 2. Compare branches only within one version. In the following two examples, take the first available option at every decision.

- [Vasilisa, St Petersburg](http://127.0.0.1:8932/?start=1&place=spb.city&sex=f) takes a provincial Cheka clerical job in 1921, stays on through the OGPU transition and accepts an NKVD posting in 1934.
- [Fyodor, Ryazan](http://127.0.0.1:8932/?start=15&place=ryazan.village&sex=m) applies to the party in 1925, becomes a member in 1927 and moves to salaried district committee work in 1929.

The end screen includes a link for replaying a birth without publishing any decisions. The local archive stays in the original browser. An earlier build may draw a different route from the same seed. For constraints, test cases and credits see [the second review](docs/PATHS.md) and [documentary material](docs/ART.md).

### Postwar playthroughs under the original rules

Open a starting draw and press «Жить» to replace the current bookmark. These choices reproduce the checked examples on the current version.

- [Evdokia in Leningrad](http://127.0.0.1:8932/?start=6&place=spb.city&sex=f) takes the first available option except in January 1959. Choose the second option then. In 1963 she can make peace with her former student.
- [Olga in Leningrad](http://127.0.0.1:8932/?start=2&place=spb.city&sex=f) follows the last available option. Listen for the neighbour from 1961 in the 1984 recording.
- [Maria in the Ryazan countryside](http://127.0.0.1:8932/?start=10207&place=ryazan.village&sex=f) follows the first available option. The committee job leads to the Thursday story. This route also reaches the centenary.

See [the postwar design, evidence and acceptance runs](docs/AFTERWAR.md). In the conclusion, the dated entries under «Что изменили ваши решения» jump to the corresponding choices in the tree. Jumping only inspects the decision. Choosing an alternative starts another branch.

### Comparing lives

After reaching the end, pick a different answer in the decision tree and finish the new branch. Open «Сравнить ветви» to see the first changed decision, keepsakes and roles unique to each life, and later differences. Select another completed route in the same window, or use «К развилке в дереве» to inspect the point where they parted.

For a short example, start [Evdokia](http://127.0.0.1:8932/?start=6&place=spb.city&sex=f) with the first available option at every stop. At the end, find «У кого сегодня четверг» in January 1959. Try the second choice and keep taking the first option afterwards. Both endings are available in the same tab. Save each one separately to compare them after a reload.

The game uses up to 12 recent endings in memory as well as saved lives. No extra storage is written when comparing them. See [comparison rules and checks](docs/COMPARISON.md).
