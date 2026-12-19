# Practice mode: the code chooses the items, the tutor asks and grades

Practice is a second tutor session beside Learn. When a session opens, code chooses its items from what Learn taught and what past sessions practised, and stores them on the session row. The tutor asks about exactly those items with the exercise cards and grades each answer through a tool. The code stores the session, the results and the score. This page is the rules behind that and the traps in it.

## Where it is defined

| Concept | File and name |
|---|---|
| Practice page (loads the session, memory, Learn summary and compactions; builds the material) | `src/app/learn/[language]/practice/page.tsx` |
| Practice client (chat, progress, Start over) | `src/app/learn/[language]/practice/PracticeClient.tsx` |
| Practice message route (agent route; `loadHistory` sets `params.declaredItems`) | `src/app/api/practice/message/route.ts` |
| Progress and abandon routes | `src/app/api/practice/progress/route.ts` (`readProgress` in `src/lang-app/practice/progress.ts`), `src/app/api/practice/abandon/route.ts` (`abandonSession` in `src/lang-app/practice/abandon.ts`) |
| Session store and the `practice_sessions` row | `PracticeStore`, `createSupabasePracticeStore`, `fromRow` in `src/lang-app/practice/store.ts`; row and session shapes in `src/lang-app/practice/types.ts` (`PracticeSessionRow`, `PracticeSession`); SQL in `README.md` |
| Session resolution (which session opens, and choosing its items) | `resolveSession`, `resolvePracticeSession` in `src/lang-app/practice/resolve.ts` |
| Feedback while switching Learn and Practice | `src/app/learn/[language]/loading.tsx`, `src/app/learn/[language]/ModeSwitch.tsx`, `src/app/learn/[language]/LearnHeader.tsx`, `src/app/learn/[language]/StudyTimer.tsx` |
| Item selection (pure) | `selectPracticeItems`, `itemKey`, `poolFrom` in `src/lang-app/practice/select.ts` |
| The practice tool and its refusals | `createPracticeTools` in `src/lang-app/practice/tools.ts`: `record_practice_result` (`PRACTICE_RECORD_TOOL`, in `src/lang-app/practice/verdict.ts`) beside the exercise card tools |
| Result rules, score, areas to work on | `recordResult`, `areasToWorkOn` in `src/lang-app/practice/session.ts` |
| Practice prompt | `getPracticePrompt`, `practicePromptFromParams` in `src/lang-app/practice/prompt.ts` |
| Practice material (what the tutor gets, built from `poolFrom`) | `practiceMaterial` in `src/lang-app/practice/material.ts` |
| Pause after a card, and stop after a batch that holds one | fluid-ui: `createAgent` (`@fluid/ui` `src/server/createAgentRoute.ts`) and the `details.__awaiting` result; `createPracticeTools` returns the exercise card tools from `createLanguageTools` (`src/lang-app/tools/piDefinitions.ts`), whose results carry `details.__awaiting` |
| Why these rules | `docs/adr/0001-code-chooses-practice-items.md`, `docs/adr/0002-one-model-call-per-answer.md` |
| Score card | `buildPracticeSummary` (`PRACTICE_SUMMARY_TOOL`) in `src/lang-app/practice/summary.ts`; `src/app/learn/[language]/practice/PracticeScoreCard.tsx`; per-answer card `src/app/learn/[language]/practice/PracticeVerdict.tsx` |
| Learn handoff | `loadPracticeAreasBlock` in `src/lang-app/practice/areas.ts` (`PRACTICE_AREAS_TRIGGER`, `PRACTICE_AREAS_MESSAGE`); the score card links to `?practiceSession=<id>`, `src/app/learn/[language]/page.tsx` reads it, `src/app/learn/[language]/LearnClient.tsx` sends it as `practiceSessionId`, the `loadHistory` in `src/app/api/agent/message/route.ts` calls `loadPracticeAreasBlock` |
| Learn grading through the tutor's verdict | `createLearnVerdictTool` (`record_answer_result`) in `src/lang-app/tools/learnVerdict.ts`; `createVerdictRecorder` in `src/lang-app/memory/verdictRecorder.ts`; card components `src/lang-app/tools/components/practiceVerdicts.tsx` |
| Compaction archive | `src/lang-app/practice/compactions.ts` (`recordCompaction`, `retryExtracts`, `parseExtract`, `CompactionStore`); table `learn_compactions`; the `compaction` function with `onCompact` in `src/app/api/agent/message/route.ts` |
| The SQL | `README.md`: `practice_sessions`, `learn_compactions`, their policies and the `alter table` lines for existing databases |

## The rules

- **Code chooses the items; the tutor never does.** The tutor only writes and grades questions for them. When the tutor chose, it never saw when each item was last practised, so sessions leaned on recent items and repeated words ([ADR 0001](adr/0001-code-chooses-practice-items.md)). `resolveSession` calls `selectPracticeItems` when it creates a session row, or reuses an open session that has no items, and stores the result with `store.setItems` before the tutor's first turn. There is no tool for the tutor to declare items.
- **The pool is the items in `learn_compactions.extract.items` for the user and language.** `language_memory` is not a source.
- **An item's key is its `text` normalised** by `itemKey`: trimmed, lowercased, NFD with combining marks removed, inner whitespace collapsed, trailing `.?!` removed. Entries with the same key are one item. Its learned time is the earliest compaction `created_at` containing it, and its fields (kind, text, meaning, romanized) come from that earliest entry; ties keep extract order.
- **An item is practised if a past session (finished or abandoned, not the current one) has a result for a session item with that key.** New session items carry `sourceKey`. Items stored before that field existed are matched by `itemKey` of their `word` or `pattern`. Items declared without a result do not count.
- **A session is 10 items: 6 never practised, oldest learned first, and 4 already practised, picked at random.** Random, not longest-ago first, because longest-ago first would mostly drill the oldest material; practised items need repeating to stick. The already-practised pool leaves out items with a result in the most recent past session that has any result. If one pool is short, the other fills the gap, up to 10. If the two pools give fewer than 10, items from the last session (at random) top it up until 10 or until the whole pool is used. The random source is injected (`random` in `resolveSession`, `Math.random` in production).
- **With fewer than 5 items in the pool, no items are set.** The prompt then tells the tutor to say the learner needs to learn more first and to point to Learn.
- **Pattern items become `PatternItem`, everything else a `WordItem`.** `pattern` kind: `pattern` = text, `meaning`, no examples. `word`, `verb_form` and `phrase`: `word` = text, `translation` = meaning, `pronunciation` = romanized. Ids are `item-1` to `item-N`.
- **The material is built when the practice page loads (`page.tsx`); session items are read from the row on every request.** `loadHistory` sets `params.declaredItems` and `getPracticePrompt` lists them, so the tutor never guesses ids.
- **The loop stops after a card through fluid-ui's `createAgent` (`@fluid/ui` `src/server/createAgentRoute.ts`).** `waitForUser` in `src/lang-app/tools/piDefinitions.ts` returns `terminate: true` and `details.__awaiting` for a card. pi-agent-core stops a tool batch on its own only when every result in it terminates, and `record_practice_result` does not mid-session, so a `[record, card]` batch would not stop there. `createAgent` adds `shouldStopAfterTurn`, which stops a turn whose results include an `__awaiting` one; that is what stops the batch. A mid-session batch with no card and no terminating result makes the loop call the model again only when the response has at least one tool call. A text-only response ends the loop (the no-tool-calls branch of `node_modules/@earendil-works/pi-agent-core/dist/agent-loop.js`), which shows as no next card.
- **The submit path:** the client sends the answered card's tool result; `createAgentRoute` loads history, appends it, builds the tools with `answeredToolCallId` and calls `agent.continue()`. The server ends the stream with `paused` after a card and `done` otherwise (`src/server/createAgentRoute.ts` in `@fluid/ui`).
- **Tool calls of one response run in parallel.** `record_practice_result` is serialized only against other `record_practice_result` calls (`serialized` in `createPracticeTools`), not against the card. The order of the verdict's and the next card's events is therefore not guaranteed; the verdict attaches to its card by `cardToolCallId`.
- **The tutor has these card tools:** `createPracticeTools` returns every tool of `createLanguageTools` except `set_learning_plan` and `update_learning_plan` (`PLAN_TOOLS`), plus `record_practice_result`. Awaiting cards (`waitForUser`): `show_flashcard`, `show_pronunciation_drill`, `show_multiple_choice`, `show_fill_blank`, `show_translation`, `show_arrange`, `ask_choice`. Display-only (`displayed`, no wait): `show_lesson`, `show_vocabulary`. The prompt names only `show_fill_blank`, `show_translation`, `show_arrange` and `show_multiple_choice`; the others are available but not asked for.
- **The verdict and score card reach the client as `tool_call` events during the request** (`send` in `tools.ts`, ids `<toolCallId>-verdict` and `<toolCallId>-summary`); they are not tool results in the saved history. Checked by reading `PracticeClient.tsx`, `page.tsx`, `verdict.ts` and fluid-ui's `buildDisplayItems`, not run: on reload the page passes the saved messages (`initialMessages`) and the display is rebuilt from them. The verdict card is rebuilt from the saved `record_practice_result` call args and its saved result `details` (`verdictData`), so it shows after a reload, in a finished or an in-progress session. The score card (`show_practice_summary`) is in no saved message, so a reloaded finished session shows no score card; the Learn handoff link reads the results from the session row instead.
- **The tutor grades every answer, in its response, through `record_practice_result`.** Code never grades, because code matching is too rigid. A separate small grading call was measured and judged translation answers more strictly than the tutor, so grading stays in the tutor's response. It never says a session is finished unless the item being recorded is the last without a result (`finishedAt` is set only by `recordResult` when no item is left).
- **A card's sentence and options never contain a word or form the session still has to test, and no two cards share a sentence.** The prompt tells the tutor that a card's sentence and its options must not contain a word or form from any listed item that still has no result, other than the item the card asks about; items that already have a result may appear. Distractors come from the learner's other items that already have a result, or from items not in the session's list, never from a listed item still to be asked. It also tells the tutor to use a different sentence on every card, even when the card tests a different item. Without the first rule a card shows a later item's form as part of its sentence, and without the second two cards can carry the same sentence. Both are prompt rules only: `select.ts` and `itemKey` are unchanged, and no code checks the sentences.
- **One model call per answer.** The tutor's single response holds optional text, `record_practice_result` for the answered item, then the exercise card for the next item. On the last item it holds the closing text, then `record_practice_result` only. `record_practice_result` returns `terminate: true` only when the session finishes (`createPracticeTools` in `tools.ts`). How the loop stops after a mid-session batch is in the next rule. The second call per answer cost about 3 s, so it is gone. The consequence is that the verdict arrives together with the next card ([ADR 0002](adr/0002-one-model-call-per-answer.md)).
- **No "due" count in the UI**.
- **Start over abandons, never deletes**. It sets `abandoned_at`. Results of abandoned sessions still count as practised in item selection; an abandoned session with no results is skipped.
- **Opening practice resumes the latest open session that has items**. An open session with no items is reused with its messages reset, not replaced by a new row, and gets its items chosen then.
- **Practice material has two sections** (`practiceMaterial`), so the tutor can build sentences from words the learner knows. It does not choose from them.
  - "Words and patterns stored for this learner": `language_memory` (vocabulary, words, and the detail of every started plan unit).
  - "Everything taught in Learn": one line per item key, `text (romanized) = meaning`, oldest compaction first, from `poolFrom`.
  The Learn summary is shown separately in the prompt. The raw Learn conversation and past practice results are not given to the tutor.
- **Learn compaction stays at 30k estimated tokens, keeping about 10k**. It is `contextWindow: 30_000`, `reserveTokens: 0`, `keepRecentTokens: 10_000` in `src/app/api/agent/message/route.ts`. With the archive the limit no longer decides what practice can reach, and raising it multiplies the tokens of every Learn turn.
- **The Learn summary is for lesson continuity only and leaves out vocabulary.** Practice must not depend on it for what was taught; `SUMMARY_SYSTEM_PROMPT` in `src/app/api/agent/message/route.ts` says so.
- **Every compaction is saved before anything is dropped**. `learn_compactions` is append-only: no delete policy, and only the extract fields (`extract`, `extract_error`, `extract_attempts`) are ever updated. If the insert fails, `onCompact` throws, nothing is compacted for that request and the full history is sent.
- **The extract is the model's list of what was taught**, kinds `word`, `verb_form`, `phrase`, `pattern` (`EXTRACT_KINDS`). `parseExtract` checks the JSON shape and the code stores it as given.
- **A stretch of Learn is invisible to practice from its first failed extract until a retry succeeds** (a row with a null extract adds nothing to the pool). The first failure leaves `extract_attempts` at 0 (the insert does not write it); each failed retry adds 1, so a stuck row keeps being retried and its count keeps rising. Its raw messages are still in the row's `messages` column. `retryExtracts` runs from `onCompact` in `src/app/api/agent/message/route.ts` and from `src/app/api/agent/extract-taught/route.ts` each time Learn opens.
- **A failed extract is retried on every load, with no cap on attempts**: each run of `retryExtracts` takes at most 3 rows, the fewest `extract_attempts` first and then the oldest, so a row that keeps failing drops behind newer rows and cannot take every slot. `onCompact` and the extract-taught route schedule `retryExtracts` after the response through `after()`. A retry error is logged and never blocks compaction. A compaction whose first extract fails is still saved, with `extract` null and `extract_error` set.
- **History compacted before the archive existed is not recovered**.

## The Learn vocabulary panel and the extraction marker

The panel's "Introduced in lessons" list is built from what the tutor taught, including items only talked about. The stored extracts feed it, so no per-turn extraction runs.

| Concept | File and name |
|---|---|
| Extract route, called by `LearnClient` once per language when an authenticated learner opens Learn | `src/app/api/agent/extract-taught/route.ts` |
| The extraction model call and prompt | `extractTaught` in `src/lang-app/practice/extractTaught.ts` |
| Message selection and the row-then-marker order | `messagesAfterMarker`, `latestTimestamp`, `extractUnextracted`, `recordCompaction` in `src/lang-app/practice/compactions.ts` |
| Reading and moving the marker | `readMarker`, `markerAdvancer` in `src/lang-app/practice/marker.ts`; column `conversation_history.extracted_through_ts` (`bigint`), `alter table` line in `README.md` |
| Stored extracts reaching the panel | `src/app/learn/[language]/page.tsx` reads them with `listForLanguage` and flattens the items of every row (`flatMap`), passes them to `LearnClient` as `initialExtractItems`, which hands them to `VocabularyPanel`; items the extract route returns are appended on the client |
| Panel merge | `buildVocabulary` in `src/lang-app/memory/store.ts`, `normaliseKey` in `src/lang-app/memory/normaliseKey.ts`, `VocabularyPanel` in `src/app/learn/[language]/VocabularyPanel.tsx` |
| Lesson examples recorded as cards | `lessonExampleWords` in `src/lang-app/memory/lessonExamples.ts`, called from `onToolCall` in `src/app/learn/[language]/LearnClient.tsx` |

Rules:

- The marker is the `timestamp` of the last message extracted for that user and language. `messagesAfterMarker` keeps messages newer than it and never the compaction summary message.
- The extract route writes the `learn_compactions` row first and moves the marker last. With no new messages it makes no model call and writes nothing. A failed extract still writes a row with `extract` null, which `retryExtracts` picks up, and the marker moves.
- Compaction extracts only the dropped messages after the marker, stores all dropped messages in the row, and moves the marker. When none are after it, the row gets an empty items extract so it is not retried.
- The panel adds an extract item only when its text or `romanized` (through `normaliseKey`) matches no plan, card or practised entry or earlier item; existing entries are kept. Labels are unchanged: "From your units", "Introduced in lessons", "Practised in exercises".
- A signed-out request to the extract route gets 200 with no items. If the column is missing, `readMarker` reports it unavailable: the route does nothing and compaction extracts every dropped message without moving a marker.

## Pitfalls

- **A missing column reads as `undefined`.** `Date.parse(undefined)` gave `NaN`, which made every session look abandoned. Map nullable timestamp columns with `== null` checks, as `fromRow` does for `abandoned_at`, and ship the SQL with the code.
- **Until `learn_compactions` exists, Learn never compacts once its history passes the threshold.** The insert fails, so every turn re-runs the summary and extract calls and sends the full history. Run the SQL from `README.md` first.
- **The tutor's own history can say a session is complete when the row disagrees.** The row is the truth. Start over is the way out.
- **Haiku may wrap the extract JSON in a code fence, and a long list can hit the output limit.** `parseExtract` strips a fence; `extractTaught` in `src/lang-app/practice/extractTaught.ts` treats `stopReason` `'length'` as a failure, so a cut-off list is retried, not stored.
- **`recordResult` in `session.ts` decides when a session finishes: when every item has a result.** `store.save` writes only `results`, `finished_at` and `score`; `setItems` writes only `items`. A different way to end a session (for example skipping an item) needs its own function in `session.ts`, and must account for everything that assumes a finished session has a result per item: `buildPracticeSummary` size and score (`summary.ts`), progress (`progress.ts` and the page), the practised rule in `select.ts` (it keys on results), and the lines in `prompt.ts` saying a session is finished only when `record_practice_result` reports it. If it needs a new column, it goes through both `PracticeStore` implementations (Supabase and memory) and `fromRow`.
- **A retried failed compaction row extracts all of its messages**, including ones an earlier extract already covered, so items can repeat.
- **A failed marker write after the row write repeats the extraction on the next visit.** The row's dropped key makes the second insert a no-op, but the model call is paid again.
- **Messages without a `timestamp` are skipped once a marker exists** and never move it.
- **The Learn page hides a failed extract read.** `page.tsx` wraps `listForLanguage` in `.catch(() => [])`, so a failed read shows a panel without extract items and no error. A row with a null extract adds nothing.
- **A successful retry reaches the panel only on the next page load.** The extract route runs `retryExtracts` in `after()` and does not return its items to the client.
- **The session in progress reaches the panel only through lesson cards and `show_vocabulary`** until the next visit to Learn runs the extraction.
- **The practice page hides a missing compactions table in its own render only.** It starts one compactions read (`compactionsPending`) and passes the promise to `resolvePracticeSession`; the page's material uses a copy caught with `.catch(() => [])`, so a missing `learn_compactions` shows an empty section with no error. `resolveSession` does not hide it: it awaits `listCompactions` only where it selects new items (`withItems`), so a failed read rejects before any `setItems` and the page errors. The session row is still created before the read (and on reuse its messages are reset before it), so a failed read leaves an itemless row that is reused on the next open. Resuming a session that already has items never reads compactions; that is about the compactions read only, because `store.listForLanguage` (the sessions read at the top of `resolveSession`) runs on every open, resume included, so its failure breaks resume too. `resolve.test.ts` holds both: 'writes nothing when the compactions read rejects' checks only that the call rejects and no items are set (the row and its reset messages are not checked), and 'resumes a session with items without reading compactions'. Run the `README.md` SQL before deploying.
- **`resolvePracticeSession` takes `userId` and `supabase` from the page and does not call `auth.getUser()`.** The page already has the user, so a second call repeated a Supabase request. `src/middleware.ts` keeps its `getUser()` because it refreshes the session cookie.
- **`loading.tsx` must not read `params`.** `src/app/learn/[language]/loading.tsx` is the feedback while switching between `/learn/[language]` and `/learn/[language]/practice` (the two `next/link`s in `ModeSwitch.tsx`; both pages are `force-dynamic` and render their own `LearnHeader` and `Footer`, there is no layout under `src/app/learn`; only the root `src/app/layout.tsx`). Next.js passes no props to `loading.tsx`, so reading `params` crashes the page at runtime, and `npm run build` does not catch it. It is a client component that reads the language with `useParams()`. The links in `ModeSwitch.tsx` carry no click state and `loading.tsx` gets no props, so it cannot know which tab was clicked except from the URL; it renders `LearnHeader` with `active={null}`. The total study time is read only on the server, in the two pages (`language_time.total_seconds`); there is no read API (`src/app/api/agent/track-time/route.ts` is a POST that adds seconds). `LearnHeader` hides `StudyTimer` when `initialTotalSeconds` is null, and the skeleton passes null: `StudyTimer` ticks from mount, so any value shown there would count up and could disagree with the saved total. Verify a change to it in a browser.
- **Selection runs once per session row.** Items are chosen when the row first gets items; resuming never re-chooses. Learning more after that does not change an open session.
- **A mid-session `record_practice_result` must not terminate.** The loop would end with no next card and the session would stall. Only the call that finishes the session returns `terminate: true`.
- **The tutor must track which items still lack a result from the item list and the history.** The reply of `record_practice_result` arrives after the next card is already chosen, so it cannot steer that choice. `prompt.ts` says so and the reply lists the items still without a result for later turns.
- **The closing line is allowed only when the answered item is the last without a result.** Anywhere else it ends the conversation with items left. This is a prompt rule only: `prompt.ts` states it and `prompt.test.ts` checks the prompt text, but nothing in code prevents a closing line, and the session finishes only when `recordResult` sets `finishedAt`. The tutor can therefore write the closing line early, and the loop then ends on a text-only response.
- **A refused or missing record on the last item leaves the session unfinished.** `record_practice_result` refuses with a reason (`not_signed_in`, `session_not_found`, `session_abandoned`, `not_started`, `unknown_cause_item`, `unknown_item` in `src/lang-app/practice/tools.ts`; `session_finished`, `session_abandoned`, `unknown_item`, `already_answered` from `recordResult` in `src/lang-app/practice/session.ts`). If the last item's record is refused or never made, `finishedAt` stays null and no score card shows, while the tutor's closing text has already streamed.
- **The progress bar's finished state is independent of the score card.** `finished` is `progress.answered >= progress.size` in `PracticeClient.tsx`, so a finished-looking session can show no score card.
- **Item identity is the normalised text (`itemKey`).** Different spellings of one word stay separate items and can both be chosen.
- **Testing a fluid-ui change locally:** Turbopack rejects a symlinked package outside the project root. Copy fluid-ui's `src` into `node_modules/@fluid/ui` instead of linking it, and restore with `npm ci`.
- **fluidapp's `@earendil-works/pi-agent-core` must resolve to the version fluid-ui pins** (`^0.74.2` here, fluid-ui pins `0.74.2`). Another version installs two copies of the package. Check with `npm ls @earendil-works/pi-agent-core`.
- **The model can issue two tool calls in one turn.** The practice tools read, change and write the session row, so they run one at a time through the queue (`serialized`) in `createPracticeTools`. A new tool that writes the session row must go through it.
- **The app depends on fluid-ui features:** `onCompact`, `compaction` as a function of `(params, request)`, the `serializeForSummary` export, tool call ids on components, the answered tool call id in `buildTools`, and the stop after a batch that holds an awaiting card. The `@fluid/ui` pin in `package.json` must point at a fluid-ui ref that has them.

## Before deploying

- `practice_sessions` (`README.md`): the create statement on a new database, or the `abandoned_at` alter on an existing one; its index and its policy.
- `learn_compactions` (`README.md`): the table with `extract_attempts` (or the `extract_attempts` alter on an existing table), its index and its three policies.
- `conversation_history.extracted_through_ts` (`README.md`): `alter table conversation_history add column extracted_through_ts bigint;`.
- The base tables in `README.md` (`conversation_history`, `language_memory`, `language_time`) and Supabase auth must already exist.
- The `@fluid/ui` pin in `package.json` must name `feat/stop-on-awaiting-card` or a later fluid-ui ref that contains it.

With `practice_sessions` or one of its columns missing, the practice page and message route fail on first use: the store's `create`, `save` and `listForLanguage` do not swallow errors.

## How to extend it

**Change the split of new and review items.** Edit `NEW_PER_SESSION` and `REVIEW_PER_SESSION` in `src/lang-app/practice/select.ts`; edit `SESSION_SIZE` only if the total changes (the three must add up). Then update:

- `src/lang-app/practice/select.test.ts`: the case "takes 6 new and 4 review items when both pools are large" hard-codes the split, and so does the review count of 4 in the case "leaves out of review the items with a result in the most recent session"; that case needs as many fresh candidates as `NEW_PER_SESSION` so the review count is the one under test.
- The prose that states the split: the rules bullet "A session is 10 items" in this page and `docs/adr/0001-code-chooses-practice-items.md`.

The prompt does not mention the split, and `MIN_POOL` is the least pool that gives a session.

**A new card type.** Add its `show_*` tool to `createLanguageTools` (`src/lang-app/tools/piDefinitions.ts`) with a result that carries `details.__awaiting`, register its component in `languageComponentRegistry` (`src/lang-app/tools/registry.ts`), and tell the tutor when to use it in the "How the Session Runs" bullets of `prompt.ts` (with a case in `prompt.test.ts`). A card without `__awaiting` does not stop the loop.

**A new field on each result**

Both kinds:

1. Add it to `PracticeResult` in `src/lang-app/practice/types.ts`, optional: `results` is jsonb, so no SQL is needed, and rows written earlier lack the field, so the score card must render without it.
2. If the score card shows it, add it to the `results` type in `PracticeSummaryData` and the mapping in `buildPracticeSummary` (`summary.ts`), and to the row in `PracticeScoreCard.tsx`: the row is one `<li>` with `r.correct &&` and `!r.correct &&` fragments, so a field for both goes in the shared part.
3. Tests: `tools.test.ts` (recorded and refused cases), `session.test.ts` if a rule changes, `summary.test.ts` if step 2 touched it. The `result(...)` helper in `fixtures.ts` takes only `itemId`, `correct`, `at` and `causeItemId`, so its signature must grow to build results with the new field.

A field the tutor supplies (its judgement):

4. Add it to the `record_practice_result` parameters as `Type.Optional` and to the `p` cast in `tools.ts`, and pass it in the `recordResult({...})` call. Anything in `p` already reaches the card, because the verdict is sent as `{ ...p, ...shown }`. `PracticeVerdictData` in `verdict.ts` needs the field only if the in-chat verdict card should show it.
5. Tell the tutor what to put in it in the bullet of `prompt.ts` that begins "Call record_practice_result exactly once for that item", and extend `prompt.test.ts`.

A field the code measures:

4. Compute it in `tools.ts` and pass it in the `recordResult({...})` call, as `at: deps.now()` is (`PracticeResult.at` already holds when the result was recorded). The parameter and prompt steps do not apply. To also show it on the in-chat verdict card, add it to `shown` as well and to `PracticeVerdictData` in `verdict.ts`: `shown` reaches the card but is not stored.

**A new input to session selection**

1. This applies only to data `resolveSession` does not already read: `store.listForLanguage` already loads the language's sessions on every open, so data derivable from them needs no new reader. Otherwise `resolveSession` takes its inputs as injected readers (`listCompactions`, `random`); add the new one the same way, and wire the real reader in `resolvePracticeSession`.
2. `resolve.test.ts` builds every case through the `args()` helper (`listCompactions: async () => compactions`); give it the new reader.
3. Keep `selectPracticeItems` (`select.ts`; `compactions`, `sessions`, `currentSessionId`, `random`) pure: pass the new data in as an argument, and keep the "Item selection (pure)" row of the table true.
4. A new table needs its own store with a memory and a Supabase version, as `createMemoryCompactionStore` and `createSupabaseCompactionStore` in `compactions.ts`, and its SQL in `README.md`.

**A new material section**

1. Write a function returning the section's lines in `material.ts` and add a `section(...)` call, with its empty text, to `practiceMaterial`. Pass its data in through `practiceMaterial`'s `args`.
2. Fetch the data in `practice/page.tsx` next to the others. If `resolvePracticeSession` also uses the read, follow `compactionsPending` (lines 28, 31, 50): keep the uncaught promise for resolve and give the page a separate copy with `.catch(() => [])`, so a missing table does not break the page but resolve still sees the failure. Always attach that catch, even if the page does not render the data: on the resume path `resolveSession` returns before awaiting the promise, and a rejected promise nobody awaits is an unhandled rejection.
3. If the data needs a column or table, add the SQL to `README.md` (create statement, policies, and an `alter table` line for existing databases) and say in the pull request that it must run before deploy.
4. Tests: `material.test.ts` (the section with data and its empty text).

The pull request that last did it: (this pull request).
