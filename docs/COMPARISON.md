# Two lives from the same birth

## Design and desk check

A player who explored a fork can inspect the completed paths side by side. Use the existing in-memory lives and opt-in archive. The comparison is read-only and has no simulation or storage API. Closing it restores the decision tree and any unanswered save prompt.

| Situation | Expected behaviour |
| --- | --- |
| First completion or an unfinished fork | Explain how to visit a different choice. Offer no hypothetical outcome. |
| Same name, another seed, different origin or different rules version | Exclude the unrelated life. |
| Identical choices and outcome history | Do not offer the same route twice. |
| Prefix text, location, roll or timing has changed since an old build | Do not claim two unrelated scenes are a common fork. Keep the saved story readable. |
| Different choice in a shared scene | Require both options to be available in both records. Show that pair first. |
| Same event later, same decision, changed result or address | Include the two accounts. Do not equate decisions solely by label. |
| Repeated illness, one-sided transfer, simultaneous events | Pair by exact time, event and occurrence. An unpaired scene must not shift later comparisons. |
| One hero dies earlier | Mark the end of the shorter life. Do not supply news or hypothetical choices after death. |
| Two nearly identical lives | Show both final outcomes and the fork even when all later decisions match. |
| Several forks | Select among them by date, subject and choice. Jump to the original node with no new decision. |

The full tree remains the detailed record. In the comparison hide identical decisions, separate the initial fork from later differences, and offer the final age, place, cause and family size. Later changes can also reflect chance and additional decisions. Never imply that every difference was caused solely by the first choice.

## Acceptance

- Prove alignment, no mutation and valid lineage in unit tests. Use a real replay for the 1959 disagreement and both film outcomes.
- At 375 and 1280 pixels complete two lives without saving the first, open comparison and navigate back to the fork. Verify no archive writes. Reload after saving only one life and ensure the declined route is gone.
- Check keyboard close, an archive with several branches and event text escaping. Review both desktop and narrow screenshots.

## Implementation notes

The archive, the decision map and the comparison use the same first-fork check in `js/branches.js`. The two histories must name the same birth and agree through the preceding decision. The first different answer must be available in both records. This deliberately excludes incompatible old text before the fork. The player can still read old results.

`js/compare.js` lists the objects and historical roles that only one route recorded. No ranking is assigned to age, family size, survival, suffering or official posts. In a narrow viewport the two sets of facts stay side by side, and longer accounts stack in reading order. Both have visible labels. Later differences pair occurrences at the same time and event. A later scene at a different address remains visible even if the answer text is unchanged.

The end screen keeps up to twelve recent completions in memory. Selecting an alternative does not archive a life. Comparison never duplicates the archive or mutates a bookmark. To compare beyond this session the player needs to save both endings in the same browser.

## Reviewed example

Under the original rules, seed 6 with St Petersburg and female locked reaches the 1959 rota. Taking the first answer throughout retains the joint project. Replaying from 1959 with the second answer and then taking the first available option leaves the two portraits instead. A third route starts with paid work in 1952. Tested the selector and archive preservation at 375 and 1280 pixels.

Under [version 2](CHANCE.md), seed 23 with the same filters exercises both film outcomes. The browser check also uses seed 243. It reloads at the 1912 fever, takes home care, reopens the same decision to call the doctor and compares both completed lives. The saved incident month survives the reload.
