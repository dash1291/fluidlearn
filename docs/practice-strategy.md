# Practice strategy: when to practise and when to learn

Read this before changing how practice items are chosen, when an item needs practice, or the Learn nudge.

## What it does

A learner should neither keep learning without practising nor keep practising without learning anything new. Code turns the stored results into facts per item and a summary per learner, and two things read them:

- **The nudge line on opening Learn.** At most one fixed line above the chat, with a link to Practice when the verdict is to practise. Most of the time there is no line.
- **The practice session.** The choice of its 4 review items, and the tutor's closing line.

## Where it is defined

| Concept | File and name |
|---|---|
| Item pool (items from the Learn extracts, oldest compaction first) | `poolFrom` in `src/lang-app/practice/pool.ts` |
| Item identity | `itemKey` in `src/lang-app/practice/pool.ts` |
| Counted sessions (finished or abandoned, not the current one) | `countedSessions` in `src/lang-app/practice/pool.ts` |
| Key of a stored session item (`sourceKey`, else `itemKey` of its text) | `keyOfSessionItem` in `src/lang-app/practice/pool.ts` |
| Sizes and thresholds | `SESSION_SIZE`, `NEW_PER_SESSION`, `REVIEW_PER_SESSION`, `MIN_POOL` in `src/lang-app/practice/pool.ts` |
| Per-item facts, gap and due rule | `itemFacts` (`ItemFacts`) in `src/lang-app/practice/facts.ts` |
| Learner summary | `learnerSummary` (`LearnerSummary`) in `src/lang-app/practice/facts.ts` |
| Verdict | `practiceVerdict` in `src/lang-app/practice/facts.ts` |
| Review-slot order | `orderReview` in `src/lang-app/practice/select.ts`, called by `selectPracticeItems` |
| Learn nudge: verdict for a learner | `verdictFor`, `loadPracticeNudge` in `src/lang-app/practice/nudge.ts` |
| Learn nudge: the fixed lines | `src/app/learn/[language]/LearnNudge.tsx`; `loadLearnBootstrap` (`src/lang-app/learn/bootstrap.ts`) computes the verdict, the page in `src/app/learn/[language]/page.tsx` passes `practiceNudge` through `LearnClient.tsx` |
| Closing-line facts block | `promptFactsFor`, `factsSection` in `src/lang-app/practice/promptFacts.ts`; the closing-line rule in `getPracticePrompt` (`src/lang-app/practice/prompt.ts`); `loadHistory` in `src/app/api/practice/message/route.ts` sets `params.practiceFacts` |

## The rules

- **An item needs practice when it was never practised, or the time since it was last practised is longer than its gap.** The gap is 1 day after a first right answer, doubled for each further right answer in a row (1, 2, 4, 8 days and on), and back to 1 day after a wrong answer. Practice should depend on the time since the last practice, with gaps that grow as the item is remembered. This is half-life regression with fixed weights, the simplest form consistent with the research below, and each gap can be explained and unit-tested. The time since last practice is elapsed time (`now > dueAt` in `itemFacts`), so it needs no time zone. Both finished and abandoned sessions count, as in item selection.
- **The verdict is `practise` at `SESSION_SIZE` (10) or more items needing practice.** Ten is one session's worth, so the learner has a full session to do. `practiceVerdict` reuses `SESSION_SIZE`, which also sets the session length in `select.ts` (`min(10, pool)`, at least 1), so changing it moves both; `MIN_POOL` only sets the `learn` verdict (see "Change a threshold"). The Learn nudge and the closing-line verdict both go through it.
- **The verdict is `learn` below `MIN_POOL` (5) items needing practice, when anything has been learned.** Below 5 there is too little left to practise, so new material is worth more. This does not limit sessions: a pool of any size above 0 still gives a session. With nothing learned the verdict is none, because there is nothing to send the learner back to Learn for.
- **Otherwise the verdict is none, and there is no line.**
- **There is no score check in the verdict.** A wrong answer resets its item's gap, so misses already raise the count of items needing practice; a score would repeat what the count says.
- **The nudge is a rule in code with a fixed line, not a model call.** Its input is a count, so a model would mostly reproduce the threshold, at the cost of a call, a delay on opening Learn and run-to-run differences. The line never shows a number (the "No "due" count in the UI" rule in [practice-mode.md](practice-mode.md)). If the read fails, `loadPracticeNudge` logs the error and shows no line. The page does not compute it when it opens with `?practiceSession=`, and `LearnNudge` shows nothing when the learner arrives from a practice session.
- **The learner can dismiss the line for the rest of the day.** A Dismiss button hides it and stores today's local date (YYYY-MM-DD) in `localStorage` under `learn-nudge-dismissed:<language>:<verdict>`; the line is hidden while the stored date is today, so it returns the next day and a changed verdict shows its new line at once. Nothing is stored on the server. The component renders nothing until the stored value is read on the client, so a dismissed line never flashes; if `localStorage` fails, Dismiss hides the line until the page reloads.
- **Review slots are ordered: furthest past due first, then recently missed, then the rest at random** (`orderReview`). Random picks ignore the items spacing research says to revisit. Past due is not the same as oldest: a well-known old item has a long gap and is not due, so it does not come first. Recently missed means a wrong answer among the item's last 3 (`RECENT_WINDOW` in `facts.ts`), and items missed more often come first. The 6 new slots are unchanged: never practised items, oldest learned first. Review candidates still leave out the items of the most recent past session that has results, and the groups still fill in for each other, as described in [practice-mode.md](practice-mode.md).
- **The closing line gets the verdict and the session items' facts, never numbers.** `factsSection` lists, for each session item, whether it was practised before, whether it was missed in earlier sessions and its last miss note, and `prompt.ts` tells the tutor to state no count. The block is for the closing line only. The facts are read on every practice message in `loadHistory`; if the read fails the block is left out and the session goes on without it.

## Research behind it

The numbers here are the choices of the code (1 day, doubling, 10, 5), not findings. The research gives the direction.

- **Testing beats re-study.** Roediger & Karpicke 2006 ([paper](https://psychology.ecu.edu/wp-content/pv-uploads/sites/216/2019/03/Roediger-Karpicke-2006.pdf)): after a week, learners tested three times recalled 61% of a text, learners who studied it four times 40%; after five minutes studying alone was ahead. It is the reason to nudge toward Practice at all. Limit: prose, not vocabulary; those who only studied were the most confident they would remember.
- **Gaps should grow.** Cepeda et al. 2006 ([abstract](https://pubmed.ncbi.nlm.nih.gov/16719566/)) and 2008 ([paper](https://www.yorku.ca/ncepeda/publications/CVRWP2008.html)): the best gap between practice grows with how long the learner must remember, about 20% of a few-week delay and about 5% at a year. It supports a time-based gap. Limit: measured for a fixed test date, which a learner here does not have.
- **Half-life regression.** Settles & Meeder 2016 ([paper](https://aclanthology.org/P16-1174.pdf)), Duolingo: recall chance is 2^(-delta/h), delta the time since last practice and h a per-word half-life from counts of right and wrong answers plus word difficulty. Leitner boxes are a special case with fixed weights, and the trained model cut prediction error by at least 45% against Leitner. Duolingo uses it for due words and strength meters. The doubling gap is its fixed-weight form. Limit: the weights here are not trained, so the gaps are not optimal.
- **Backlog before new material.** The Anki manual ([deck options](https://docs.ankiweb.net/deck-options.html)) and FSRS ([algorithm](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm)): items are reviewed when estimated recall falls to 90% by default, and higher retention costs sharply more reviews. New cards add future review load, and with an overdue backlog the manual advises pausing new cards. It supports the `practise` verdict.
- **Too easy at full marks.** Wilson et al. 2019 ([paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579/)): learning is fastest at about 15.87% errors, roughly 85% accuracy. It is the reasoning behind the `learn` verdict. Limit: derived for machine learners and not tested in humans, so it is used as a direction, not a law.
- **Interleaving does not help words.** Brunmair & Richter 2019 ([abstract](https://pubmed.ncbi.nlm.nih.gov/31556629/)): mixing categories helps overall (g = 0.42), but studies based on words favoured blocking (g = -0.39). So a session does not mix word types on purpose.

## Pitfalls

- **Spelling splits items.** An item's identity is its normalised text (`itemKey`), so two spellings of one word are two items with separate gaps.
- **Abandoned sessions count as practised.** A learner who quits after one answer still moves that item's gap.
- **The numbers are choices.** 1 day, the doubling, 10 and 5 have no learner data behind them; `SESSION_SIZE` and `MIN_POOL` are tied to the session constants rather than to research (`MIN_POOL` now only to the verdict).
- **Review by due date can still favour old material** when many old items fall due together. The growing gaps make that rarer than longest-ago first; this is not measured.
- **The verdict reads past sessions only.** `itemFacts` leaves out the session being finished, so the closing line's verdict does not include its answers.
- **Calendar days need a time zone.** Gaps are counted in elapsed time, so due times need none. Anything that later works in calendar days would need the learner's time zone, which is not stored.
- **The nudge and the closing line can differ.** The nudge reads at page load and the closing line at each practice message, so a count near a threshold can give a different verdict in each.

## How to extend it

**Replace the doubling gap with FSRS.** This is the most likely next change. Use default parameters, replay each item's answers through FSRS (wrong as Again, right as Good) and call the item due below 90% recall. The repository has no FSRS code or dependency (`package.json` has none), so add a library such as `ts-fsrs` or implement the retrievability formula. It reads the same stored results, so these places change, in one change:

1. `itemFacts` in `src/lang-app/practice/facts.ts`: the replay goes here. `answersByKey` (not exported) holds each item's answers in time order. An item with no answers stays `needsPractice` with nothing to replay. For the others, replace `gapDays`, `dueAt` and the `needsPractice` rule so that `needsPractice` is the recall at `now` below 0.9. `rightInARow` and `gapDays` have no readers outside `facts.ts` and `facts.test.ts`, so they go with the doubling gap. `lastPractisedAt` is read by `learnerSummary` (`facts.ts`) and `orderReview` (`select.ts`), so it stays set for practised items. Keep the other `ItemFacts` fields the readers use, or change every reader in the next steps. The behaviour of an FSRS library (interval fuzz, short-term learning steps, answers seconds apart) is not checked here and must be checked before relying on its due time; computing recall from the replayed stability and the elapsed time avoids depending on the library's due.
2. `orderReview` in `src/lang-app/practice/select.ts`: it sorts the past-due tier on `dueAt`. Either keep `dueAt` as the FSRS due time, or switch `orderReview` to lowest recall in the same change as `itemFacts`.
3. `learnerSummary` and `practiceVerdict` in `facts.ts`: they count `needsPractice` and `lastResult`; check they still mean the same.
4. `promptFactsFor` in `src/lang-app/practice/promptFacts.ts`: it reads `timesPractised`, `recentMisses` and `lastMissNote`.
5. Tests: the gap and due assertions in `src/lang-app/practice/facts.test.ts` need rewriting, including the never-practised case that asserts `gapDays` and `dueAt` are null; the ordering tests in `select.test.ts` (past due by 10 days against about a second, and a wrong answer seconds ago) should still pass and only need re-running; `promptFacts.test.ts`; `LearnNudge.test.tsx` only if the verdicts change.
6. This page: the first rule, the research bullet on half-life regression and the pitfall on the numbers.

**Change a threshold.** The constants are `SESSION_SIZE`, `NEW_PER_SESSION`, `REVIEW_PER_SESSION` and `MIN_POOL` in `src/lang-app/practice/pool.ts`. `selectPracticeItems` in `select.ts` uses `SESSION_SIZE`, `NEW_PER_SESSION` and `REVIEW_PER_SESSION` for the session length (`min(10, pool)`, at least 1) and the new and review split; it does not use `MIN_POOL`. `practiceVerdict` in `facts.ts` reuses `SESSION_SIZE` and `MIN_POOL` as its thresholds, so editing `SESSION_SIZE` changes the session as well as the verdict, while `MIN_POOL` moves only the verdict. To change the verdict alone, give it its own constant in `pool.ts` and point `practiceVerdict` at it. Both the Learn nudge (`verdictFor` in `nudge.ts`) and the closing-line verdict (`promptFactsFor` in `promptFacts.ts`) go through `practiceVerdict`, so both move with it. Update:

- The `practiceVerdict` block in `facts.test.ts`, the only test that hard-codes the verdict threshold. The counts of a session in `select.test.ts` change only if a session constant changes.
- `docs/practice-mode.md`, where "Change the split of new and review items" says `practiceVerdict` reads `SESSION_SIZE` and `MIN_POOL`.
- The rules above, and for a session constant the session-split rule in [practice-mode.md](practice-mode.md) and `docs/adr/0001-code-chooses-practice-items.md`.
