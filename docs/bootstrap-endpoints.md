# Learn and Practice bootstrap endpoints

The Learn page and the Practice page each load their server-side data in one function. The same function backs an API route, so the mobile app receives the data the web page renders.

| What | Where |
|---|---|
| Learn loader | `loadLearnBootstrap(supabase, userId, language, practiceSession?)` in `src/lang-app/learn/bootstrap.ts` |
| Practice loader | `loadPracticeBootstrap(supabase, userId, language)` in `src/lang-app/practice/bootstrap.ts` |
| Learn route | `GET /api/learn/bootstrap?language=<code>[&practiceSession=<id>]` in `src/app/api/learn/bootstrap/route.ts` |
| Practice route | `POST /api/practice/session` with body `{"language":"<code>"}` in `src/app/api/practice/session/route.ts` |
| Pages | `src/app/learn/[language]/page.tsx` and `practice/page.tsx` call the loaders and pass the result to `LearnClient` and `PracticeClient` |

## Responses

Both routes use `createClient()` and `getUser()`, like the other routes.

| Status | Body | When |
|---|---|---|
| 401 | `{"error":"Not signed in"}` | no user |
| 400 | `{"error":"Unsupported language"}` | `language` missing or not in `SUPPORTED_LANGUAGES` |
| 200 | `LearnBootstrap` or `PracticeBootstrap` | otherwise |
| 200 | `{"empty":true,"initialTotalSeconds":<n>}` | Practice only: the pool has no items, so no session exists |
| 500 | `{"error":"..."}` | the loader threw |

`LearnBootstrap` is the props the page passes to `LearnClient` (`language`, `languageName`, `initialMessages`, `initialMemory`, `initialExtractItems`, `practiceHandoff`, `practiceNudge`) plus `initialTotalSeconds` for the header. `PracticeBootstrap` is `sessionId`, `language`, `languageName`, `initialSize`, `initialMessages`, `initialAnswered`, `initialMemory`, `learnSummary`, `material` and `initialTotalSeconds`. `authenticated` is a page concern and is not in either type.

## Rules and pitfalls

- A loader reads with the user's client under RLS and writes nothing, except that `loadPracticeBootstrap` goes through `resolvePracticeSession`, which can create a `practice_sessions` row and store the 10 items the code chose (ADR 0001). That is why the Practice route is a POST.
- The unsupported-language check throws `UnsupportedLanguageError`. Routes check first and answer 400; pages call `notFound()` before the loader.
- A signed-out web visitor to Learn skips the loader and gets the empty defaults with `authenticated={false}`. A signed-out Practice visitor is redirected to login. `loadPracticeBootstrap` returns `null` if the resolver reports unauthenticated, and the route answers 401.
- With no pool items the resolver returns `{ status: 'empty' }` and writes no row (ADR 0001). `loadPracticeBootstrap` then returns `{ empty: true, initialTotalSeconds }`, a value distinct from `null`; the route answers `200` with it and the page renders "Nothing to practise yet" with a link back to Learn. `initialTotalSeconds` is there so the page header keeps the study time. A client must check `empty` before reading `sessionId`.
- The Learn route ignores a `practiceSession` value that is not a valid session id (`isSessionId`), as the page does.
- The Practice route needs a JSON body with a string `language`; anything else is a 400.
- The browser still sends its memory as `memoryContext` until the server owns it; the bootstrap does not change that.
- Bearer-token sessions work on these routes once `createClient()` supports them; nothing in these routes depends on how.
- New data for a page goes in the loader, not the page, so the mobile app gets it too.
