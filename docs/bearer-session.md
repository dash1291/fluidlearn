# Bearer session on the server

`createClient()` returns the Supabase client for the caller of the current request. A request that carries `Authorization: Bearer <token>` is that token's user; any other request is the cookie user. Callers do not change: they call `await createClient()` and `supabase.auth.getUser()` with no argument.

## Where it is defined

| Concept | Where |
|---|---|
| Choice between bearer and cookie client | `createClient` in `src/lib/supabase/server.ts` |
| Header pattern | `BEARER` in `src/lib/supabase/server.ts` |
| Tests | `src/lib/supabase/server.test.ts` |

## The rules

- The header is matched case-insensitively as `Bearer` plus one non-empty token. `Basic x`, `Bearer` alone and an empty header take the cookie path.
- The bearer client is a plain `@supabase/supabase-js` client with `persistSession`, `autoRefreshToken` and `detectSessionInUrl` off, and `global.headers.Authorization` set. It never reads or writes cookies.
- `global.headers.Authorization` reaches both the database requests (PostgREST gets the same headers) and the auth client. With a custom `Authorization` header the auth client's `getUser()` with no argument does not return `AuthSessionMissingError` for lack of a session; it calls `GET /auth/v1/user` with the header, so Supabase validates the token. A bad or expired token comes back as an error with `user: null`, not a throw.
- Row-level security sees `auth.uid()` as the token's user because the database requests carry the same bearer token.
- The admin client (`src/lib/supabase/admin.ts`) is never used to authenticate a request or read a user's rows. Some routes (`plan/roadmap`, `plan/unit`) use it after the `getUser` check, for the shared plan tables only.
- `src/middleware.ts` excludes `api/` from its matcher, so bearer requests to API routes are not touched by it.

## Pitfalls

- Do not use the supabase-js `accessToken` option: it replaces `supabase.auth` with a proxy that throws on any property access, so `supabase.auth.getUser()` would fail.
- Do not decode the token locally to find the user; `getUser()` asks Supabase.
- `auth/callback` calls `exchangeCodeForSession`, which needs the cookie client to write cookies. A browser redirect never carries a bearer header, so it takes the cookie path. Sending a bearer header there would skip cookie writes.

## How to extend it

A route that already calls `createClient()` accepts a bearer session with no change. Its signed-out answer is its own: most answer 401 `{ error: 'Not signed in' }`, but `agent/search` and `agent/extract-taught` answer empty results, `agent/track-time` answers 401 `{ ok: false }`, and `practice/message` throws.

A route with no sign-in check (`stt`, `tts`, `word-meanings`, `extract-preferences`) needs the check added in the route, as in `src/app/api/plan/route.ts`:

```ts
const supabase = await createClient()
const { data } = await supabase.auth.getUser()
if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
```
