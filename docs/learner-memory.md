# Learner memory on the server

The tutor's "Returning Learner Context", the plan the tools act on and the practice preferences come from the learner's `language_memory` row, read on the server. Requests do not carry them.

## Where it is read

`loadLanguageMemory(supabase, userId, language)` in `src/lang-app/memory/server.ts` reads `language_memory.data` with the learner's own cookie client (RLS, no service-role key) and returns the blob or `null`. A query error also gives `null`, as the Learn and Practice pages always treated it.

| Caller | Uses |
|---|---|
| `/api/agent/message` (`loadHistory`) | `buildMemoryContext(data)` for the system prompt; `data.learningPlan` for the tools' `plan` |
| `/api/plan/roadmap` | `buildMemoryContext(data)` as the stored request's `learnerContext` |
| `/api/plan/unit` | `data.learningPlan` as the fallback roadmap when `plan_designs` has no row |
| `/api/practice/message` (`loadHistory`) | `data.userPreferences` for the prompt |
| Learn and Practice pages | the blob, for the client read model and the practice material |

`buildMemoryContext` (`src/lang-app/memory/context.ts`) is a pure function of the blob. `LanguageMemoryStore.getContext()` calls it, so the browser and the server format the context the same way. `context.test.ts` pins its output to strings produced by the old `getContext()` over the blobs in `contextFixtures.ts`.

## Rules

- A signed-in request never uses `memoryContext`, `plan`, `learnerContext` or `userPreferences` from its body. `/api/agent/message` deletes `memoryContext` and `plan` from the params first thing in `loadHistory`; the other routes overwrite or strip theirs. A client that still sends them is ignored.
- Signed out, `/api/agent/message`, `/api/agent/extract-taught` and `/api/agent/search` answer 401 `{ error: 'Not signed in' }`. `/api/practice/message` still requires a user.
- No row, or a learner with no sessions and no plan, gives a null context.

## Who writes it

The server is the only writer of the row. Every change goes through `updateLanguageMemory(supabase, userId, language, change)` in `src/lang-app/memory/server.ts`: it reads the row (a failed read throws, so it is never taken for a missing row; a missing row starts from `emptyMemoryData()`), applies a pure function from `src/lang-app/memory/progress.ts`, and upserts on `user_id,language` with the learner's own client. `change` returning null writes nothing. Writes of one request go through `serialMemoryWriter`, so tool calls of the same turn do not overwrite each other.

| Event | Where | Change |
|---|---|---|
| Turn starts | `/api/agent/message` `loadHistory` | `touchSession`: `lastSessionDate = now`, `sessionCount + 1` when the last turn is null or more than 30 minutes old. The context is built before this, so "Days since last session" is real. |
| Learner answers a self-graded card (flashcard, pronunciation drill) | `loadHistory`, from the submitted tool result and the tool call in the stored history | `recordExerciseResult`: totals and, for flashcards, the word. Skipped results, `ask_choice` and plan cards write nothing here. |
| Tutor grades a card (fill blank, translation, multiple choice, arrange) | `record_answer_result` tool | `recordExerciseResult` with `is_correct` from the verdict, once per card. |
| `show_vocabulary`, `show_lesson` | the two tools | `recordVocabulary` (lesson example words for lessons). |
| Learner accepts `update_learning_plan` | `loadHistory` | `completeUnit` or `completeMilestone`, then `setUnitDetail` when `plan_design_units` holds the next unit's detail. |
| Plan design lands | `GET /api/plan` | `applyDesign`, written only when it changed. |
| Word meanings looked up | `/api/agent/word-meanings` | `setWordMeanings`; a lookup never replaces an exercise meaning. |
| Preferences extracted | `/api/agent/extract-preferences` | `updatePreferences`; the existing preferences come from the row, never the body. |

Study time is not in the blob: it is read from `language_time` (`/api/agent/track-time`). `totalStudyTimeSeconds` stays in the type for old blobs and is never written. `inferredLevel` is recomputed by `inferLevel` on each exercise write and at read time in `buildMemoryContext`.

## What the browser does

`LanguageMemoryStore` (`src/lang-app/memory/store.ts`) is a read model: `replace(data)`, the getters and `getContext()`. `LearnClient` reads `GET /api/learn/memory?language=` on mount, after each completed turn, after the preference extraction, after each plan load (`usePlanDesign`) and after a word lookup, and replaces the store's data. It never writes `language_memory` and never writes `fluid_lang_<language>`.

### One-time upload

A browser copy from before the server wrote memory is uploaded once. On mount, if `fluid_lang_<language>` exists, the flag `fluid_lang_uploaded_<language>` is unset and the copy's `lastActivity` is greater than the server row's, `LearnClient` sends `PUT /api/learn/memory` with `{ language, data }` and sets the flag when the response is OK, accepted or not. The route validates the blob's top-level keys and writes it only when the row is missing or strictly older. Nothing else reads the local blob; the upload code is to be deleted later.

## Pitfalls

- Overlapping writers: the preference extraction after a turn, the next turn's `loadHistory`, the 5-second `GET /api/plan` poll and `PUT /api/learn/memory` (the one-time upload) each read and write the whole blob, so the later write can drop the earlier one's change. Writes within one request are serialised; across requests they are not.
- A failed memory write in a turn is logged and the turn goes on; the learner's progress for that event is lost.
- Changing the text `buildMemoryContext` produces changes the tutor prompt; update the fixtures in `context.test.ts` deliberately.
