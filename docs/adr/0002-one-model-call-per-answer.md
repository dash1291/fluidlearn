# 0002: One model call per answer

Date: 2026-12-19

## Status

Accepted. Replaces two model calls per answer.

## Context

Each answer used to take two model calls: the first graded it and called `record_practice_result`, and the second, after the tool replied, wrote the next card. Timing logs of a session showed the verdict at 3.5 to 4.9 s, and the next card about 3 s later for each answer. The second call is the cost.

Grading could not move out of the tutor's response. Matching answers in code is too rigid, and a separate small grading call was measured and judged translation answers more strictly than the tutor.

## Decision

The tutor's single response to an answer holds optional text, `record_practice_result` for the answered item, then the exercise card for the next item. On the last item it holds the closing text, then `record_practice_result` only.

- `record_practice_result` returns `terminate: true` only when the session finishes (`createPracticeTools` in `src/lang-app/practice/tools.ts`). Mid-session it must not terminate, or the session stalls with no next card.
- The exercise card's result carries `details.__awaiting`. fluid-ui's `createAgent` ends the loop after a batch that holds such a result, so the non-terminating record call does not cause a second model call.
- `prompt.ts` tells the tutor to track from the item list and history which items still lack a result, because the record reply arrives after the next card is chosen.

## Consequences

- The verdict arrives together with the next card, not before it.
- The app depends on fluid-ui's stop on an awaiting card (`@fluid/ui` at `feat/stop-on-awaiting-card` or later) and on one `@earendil-works/pi-agent-core` version shared with fluid-ui.
- The tutor, not the tool reply, decides the next item, so a wrong "still without a result" list in its head is possible; `recordResult` refuses an unknown item and the reply lists what is left.
