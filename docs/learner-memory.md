# Learner memory on the server

The tutor's "Returning Learner Context", the plan the tools act on and the practice preferences come from the learner's `language_memory` row, read on the server. Requests do not carry them.

## Where it is read

`loadLanguageMemory(supabase, userId, language)` in `src/lang-app/memory/server.ts` reads `language_memory.data` with the learner's own cookie client (RLS, no service-role key) and returns the blob or `null`. A query error also gives `null`, as the Learn and Practice pages always treated it.

| Caller | Uses |
|---|---|
| `/api/agent/message` (`loadHistory`) | `buildMemoryContext(data)` for the system prompt and the tools' `memoryContext`; `data.learningPlan` for the tools' `plan` |
| `/api/plan/roadmap` | `buildMemoryContext(data)` as the stored request's `learnerContext` |
| `/api/plan/unit` | `data.learningPlan` as the fallback roadmap when `plan_designs` has no row |
| `/api/practice/message` (`loadHistory`) | `data.userPreferences` for the prompt |
| Learn and Practice pages | the blob, for the client store and the practice material |

`buildMemoryContext` (`src/lang-app/memory/context.ts`) is a pure function of the blob. `LanguageMemoryStore.getContext()` calls it, so the browser and the server format the context the same way. `context.test.ts` pins its output to strings produced by the old `getContext()` over the blobs in `contextFixtures.ts`.

## Rules

- A signed-in request never uses `memoryContext`, `plan`, `learnerContext` or `userPreferences` from its body. `/api/agent/message` deletes `memoryContext` and `plan` from the params first thing in `loadHistory`; the other routes overwrite or strip theirs. A client that still sends them is ignored.
- Signed out, nothing is read: the context and plan are null and the inline design path applies. `/api/practice/message` still requires a user.
- No row, or a learner with no sessions and no plan, gives a null context.

## Who writes it

The browser is still the only writer (`persistMemory` in `LearnClient.tsx`; see `docs/plan-design.md`). The server only reads.

## Pitfalls

- **One-persist lag.** The browser records answers in local storage first and pushes the whole blob at its persist points. Words answered but not yet persisted are not in the next turn's context, and a plan change the browser has not persisted is not in the tools' `plan`. Until the server writes memory itself the context can be one persist behind.
- Changing the text `buildMemoryContext` produces changes the tutor prompt; update the fixtures in `context.test.ts` deliberately.
