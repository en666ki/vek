# Fair comparisons across branches

## Paper check before implementation

A fresh life gets a random seed. The existing birth draw stays unchanged, including the parents and siblings. From the opening scene onward, a random value belongs to a specific question. Do not assign the next number from a single sequence to whichever question happens to be asked next.

| Paired case | Shared information | Legitimate difference |
| --- | --- | --- |
| A friend joins in one branch | Other people's identities and monthly health draws | The new friend can testify or help |
| One player reads, one hears neighbours | A distant parent's date and cause of death | How and when news reaches the hero |
| A mobile household leaves the famine area | The crisis calendar and each person's underlying draw | Exposure ends on leaving, subject to calendar resolution |
| A patient has a better treatment option | One underlying draw for that incident | Probability threshold, cost and eventual health |
| A student is unavailable | Relative priority of all remaining candidates on that date | Eligibility, weights and the winning scene |
| Different numbers of time steps | Monthly exposure at fixed calendar points for everyone | The displayed decision may wait for the next stop |
| A player reloads, skips, opens a card or forks | The same seed, rules and past results | Nothing until a different decision |
| An existing save or unversioned starting link | Original generator, dates, family draw and actions | Only an explicit new start changes versions |

## Model

- Keep the old sequential stream for the birth draw and version 1. New games use version 2. Versioned links and stored lives carry the rules. A legacy birth preview can start the current rules with the same birth. A comparison cannot span versions.
- Use small, local seeded generators addressed by purpose and stable keys. Do not mix in the number of people, total number of decisions, menu order, display speed or selected button. A local name draw may consume several samples without changing other streams.
- Use a separate identity for each later encounter, based on the source, place, date and role, including an ordinal only within the same encounter. Initial family identities are fixed. A later change of relationship preserves identity.
- For each person and month use a shared latent risk. Apply the local age, sex, time and crisis multiplier. Use the same calendar convention for hero illness and regional exposure. At monthly midpoints, an annual risk q becomes 1 − (1 − q)^(1/12). For a stable annual rate twelve checks retain that rate. Crisis boundaries and moves are resolved to the nearest monthly check. Keep one incident of each type per engine step. The first hit anchors its decision roll.
- Different causes use different draws. A seasonal harvest is tied to place and year. Weighted scenes compete on separate draws per date, slot and event. Changing one candidate cannot reshuffle two other candidates. A changed history can still make different scenes eligible.
- Keep the historical schedule independent of player actions. Regional conditions may be visible even when the protagonist never experiences a personal crisis. Do not expose hidden risks, undelivered deaths or unknown future events.

## Acceptance

1. Check legacy fixtures against recorded hashes including family, trail, death and RNG. Check origin equality and serialized replay across rules.
2. Compare split and unsplit time, different household sizes and candidate orderings. Check the same injury under low and high risk. Test movers, an unchanged distant parent and a letter whose delay changes independently.
3. Exercise regular play, replay and old/new starting links in Chromium. Run the existing 3,000-life suite and the pacing audit. Recheck availability of historic roles and rare centenary paths under the new rules.

## Local reports and replay wording

| Trigger | Recipient and text | Negative case |
| --- | --- | --- |
| Start of the civilian typhus wave | People in the affected regions hear a neighbour's account of a household seeking help. | No claim that a particular relative is sick. No report to a soldier on a separate front. |
| Food shortage in the Volga region, 1921 | Local talk about buying flour by the cup. | No report after moving out of the region. |
| Food shortage in the Poltava or Volga region, 1932 | A neighbour describes the price of food in household goods. | No assumption about the player's hidden reserve or ownership of livestock. |
| Start from an old link | Keep the old sequence, offer an explicit preview using the new rules. | Previewing either start must leave the bookmark alone. |
| Start from a completed life | Describe the link as a return to the same childhood. | No suggestion that the ending is prescribed. |

These fictional local voices follow the existing crisis calendar. They are not archival quotations. They do not consume a draw or reveal a personal incident. Keep them out of archived version 1 replays.

## Verification notes

Reproduced cases use the first available answer except for the indicated fork. The URLs are in the [README](../README.md#reproducible-starting-draws).

| Version 2 start | Fork | Observed result |
| --- | --- | --- |
| 243, St Petersburg, female | Fever in July 1912 | Home care ends the life. Calling a doctor allows this route to reach 1968. Both branches use the same incident month. |
| 16, Ryazan, male | Reserve in 1932 | Keeping food opens the reserve in 1933. Giving food leads to the neighbour's return visit. The brother in Moscow dies in April 1941 in both runs. The letter arrives at the same time. |
| 1, Poltava, female | Leave in 1922 or stay | A family in Siberia avoids the local hunger episode of 1932–33. The unrelated illness in 1933 occurs on both paths with the same treatment result. |
| 3185, Ryazan, female | First answers throughout | The centenary precedes the final old-age choice. |

Five version 1 fixtures match the pre-change hashes of the complete decision history, people, death and generator state. The browser suite opens old and new links, reloads both kinds of bookmark and compares branches at mobile and desktop widths. The storage key `vek.save.v2` predates this change. The field `v` inside the saved object determines the random rules.

The fixed 1,000-life audit reached 1946 in 442 runs, with 27.3 decisions per life overall and 42.1 among those reaching 1968. The 90th percentile of the longest late-life decision gap was 4.2 years. No scene had a single action. There were no marriages at the front. These figures describe the automated strategies and this content revision.

### Limits

The monthly check discretizes the calendar. The interface still stops at the end of a simulation step. A crisis may be displayed later than its underlying month. Health and location are taken from the state for the interval. A decision reached at its end applies from then on. Separate draws prevent incidental reshuffling but do not prevent real consequences from accumulating. New story text or eligibility rules can still invalidate a historical replay. The existing prefix check stops before rewriting an incompatible archived path.
