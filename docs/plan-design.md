# Plan design: two requests, stored on the server

A learning plan takes minutes to design, longer than a learner keeps the app in the foreground. So the design runs in two server requests, each saved in the database when it finishes, and the browser loads the stored result whenever it is open. This page is how that works and the rules behind it.

## The flow

1. The tutor calls `set_learning_plan` inside the streaming request to `/api/agent/message`. The tool writes a `designing` row to `plan_designs`, runs `designRoadmap` (one model call, the roadmap only), saves it with status `roadmap` and sends it to the browser as the tool call's args. The args carry no first-unit detail.
2. When the tool call reaches the browser, `LearnClient.tsx` (`onToolCall`) applies the roadmap to the local memory store and posts `/api/plan/unit` for the first unit.
3. `POST /api/plan/unit` claims the unit, runs `expandUnit` against the stored roadmap, and saves `detail` with status `ready` (or `failed`). The browser merges the detail into its memory store.
4. `update_learning_plan` returns `nextUnitId` at once. The progress card posts `/api/plan/unit` for it and acknowledges the update only after the detail has been merged.

If the stream dies (the learner backgrounds the PWA), the server still finishes step 1 or 3. The browser loads the stored design on mount and when the page becomes visible.

Signed-out requests have no user, so `set_learning_plan` and `update_learning_plan` keep the inline behaviour: `designPlan` (roadmap, then first unit) inside the stream, and `expandUnit` inside `update_learning_plan`. `src/middleware.ts` sends signed-out visitors away from `/learn`, so this path is for direct API calls.

## Tables

Both are read and written with the user's own cookie-authenticated Supabase client (no service-role key), with RLS `auth.uid() = user_id`. SQL is in `README.md` under "Database Setup".

| Table | Key | Columns |
|---|---|---|
| `plan_designs` | `user_id`, `language` | `attempt_id`, `status` (`designing`, `roadmap`, `failed`), `request` (goal, isDefault, level, brief, learnerContext), `roadmap`, `error`, `started_at`, `updated_at` |
| `plan_design_units` | `user_id`, `language`, `unit_id` | `status` (`designing`, `ready`, `failed`), `detail`, `started_at` |

The server never writes `language_memory`. The browser stays its only writer (`persistMemory` in `LearnClient.tsx`); a server write would be overwritten by the browser's whole-blob upsert, or would overwrite progress saved in between. The tables are an additional record the browser copies from.

## Rules

- **Stale rule.** `effectiveStatus` (`src/lang-app/plan/designStore.ts`) reads a `designing` row older than 6 minutes as `failed`, so an invocation that was killed never leaves the learner stuck. `GET /api/plan` reports the effective status.
- **Unit claim.** `claimUnit` inserts the row with ignore-duplicates; a `failed` or stale `designing` row is re-claimed by a conditional update that checks the affected row count. Exactly one caller takes it; the others get `designing` back. A `ready` unit is returned without redesign.
- **Attempt id.** The roadmap's `saveRoadmap` and `failRoadmap` match on `attempt_id`, so an older invocation cannot overwrite a newer attempt. Starting a roadmap deletes the unit rows of the previous one, because unit ids repeat between roadmaps.
- **Fallback plan.** `/api/plan/unit` takes the roadmap from `plan_designs`, or from a `plan` the client sends, for plans stored before this change.
- **The tutor never gets a tool error.** If `designRoadmap` fails, the row is marked `failed` and the tool returns `{ goal, level, designFailed: true }`.
- **`applyDesign`** (`src/lang-app/plan/applyDesign.ts`) never overwrites progress: it sets the plan only when the store has none and sets `detail` only on units that lack it. It returns whether anything changed, and the caller persists only then.

## Routes

| Route | Does |
|---|---|
| `GET /api/plan?language=` | `{ status, roadmap, units }` with effective statuses; `status` is `none` when there is no row |
| `POST /api/plan/unit` | `{ language, unitId, plan? }`; `maxDuration = 300` |
| `POST /api/plan/roadmap` | Try again: reruns `designRoadmap` from the stored `request`; only when the design has failed (409 otherwise) |

All require a signed-in user.

## States in the browser

`usePlanDesign` (`src/app/learn/[language]/usePlanDesign.ts`) loads `GET /api/plan` on mount and when the page becomes visible, applies it with `applyDesign` and persists if anything changed. It polls every 5 seconds while the roadmap or any unit is designing, or a request of its own is in flight. When a stored roadmap's first unit has no detail locally and its row is missing or failed, it posts the unit once per page load; the same check runs after a successful roadmap Try again, so the first unit is requested without a reload. A unit request that rejects or returns a non-OK response marks that unit failed in the client, so its card offers Try again even when the server wrote no row.

- **Designing:** `PlanDesignBanner` above `AgentView` says the plan is being designed and the learner can leave.
- **Failed:** the banner says "Plan design did not finish" with Try again (`/api/plan/roadmap`).
- **Opened during a design:** the conversation history is saved only when the turn that ran `set_learning_plan` ends, so a learner who returns earlier has none, and `useAgent` would send the `__lesson_start__` trigger and start the tutor over. `LearnClient.tsx` therefore renders `AgentView` only when `usePlanDesign` reports `chatReady`: after the first `GET /api/plan` has resolved (a loading indicator shows until then; a failed first load counts as resolved), and not held. The chat is held when that first load reports `designing` or `failed` and the memory store has no plan; the banner shows the designing or failed state and no chat is mounted. A held learner who taps Try again stays held. When the held design reaches `roadmap`, the hook applies it to the store, awaits the `language_memory` save (`persist` returns a promise), then calls `reload` (`window.location.reload` by default) once. While held, the hook never offers the banner's recovered plan card, so the learner keeps seeing the designing banner until the reload. After the reload the status is `roadmap` and a local plan exists, so the chat mounts with the saved conversation and its plan card. If the invocation died after saving the roadmap and no conversation was saved, the stored roadmap is applied to the store before the chat mounts, so the start message carries the plan. Every other case (no design row, `roadmap`, a local plan, signed out) renders the chat at once.
- **Ready after a dead stream:** when the roadmap arrives and the browser had no plan and no plan card in this page, the banner shows `LearningPlanCard` fed from the stored roadmap. Its Start button sends a message through the chat input (`sendThroughChatInput`). The card sits in `.learn-nudge-plan` (`max-height: 50%`, `overflow-y: auto`), so a long roadmap scrolls inside it and the chat input stays visible; `.learn-client` is a flex column whose children cannot shrink below their content, so an unbounded card pushed the chat out of the clipped page. The banner shows the card only when `initialMessages` has no `set_learning_plan` call; otherwise the conversation shows the plan card.
- **Replayed plan card:** a `set_learning_plan` call replayed from the saved conversation carries only the tutor's request (goal, level), no milestones. `LearningPlanCard` then draws the roadmap from the plan in the memory store (`storedPlan` in `PlanDesignContext`, which the page has applied before the chat mounts) and renders it through the same markup as the live card: the plan's goal as heading, counts, starting level, every milestone with its units, and the Start button with the same preparing and failed states. A replayed card whose result is `{ accepted: true }` shows the roadmap with "Learning plan accepted" and no button; one with any other result (a skip, when the learner sent a message instead of answering) shows the roadmap with no button and no label. Only when the store has no plan (a legacy conversation) does the card show the request's goal and a Continue button.
- **`LearningPlanCard`:** Start is disabled with "Preparing your first unit" until the first unit's detail is in the memory store; a failed unit shows Try again. The progress form shows "Preparing your next unit" and submits `{ accepted: true }` only once the detail is merged. A card with `designFailed` shows the failed state.

`PlanDesignProvider` (`src/lang-app/tools/components/planDesign.tsx`) gives the cards `unitPrep`, `requestUnit` and `retryRoadmap`. Outside a provider every unit counts as ready.

## Pitfalls

- The "Something went wrong" bubble that `useAgent` adds after a dead stream remains; removing it needs a `@fluid/ui` change.
- The designer's effort, token limits and model are unchanged (`designer.ts`).

## Tests

`designStore.test.ts` (stale rule, claim), `designRun.test.ts` (unit and roadmap runs), `applyDesign.test.ts`, `piDefinitions.test.ts` (plan tools with a fake designer), `LearningPlanCard.test.tsx`, `PlanDesignBanner.test.tsx`, `usePlanDesign.test.tsx`, `LearnClient.test.tsx`. No test calls a model or a database.
