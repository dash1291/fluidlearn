# Plan design: two requests, stored on the server

A learning plan takes minutes to design, longer than a learner keeps the app in the foreground. So the design runs in two server requests, each saved in the database when it finishes, and the browser loads the stored result whenever it is open. This page is how that works and the rules behind it.

## The flow

1. The tutor calls `set_learning_plan` inside the streaming request to `/api/agent/message`. The tool designs nothing and writes nothing: it returns at once and the card's args are the tutor's request (goal, isDefault, level and the optional brief fields). The turn ends in the time of the tutor's own reply, so the conversation, with the learner's last answer and the plan card, is saved by the usual save at the end of the request.
2. The browser starts the roadmap. The plan card (live, or replayed from the saved conversation) posts `POST /api/plan/roadmap` with the request only; the server sets `learnerContext` from the learner's `language_memory` row (`buildMemoryContext`, see `docs/learner-memory.md`) and ignores any the body carries. The route writes a `designing` row (which clears that learner's unit rows), runs `designRoadmap` (one model call, the roadmap only) and saves `roadmap` or `failed`. It does not start a second design while the row is `designing` and not stale; it returns the current state.
3. `usePlanDesign` polls `GET /api/plan` while a design runs, applies the roadmap to the local memory store with `applyDesign`, persists, and posts `/api/plan/unit` for the first unit.
4. `POST /api/plan/unit` claims the unit, runs `expandUnit` against the stored roadmap, and saves `detail` with status `ready` (or `failed`). The browser merges the detail into its memory store.
5. `update_learning_plan` returns `nextUnitId` at once. The progress card posts `/api/plan/unit` for it and acknowledges the update only after the detail has been merged.

If the learner leaves, the server still finishes step 2 or 4. The browser loads the stored design on mount and when the page becomes visible, and the saved conversation shows the plan card in whatever state the design has reached.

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
- **Fallback plan.** `/api/plan/unit` takes the roadmap from `plan_designs`, or from `learningPlan` in the learner's `language_memory` row, for plans stored before this change. A `plan` in the request body is ignored.
- **Request validation.** `POST /api/plan/roadmap` keeps only the fields the designer reads (`parseDesignRequest`, `src/lang-app/plan/designRequest.ts`) and answers 400 for any other shape. The design is stored only in that learner's own rows.
- **`applyDesign`** (`src/lang-app/plan/applyDesign.ts`) never overwrites progress: it sets the plan only when the store has none and sets `detail` only on units that lack it. It returns whether anything changed, and the caller persists only then.

## Routes

| Route | Does |
|---|---|
| `GET /api/plan?language=` | `{ status, roadmap, units }` with effective statuses; `status` is `none` when there is no row |
| `POST /api/plan/unit` | `{ language, unitId, plan? }`; `maxDuration = 300` |
| `POST /api/plan/roadmap` | `{ language, request }` starts a design (returns the current state when one is running); `{ language }` is Try again: reruns the stored `request`, only when the design has failed or is stale (409 otherwise); `maxDuration = 300` |

All require a signed-in user.

## States in the browser

`usePlanDesign` (`src/app/learn/[language]/usePlanDesign.ts`) loads `GET /api/plan` on mount and when the page becomes visible, applies it with `applyDesign` and persists if anything changed. It polls every 5 seconds while the roadmap or any unit is designing, or a request of its own is in flight. Each poll also requests the first unit once when a stored roadmap's first unit has no detail locally and its row is missing or failed (also after a successful Try again). A unit request that rejects or returns a non-OK response marks that unit failed in the client, so its card offers Try again even when the server wrote no row. The chat is always mounted; it never waits for the plan.

- **Plan card** (`LearningPlanCard`), live or replayed, in the conversation:
  - A plan is in the memory store: the roadmap (the plan's goal as heading, counts, starting level, every milestone with its units) and the Start button, disabled with "Preparing your first unit" until the first unit's detail is in the store; a failed unit shows Try again. A card whose result is `{ accepted: true }` shows "Learning plan accepted" and no button; a skipped card shows the roadmap with no button and no label.
  - No plan and a design running: the learner's goal and level from the card's own request, then "Your plan is being designed. This takes a few minutes. You can leave the app."
  - No plan and the design failed (including a `designing` row older than the stale limit): "Plan design did not finish" with Try again (`retryRoadmap`).
  - No plan, no design row, not submitted, and the latest `set_learning_plan` card (a card not in the saved conversation counts as latest): the card starts the design once through `startRoadmap`. This covers the live tool call and a learner who closed the tab before the start request left the browser. It waits for the first `GET /api/plan` to resolve (`roadmapState` is `unknown` until then). If that load fails (`roadmapState` `error`), the latest unsubmitted card says "Could not load your plan" with Try again, which loads the state again (`reloadPlan`) and then follows the loaded state, so it never starts a design that is running or done. `startRoadmap` posts at most once per page load, so two cards or a remount cannot post twice. A start that rejects or returns a non-OK response puts the card in the failed form (no design row may exist); its Try again posts the card's own request again, while a failed stored design still retries from the stored request. A skipped or accepted card never starts a design.
  - Cards saved by earlier versions can carry the full roadmap in their args, or `designFailed`; both still render.
- **Progress card:** the progress form shows "Preparing your next unit" and submits `{ accepted: true }` only once the detail is merged.
- **`PlanDesignBanner`** shows nothing when the conversation holds a `set_learning_plan` card (saved, or called in this page: `noteCard`). It remains only for a design row with no card in the conversation: designing, failed with Try again (`/api/plan/roadmap`), or, when the roadmap arrives and the browser had no plan, `LearningPlanCard` fed from the stored roadmap. Its Start button sends a message through the chat input (`sendThroughChatInput`). That card sits in `.learn-nudge-plan` (`max-height: 50%`, `overflow-y: auto`), so a long roadmap scrolls inside it and the chat input stays visible; `.learn-client` is a flex column whose children cannot shrink below their content.

`PlanDesignProvider` (`src/lang-app/tools/components/planDesign.tsx`) gives the cards `roadmapState`, `isLatestPlanCard`, `startRoadmap`, `storedPlan`, `unitPrep`, `requestUnit` and `retryRoadmap`. Outside a provider every unit counts as ready.

## Goal and level options, shared plans

The tutor offers the goals and levels in `src/lang-app/plan/options.ts` as `ask_choice` buttons (the system prompt is built from that file). The learner may type their own goal or level instead.

For a (language, goal option, level option) combination the roadmap and each unit's detail are designed once, by the first learner who needs them or ahead of time (see Loading ahead of time), and stored in `shared_plans` and `shared_plan_units`. Later learners reuse them. Progress stays per learner in `language_memory`; nothing a learner does writes to the shared rows.

- **Path decision.** `set_learning_plan` only passes `goalOptionId` and `levelOptionId` through in the card's args and designs nothing. The decision is made in `POST /api/plan/roadmap` (`designRoadmapRequest` in `sharedPlans.ts`), for a start and for Try again alike: shared only when both ids are valid options, the request has none of `timeAvailable`, `register`, `prioritySituations`, `exclusions`, `notes`, and a shared store exists. Anything else takes the per-learner path. When both ids are valid but the shared path is not taken, the per-learner design receives the option's `goalText`, `levelText` and `isDefault` rather than the tapped labels; the brief and memory context are the learner's as usual. With an unknown id the learner's own text is used. The stored request records the option ids (`origin`) when they are valid, so Try again repeats the same decision.
- **No learner data in a shared plan.** The shared design profile comes only from the options file: `goal = goalText`, `level = levelText`, `isDefault` from the option, `brief = {}`, `learnerContext = null`. The memory context is never passed, and neither is anything else in the request body: a shared start reads only the two option ids from it, so a request body cannot put content into the shared tables.
- **Copy by value.** `ensureRoadmap` returns the shared roadmap; the route saves a copy, with `origin: { goalId, levelId }`, in the learner's `plan_designs` row, so the browser path is unchanged. `origin` travels in the plan (`DesignedPlan`, `LearningPlan`) and `setPlan` keeps it. `/api/plan/unit` uses `ensureUnit` when the learner's roadmap (stored, or the `language_memory` fallback) has an `origin` and a shared store exists, and copies the detail into the learner's `plan_design_units` row.
- **Claim and wait.** The first caller claims the row by insert with ignore-duplicates and designs. Other callers poll every 3 seconds, up to 270 seconds. A `failed` row, or a `designing` row whose `claimed_at` is older than 6 minutes (the same `STALE_AFTER_MS` as the per-learner rows), is re-claimed by a conditional update that checks the affected row count, so exactly one caller takes it over. A `ready` row is never changed. A design that fails `validateRoadmap` or `validateUnit` (the checks of step 3 under "Writing shared plans offline") is not saved: the shared row is marked `failed`, so it can be re-claimed, and the error carries the validation errors. If the wait times out or the design fails, the learner's row is marked `failed` and the plan card shows Try again.
- **Loading ahead of time.** A shared plan can also be written before any learner asks for it and loaded from `data/shared-plans/<language>/<goalId>__<levelId>/`. The loader goes through `ensureRoadmap` and `ensureUnit`, so the claim, save and ready-row rules above apply and a ready row is never overwritten. `designed_by` records what wrote the plan: the model id for a plan the app designed, the `--designed-by` text for a loaded one. The app's own designer (model, effort, token limits) is unchanged; the prompts and normalisers it uses live in `src/lang-app/plan/designerSpec.ts`, which the scripts share.
- **Editing an option.** Stored plans are keyed by option id. Changing an option's `goalText` or `levelText` needs a new id; otherwise learners get plans designed for the old wording.
- **Secret key.** The shared tables have RLS enabled and no policies, so only `SUPABASE_SECRET_KEY` (the Supabase secret key, `sb_secret_...`; a legacy `service_role` key also works as its value) can read or write them (`src/lib/supabase/admin.ts`, server only, no `NEXT_PUBLIC_` prefix). Without it the shared store is unavailable and every request takes the per-learner path.
- **Roadmap Try again.** `POST /api/plan/roadmap` without a `request` runs the stored request through the same decision, so a shared request goes through `ensureRoadmap` again and keeps `origin`, and a request with a brief or without a shared store is designed for that learner alone.
- **The card.** While a design runs, the plan card shows the labels of the picked options (from `options.ts`) in place of the tapped text when both ids are valid.

## Writing shared plans offline

A language has one plan per goal and level option in `options.ts`: 4 goals by 4 levels, so 16 directories. `--language` takes the language's `code` in `src/lang-app/config.ts` (`hindi`, not `hi`); a language missing from `SUPPORTED_LANGUAGES` there is refused by the scripts. Only the first unit's detail is written and loaded; later units are designed by the app when the first learner reaches them. The `shared_plans` and `shared_plan_units` tables come from the SQL under "Database Setup" in `README.md`.

Scripts in `scripts/shared-plans/`, run with `npx tsx`, in this order (the first unit's detail is written after the roadmap is accepted):

1. `prompts.ts --language <code> [--goal <id> --level <id>]` writes `roadmap.prompt.md` into each combination's directory: the designer's system and user text for the shared profile, then the schema and the file to write. With `--unit` it writes `unit.prompt.md` for the first unit of each combination that has an accepted `roadmap.json`.
2. An agent writes the `submit_plan` (or `submit_unit`) arguments as one JSON object to `roadmap.raw.json` (or `unit.raw.json`) in the same directory.
3. `accept.ts <dir> --designed-by <text>` validates the raw files (`validateRoadmap`, `validateUnit` in `src/lang-app/plan/validatePlan.ts`) and writes `roadmap.json` and `unit.json`; on any error it prints them and exits 1 without writing. A unit file is only valid for the roadmap it was written against: accepting a roadmap that differs from the existing `roadmap.json` is refused while `unit.raw.json` exists, and otherwise deletes `unit.json` and `unit.prompt.md`. `ensureRoadmap` and `ensureUnit` run the same checks before they store a shared plan, whether it was designed by the app or loaded from a file; the per-learner path (`plan_designs`) still only normalises. The checks enforce, unlike the app's normalisers, every `minItems`/`maxItems`, unique milestone and unit ids, `buildsOn` ids that exist, no `detail` on roadmap units, and non-empty `native`, `romanized` and `english` on every phrase. `goal`, `isDefault`, `level` and `brief` come from the options file, never from the raw file.
4. `load.ts [--language <code>] [--write]` lists the directories with accepted files. Without `--write` it is a dry run that needs no key and opens no connection. With `--write` it needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the environment, re-validates each file, and prints one line per combination: loaded, already ready, or failed with the reason. A roadmap whose goal or level text no longer equals the option's is refused. A unit is loaded only when the ready roadmap in the store equals the file's `roadmap.json`; otherwise the unit is reported as failed, nothing is claimed for it, and the exit code is 1.

`data/shared-plans/` is generated and is not committed with the scripts (`.gitignore`).

In practice one agent per combination does steps 1 to 3 itself, roadmap first and then the unit: it is given `scripts/shared-plans/writer-brief.md` and a message naming its language code, goal id, level id and the `--designed-by` text. The brief holds the rules the prompt files do not: touch one directory only, review the roadmap and the unit as a critic and re-accept, record doubts in the unit's `uncertainties`, and define the romanisation inside the pronunciation rules. For Kannada and Tamil it overrides the prompt's "as it is actually spoken": the standard written forms are the main forms and spoken forms appear only in notes, the same register as the verb reference in `docs/verb-form-accuracy.md`.

Each plan defines its own romanisation, so plans of one language differ in it (macrons in one, doubled vowels in another).

## Pitfalls

- The "Something went wrong" bubble that `useAgent` adds after a dead stream remains; removing it needs a `@fluid/ui` change.
- The designer's effort, token limits and model are unchanged (`designer.ts`).
- The scripts do not read `.env.local`. For `load.ts --write`, pass the file to node: `node --env-file=<path to .env.local> --import tsx scripts/shared-plans/load.ts --write`. A git worktree has no `.env.local` of its own.
- A combination the app has already designed keeps its row: `load.ts --write` prints "already ready" for it and the file is not used. `designed_by` in `shared_plans` shows which roadmaps came from a file; a learner's copy points at its shared row through `origin` in `plan_designs.roadmap`. `shared_plan_units` has no such column, and the loader decides the roadmap and the unit separately, so `designed_by` says nothing about where a unit's detail came from.
- The designer prompts (`designerSpec.ts`) do not include the verb reference (`verbReferenceFor`) that the tutor and practice prompts get, so plans for Kannada and Tamil are written without it.
- To try the start flow again as a new learner, delete the learner's rows for that language in `conversation_history`, `language_memory`, `language_time`, `learn_compactions`, `practice_sessions`, `plan_designs` and `plan_design_units`. That is not enough on its own: the browser keeps the language memory, plan included, in local storage under `fluid_lang_<language>` (`src/lang-app/memory/store.ts`). A missing server row does not clear it, the browser's copy is written to the server at the next persist, and the tutor reads the plan from the server row, not from the browser. Remove that key, or use a private window, as well.

## Tests

`designStore.test.ts` (stale rule, claim), `sharedPlans.test.ts` (shared claim, wait, copies), `options.test.ts`, `designRun.test.ts` (unit and roadmap runs, starting a roadmap), `designRequest.test.ts`, `designer.test.ts` (designer sends the prompts `designerSpec.ts` builds), `validatePlan.test.ts`, `scripts/shared-plans/loadPlans.test.ts` (loader against the memory store), `scripts/shared-plans/common.test.ts` (accepting a changed roadmap), `applyDesign.test.ts`, `piDefinitions.test.ts` (plan tools with a fake designer), `LearningPlanCard.test.tsx`, `planCardStart.test.tsx` (card, hook and a fake server), `PlanDesignBanner.test.tsx`, `usePlanDesign.test.tsx`, `LearnClient.test.tsx`. No test calls a model or a database.
