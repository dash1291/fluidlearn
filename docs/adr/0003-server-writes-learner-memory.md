# 0003: The server writes learner memory

Date: 2026-12-26

## Status

Accepted. Reverses the rule in `docs/plan-design.md` that the browser is the only writer of `language_memory`.

## Context

The browser kept the learner's memory (word results, vocabulary, preferences, the plan and its progress) in `localStorage` and upserted the whole blob to `language_memory` at its own persist points. The server only read the row. `docs/plan-design.md` gave the reason for that rule: a server write would be overwritten by the browser's whole-blob upsert, or would overwrite progress the browser saved in between.

The cost was that the tutor's context could be one persist behind, that every client had to carry the recording logic, and that the app could not teach from memory without reimplementing it.

## Decision

The server owns everything that teaches, including learner memory and the learning plan (Ashish, 2026-12-24). Clients stop sending and writing it; the server loads and updates it. Every change goes through `updateLanguageMemory` in `src/lang-app/memory/server.ts`, which applies a pure function from `src/lang-app/memory/progress.ts` to the row under the learner's own client. Four further decisions of 2026-12-26 shape it:

- **One-time upload.** A browser copy newer than the server's is uploaded once when the server takes over (`PUT /api/learn/memory`, once-flag `fluid_lang_uploaded_<language>`), then ignored. The upload code is deleted later.
- **Sessions (D11).** A session starts when a turn begins more than 30 minutes after the last one, counted on the server (`touchSession`). The server cannot see a page close, and the browser's unmount hook was not reliable, so the gap is the only boundary every client can share.
- **Study time (D12).** Study time is read from `language_time`; `totalStudyTimeSeconds` is no longer written to the blob, because `language_time` already receives the beacon and a second copy in the blob could only disagree.
- **Per-answer writes (D13).** The server writes word results and exercise totals on every answer, at verdict time, not when the session ends, because there is no session end on the server and a closed tab would lose the answers.

There is no store interface: the memory module uses supabase-js directly like the rest of the server.

## Consequences

- The rule that the browser is the only writer is gone, and with it the reason for it: the browser no longer upserts, so nothing overwrites a server write. `docs/plan-design.md` and `docs/learner-memory.md` say so.
- The signed-out inline plan design path is removed; `/api/agent/message`, `/api/agent/extract-taught` and `/api/agent/search` answer 401 when signed out, because the app requires sign-in.
- The browser holds a read model (`LanguageMemoryStore.replace`) and reads `GET /api/learn/memory` after each turn, plan event and lookup. Other clients, such as the mobile app, can read the same route.
- Each write reads and rewrites the whole blob. Writes inside one request are serialised; two requests at the same moment can still lose one change.
- No extra model call is added, so ADR 0002 stands.
