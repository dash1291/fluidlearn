# API route sign-in

`src/middleware.ts` does not guard `/api/`: its matcher excludes `api/` (`config.matcher`), and it only redirects signed-out visitors for paths under `/learn`. Every route under `src/app/api/` therefore does its own sign-in handling. A new route gets no check unless it adds one.

## Where it is defined

| Concept | File and name |
|---|---|
| Routes that check first and answer 401 `{ "error": "Not signed in" }`, before any other work (copy these for a route that calls a paid or rate-limited service) | `src/app/api/agent/stt/route.ts`, `tts/route.ts`, `word-meanings/route.ts`, `extract-preferences/route.ts` |
| Routes that answer 401 `{ "error": "Not signed in" }` after validating params or body | `src/app/api/plan/route.ts`, `plan/roadmap/route.ts`, `plan/unit/route.ts`, `src/app/api/practice/abandon/route.ts`, `practice/progress/route.ts` |
| Route that answers 401 `{ "ok": false }` (uses `Response.json`) | `src/app/api/agent/track-time/route.ts` |
| Routes built on `createAgentRoute` | `src/app/api/agent/message/route.ts` (answers 401 `{ "error": "Not signed in" }` at the top of `POST`, before the agent runs), `src/app/api/practice/message/route.ts` (`loadHistory` throws `Error('Not signed in.')`, `saveHistory` returns without saving; no clean 401) |
| Routes that answer 401 `{ "error": "Not signed in" }` (the app requires sign-in) | `agent/extract-taught/route.ts` (after the 400 check on `language`), `agent/search/route.ts` (after reading the body), `learn/memory/route.ts` (GET and PUT), `learn/bootstrap/route.ts` (before the language check), `practice/session/route.ts` (at the top, and again when the loader returns null) |
| Tests for the four first-check routes | `route.test.ts` beside each route |

## The rules

- A route that calls a paid or rate-limited outbound service (Groq, Google TTS, the model) checks the user before reading the body or form data and before any outbound call. The four routes in the first row do.
- The signed-out answer is `401` with `{ "error": "Not signed in" }`.
- Only `practice/message` has no clean 401. Every other route answers 401 when signed out; `extract-taught` returns `{ items: [] }` only when the marker column is unavailable, and `search` returns `{ results: [] }` only for a query under 2 characters.

## Tests

Run with `npm test` (`vitest run`). Each test file:

- Mock `@/lib/supabase/server` with `createClient: async () => ({ auth: { getUser } })`.
- A route that calls `fetch` (`stt`, `tts`): stub the global `fetch` and assert it was not called when signed out.
- A route that calls the model (`word-meanings`, `extract-preferences`): mock `completeSimple` from `@earendil-works/pi-ai` and `@/lang-app/models`, and assert `completeSimple` was not called when signed out.
- A POST route: pass `{ json }` or `{ formData }` as a stub request and assert the reader was not called when signed out. `tts` is a GET: build the request with `new NextRequest(url)`.

## STT upload name

`stt/route.ts` (`uploadName`) names the file it sends to Groq. A client-supplied name wins when it ends in an extension (any extension, whatever the type). Otherwise `audio.type` decides, compared without parameters (the part before `;`, trimmed, lower-cased): `audio/mp4`, `audio/m4a`, `audio/x-m4a` and `audio/aac` give `audio.m4a`; everything else gives `audio.webm`.

- `FormData` names an unnamed `Blob` `blob`, which has no extension, so the type decides. `PronunciationDrill.tsx` builds a `Blob` typed `audio/webm`, so the website reaches Groq as `audio.webm`.
