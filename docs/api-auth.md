# API route sign-in

`src/middleware.ts` does not guard `/api/`: its matcher excludes `api/` (`config.matcher`), and it only redirects signed-out visitors for paths under `/learn`. Every route under `src/app/api/` therefore does its own sign-in handling. A new route gets no check unless it adds one.

## Where it is defined

| Concept | File and name |
|---|---|
| Routes that check first and answer 401 `{ "error": "Not signed in" }`, before any other work (copy these for a route that calls a paid or rate-limited service) | `src/app/api/agent/stt/route.ts`, `tts/route.ts`, `word-meanings/route.ts`, `extract-preferences/route.ts` |
| Routes that answer 401 `{ "error": "Not signed in" }` after validating params or body | `src/app/api/plan/route.ts`, `plan/roadmap/route.ts`, `plan/unit/route.ts`, `src/app/api/practice/abandon/route.ts`, `practice/progress/route.ts` |
| Route that answers 401 `{ "ok": false }` (uses `Response.json`) | `src/app/api/agent/track-time/route.ts` |
| Routes built on `createAgentRoute` (user checked in `loadHistory` and `saveHistory`, not at the top of the route) | `src/app/api/agent/message/route.ts` (`getUser` returns null: no history is loaded or saved, the model call still runs), `src/app/api/practice/message/route.ts` (`loadHistory` throws `Error('Not signed in.')`, `saveHistory` returns without saving) |
| Routes that tolerate a missing user | `agent/extract-taught/route.ts` (answers `{ items: [] }`), `agent/search/route.ts` (answers `{ results: [] }`) |
| Tests for the four first-check routes | `route.test.ts` beside each route |

## The rules

- A route that calls a paid or rate-limited outbound service (Groq, Google TTS, the model) checks the user before reading the body or form data and before any outbound call. The four routes in the first row do.
- The signed-out answer is `401` with `{ "error": "Not signed in" }`.
- `agent/message`, `agent/extract-taught` and `agent/search` serve the signed-out Learn path, so they answer without a user instead of 401.

## Tests

Run with `npm test` (`vitest run`). Each test file:

- Mock `@/lib/supabase/server` with `createClient: async () => ({ auth: { getUser } })`.
- A route that calls `fetch` (`stt`, `tts`): stub the global `fetch` and assert it was not called when signed out.
- A route that calls the model (`word-meanings`, `extract-preferences`): mock `completeSimple` from `@earendil-works/pi-ai` and `@/lang-app/models`, and assert `completeSimple` was not called when signed out.
- A POST route: pass `{ json }` or `{ formData }` as a stub request and assert the reader was not called when signed out. `tts` is a GET: build the request with `new NextRequest(url)`.

## STT upload name

`stt/route.ts` (`uploadName`) names the file it sends to Groq. A client-supplied name wins when it ends in an extension (any extension, whatever the type). Otherwise the exact `audio.type` decides: `audio/mp4`, `audio/m4a`, `audio/x-m4a` and `audio/aac` give `audio.m4a`; everything else gives `audio.webm`.

- `FormData` names an unnamed `Blob` `blob`, which has no extension, so the type decides. `PronunciationDrill.tsx` builds a `Blob` typed `audio/webm`, so the website reaches Groq as `audio.webm`.
- The type match is exact: `audio/mp4;codecs=mp4a.40.2` is not matched and becomes `audio.webm`. A nameless upload with a parameterised type needs the type list widened.
