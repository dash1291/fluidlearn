# Mobile project (`mobile/`)

A separate Expo project (React Native, Expo Router) with its own `package.json` and `package-lock.json`. It is not an npm workspace: the website pins its own React, and Expo's docs warn that two React versions in one app cause runtime errors. The app signs a learner in and shows one screen where the tutor's reply streams in through `useAgent` from `@fluid/ui`, over a bearer token to the Fluid server.

## Where it is defined

| Concept | Where |
|---|---|
| App name `Fluid`, slug `fluid`, Android application id `com.fluidlearn`, Expo project id | `mobile/app.config.ts` (`android.package`, `extra.eas.projectId`) |
| Build profiles | `mobile/eas.json` (`development`, `preview`, `production`) |
| Routes | `mobile/src/app/` (`_layout.tsx`, `login.tsx`, `index.tsx`); alias `@/*` is `src/*` in `mobile/tsconfig.json` |
| Public env names | `mobile/.env.example` |
| Auth gate (no session shows `login`, a session shows `index`) | `mobile/src/app/_layout.tsx` (`Stack.Protected`), `mobile/src/auth/AuthProvider.tsx` |
| Supabase client and session storage | `mobile/src/auth/supabase.ts` (`getSupabase`) |
| Google sign-in, test learner sign-in | `mobile/src/auth/google.ts` (`getGoogleIdToken`), `mobile/src/auth/testLearner.ts`, `mobile/src/app/login.tsx` |
| Server URL and bearer header | `mobile/src/api/client.ts` (`apiUrl`, `authHeaders`) |
| Lesson request (endpoint, trigger, params, language) | `mobile/src/agent/useLesson.ts`, `mobile/src/agent/lesson.ts` |
| Lesson screen | `mobile/src/screens/learn/LessonScreen.tsx` |
| Import rule | `mobile/eslint.config.js` (`no-restricted-imports`) |
| Jest mapping for `@fluid/ui` | `mobile/jest.config.js` |
| OTA updates | `mobile/app.config.ts` (`updates.url`, `runtimeVersion`) |
| Check script | `mobile/tool/check.sh` |
| Tests | `mobile/src/__tests__/`, config in `mobile/jest.config.js` (extends the `jest-expo` preset) |
| Pull request check | `.github/workflows/mobile-check.yml` |
| Git ignore rules | `mobile/.gitignore`, root `.gitignore` |
| Upload filter for cloud builds | `.easignore` (repository root) |
| Website exclusions | `tsconfig.json` (`exclude`), `vitest.config.ts` (`test.exclude`) |

## The rules

- Install packages with `npx expo install` so versions match the SDK.
- Only public values are read by the app (`EXPO_PUBLIC_*`); no secret goes in the app or in `app.config.ts`.
- `tool/check.sh`, run from `mobile/`, stops at the first failure: a guard that fails when `package-lock.json` contains `git+ssh` (the `@fluid/ui` entry must be `git+https`), `tsc --noEmit`, `expo lint`, `jest`, `expo-doctor`, `expo install --check`, `expo export --platform android` (to a temporary folder outside the repository). The workflow runs it on pull requests that touch `mobile/**`.
- Auth flow: `getSupabase()` builds the client on first use (a missing `EXPO_PUBLIC_SUPABASE_*` value throws then, not at import) with `expo-sqlite` local storage and auto-refresh tied to `AppState`. `AuthProvider` holds the session from `getSession()` and `onAuthStateChange`; `getAccessToken()` reads the latest session's token on every call. `useLesson` sends `Authorization: Bearer <token>` through `getRequestHeaders`, read per send.
- Two sign-in paths. Google: `@react-native-google-signin/google-signin` (free module) gives an ID token, which `login.tsx` passes to `supabase.auth.signInWithIdToken`; needs `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Test learner: email and password form, rendered only when `EXPO_PUBLIC_ENABLE_TEST_LEARNER` is `'1'`; `eas.json` sets it on the `development` profile only, so `preview` and `production` builds do not show it. No password is stored in the repository.
- Env names (all public, set per build profile as EAS environment variables): `EXPO_PUBLIC_API_URL` (no trailing slash needed), `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_ENABLE_TEST_LEARNER`.
- "Development only" means the `development` profile in `eas.json` sets the variable (`env`); there is no runtime dev-mode check. The other four values are not in the repository; they are EAS environment variables. `EXPO_PUBLIC_*` values are inlined at bundle time, so read them as `process.env.EXPO_PUBLIC_X` literally, inside a function so tests can set them per test (see `src/__tests__/auth/login.test.tsx`).
- Import rule: `mobile/` imports `@fluid/ui` only through `@fluid/ui/hooks` and `@fluid/ui/types`. The root, `@fluid/ui/server`, `@fluid/ui/widgets` and any path into the website's `src/` fail `expo lint`. `@fluid/ui` is pinned to a commit in `package.json`.
- The lesson request sends `memoryContext: ''` and `plan: null` (the route treats an empty memory context as none), `serverHistory: true` and start trigger `__lesson_start__`. The language is fixed in `agent/lesson.ts` to the website's `kannada` entry (`code` and `name` must match an entry in the website's `SUPPORTED_LANGUAGES`); `src/__tests__/agent/useLesson.test.tsx` asserts those values, so change both together.
- Streaming: on Android and iOS the global `fetch` is `expo/fetch`, which exposes a streamed `body`, and `TextDecoder` is provided by Hermes in SDK 58, so no setup file or polyfill exists.
- Updates: `runtimeVersion` uses the `fingerprint` policy, so the runtime version changes whenever native code or config changes; `updates.url` points at the project id.
- Build profiles: `development` (development client, internal, APK, channel `development`), `preview` (internal, APK, channel `preview`), `production` (channel `production`). `cli.appVersionSource` is `remote`, as Expo recommends.
- The website's tooling must not read `mobile/`: root `tsconfig.json` excludes `mobile`, root `vitest.config.ts` excludes `mobile/**` on top of vitest's defaults.

## Pitfalls

- EAS CLI reads `.easignore` only from the repository root, and when it exists it replaces every `.gitignore`. It therefore copies the root and `mobile/` ignore rules (the `mobile/` ones with a `/mobile/` prefix where anchored) plus the website folders. Change a `.gitignore` and the `.easignore` must change with it.
- A test file under `mobile/src/app/` becomes a route. Tests live in `mobile/src/__tests__/`.
- `@fluid/ui` ships TypeScript source and its `exports` map has only `import` and `types` conditions. Metro resolves it; Jest does not, so `jest.config.js` maps the two subpaths to files and lets Babel transform the package. Keep that mapping in step with the package's exports.
- `@fluid/ui` is installed from GitHub over https (`git+https://...#ce48286` in `package.json`). `npm install` rewrites its lockfile `resolved` entry to `git+ssh`, which Expo's cloud build cannot clone without a key: after any install that touches it, change that entry back to `git+https://github.com/...` by hand. `npm ci` keeps the https entry.
- The `@react-native-google-signin/google-signin` config plugin is not in `app.config.ts`: without Firebase it throws unless given an `iosUrlScheme`, and it only edits iOS `Info.plist`. Android autolinks the module. Add the plugin with the iOS URL scheme when iOS starts.
- `expo-doctor` is run with `npx` and is not a dependency of `mobile/`.

## Not there yet

- `eas init`, any `eas build`, and `autoIncrement` on `production` are not set up.
- M1 has no language picker, cards, markdown rendering, audio or theme; `exercise` items show one muted line.
- The website's CI: the workflow covers `mobile/` only.
