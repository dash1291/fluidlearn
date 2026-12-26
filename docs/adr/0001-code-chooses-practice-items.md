# 0001: Code chooses the practice items

Date: 2026-12-19

## Status

Accepted; session size amended 2026-12-26. Replaces the tutor choosing the items of a session.

## Context

The tutor used to pick the items of a practice session from the material in its prompt. It never saw when each item was last practised, so sessions leaned on recently learned items and repeated the same words.

## Decision

Code chooses the items when a session row gets its items (`resolveSession` in `src/lang-app/practice/resolve.ts`, using `selectPracticeItems` in `src/lang-app/practice/select.ts`) and stores them on the row. The pool is the items in the Learn compaction extracts (`poolFrom`), and "practised" comes from the results of past sessions. The tutor only writes and grades questions for the listed items.

A session is 10 items: 6 never practised, oldest learned first, and 4 already practised, picked at random, leaving out the last session's items. Each group fills the other when short, then last-session items top up. A pool of fewer than 5 items gave no session (removed, see Amended 2026-12-26 below).

The practised items are picked at random, not longest-ago first: longest-ago first would mostly drill the oldest material, and practised items need repeating to stick.

### Amended 2026-12-26

The floor of 5 is removed, on Ashish's decision of 2026-12-26: a learner with a small pool should still practise it. A session holds `min(10, pool size)` items, never 0. With 10 or more pool items nothing changes. With fewer, new items are `ceil(size * 6 / 10)` and review items the rest (a pool of 5 gives 3 new and 2 review); a short group is filled by the other, then last-session items top up to the pool size. A pool of 0 gives no session: `resolveSession` returns `{ status: 'empty' }` and creates no row, and the practice page shows a message with a link back to Learn.

## Consequences

- Coverage is deterministic and testable (`select.test.ts`); the tutor cannot skip items or repeat them by habit.
- An item's identity is its normalised text (`itemKey`), so different spellings of one word are separate items.
- Learn compaction must run and its extract must succeed for an item to reach the pool; a stretch with a failed extract is invisible to practice until a retry succeeds.
- Selection runs once per session row; learning more later does not change an open session.
