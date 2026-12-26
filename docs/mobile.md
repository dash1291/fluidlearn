# Mobile project (`mobile/`)

A separate Expo project (React Native, Expo Router) with its own `package.json` and `package-lock.json`. It is not an npm workspace: the website pins its own React, and Expo's docs warn that two React versions in one app cause runtime errors. The app signs a learner in, shows a language picker, and opens a lesson screen per language where the tutor's reply streams in through `useAgent` from `@fluid/ui`, over a bearer token to the Fluid server.

## Where it is defined

| Concept | Where |
|---|---|
| App name `Fluid`, slug `fluid`, Android application id `com.fluidlearn`, Expo project id | `mobile/app.config.ts` (`android.package`, `extra.eas.projectId`) |
| Build profiles | `mobile/eas.json` (`development`, `preview`, `production`) |
| Routes | `mobile/src/app/`; alias `@/*` is `src/*` in `mobile/tsconfig.json`. Routes pick a screen and hold nothing else |
| Route table | `/login` (`login.tsx`, signed out), `/` (`index.tsx`, language picker), `/learn/[language]` (`learn/[language]/index.tsx`, lesson), `/learn/[language]/practice` (`learn/[language]/practice.tsx`, placeholder until M7). An unknown language code renders `LanguageNotFound` with a link home |
| Theme tokens | `mobile/src/theme/tokens.ts` (colours, `faded`, `elevation`, `radii`, `typeScale`, `weights`, `lineHeights`, `spacing`); `mobile/src/theme/fonts.ts` (Fraunces 600 for display text, loaded with `useFonts` in `_layout.tsx` before first render) |
| Shared pieces | `mobile/src/ui/`: `Button`, `Bubble`, `FeedbackBand`, `WaitingDots`, `ModeSwitch` |
| Language list | `mobile/src/config/languages.ts` (`SUPPORTED_LANGUAGES`, `getLanguage`) |
| Screens | `mobile/src/screens/home/LanguagePickerScreen.tsx`, `mobile/src/screens/learn/` (`LessonScreen`, `LearnHeader`, `PracticePlaceholder`, `LanguageNotFound`) |
| Public env names | `mobile/.env.example` |
| Auth gate (no session shows `login`, a session shows `index`) | `mobile/src/app/_layout.tsx` (`Stack.Protected`), `mobile/src/auth/AuthProvider.tsx` |
| Supabase client and session storage | `mobile/src/auth/supabase.ts` (`getSupabase`) |
| Google sign-in, test learner sign-in | `mobile/src/auth/google.ts` (`getGoogleIdToken`), `mobile/src/auth/testLearner.ts`, `mobile/src/app/login.tsx` |
| Server URL and bearer header | `mobile/src/api/client.ts` (`apiUrl`, `authHeaders`) |
| Lesson request (endpoint, trigger, params, language) | `mobile/src/agent/useLesson.ts` (takes `{ language, languageName, initialMessages }`) |
| Bootstrap call | `mobile/src/api/bootstrap.ts` (`fetchLearnBootstrap`, `BootstrapError`), type mirror `mobile/src/api/types.ts` (`LearnBootstrap`) |
| Lesson screen | `mobile/src/screens/learn/LessonScreen.tsx` (loads the bootstrap, then `MessageList` and `Composer`) |
| Tutor text | `mobile/src/screens/learn/TutorText.tsx` (`react-native-marked`, `useMarkdown` hook) |
| Recorded streams | `mobile/testing/streams/*.json`, helper `mobile/testing/fakeStream.ts` |
| Import rule | `mobile/eslint.config.js` (`no-restricted-imports`; one override lets `src/__tests__/config/languages.test.ts` read the website's `src/`) |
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
- The lesson request sends only `language` and `languageName` (the server derives memory context and plan), with `serverHistory: true`. `LessonScreen` first calls `GET /api/learn/bootstrap?language=<code>` with the bearer header and passes `initialMessages` to `useLesson`. `startTrigger` is always `__lesson_start__`, as on the website: `useAgent` sends it only when `initialMessages` is empty (its mount effect) and uses it to hide the stored marker when it rebuilds the display from history. A 401 from the bootstrap signs the learner out; any other failure shows the message and a Retry button. Only `initialMessages` of the bootstrap is used; memory, nudge and handoff arrive with M7 and M8.
- Tutor text: `react-native-marked` 8.4.0 (pinned; pure JavaScript, peer `react-native-svg` is already installed). Chosen over `react-native-markdown-display` (no release since 2023), its fork `@ronradtke/react-native-markdown-display` (adds an icon-font dependency) and a hand-written renderer (most work). `TutorText` uses the `useMarkdown` hook, not the `Markdown` component, because the component is a `FlatList` and would nest inside the message list. Styles map the website's `.bubble-assistant` rules (`globals.css`); `TutorRenderer` overrides `blockquote`, `listItem`, `strong`, `em` and `table`. Parsing is throttled to once per 100 ms while a reply streams, and a new renderer is made per parse so element keys restart at the same values and React updates blocks instead of remounting them (the library's renderer numbers keys as it goes). The streaming cursor is a 2 by 14 bar that blinks on a 0.8 s step-end cycle and keeps blinking under reduced motion, as the website's `.streaming-cursor` has no reduced-motion rule.
- Message list: a plain `FlatList` that scrolls to the end when content grows and the learner is within 80 px of the bottom. Not inverted: the docs describe `inverted` as scale transforms of `-1`, and `maintainVisibleContentPosition` as keeping the first visible item still with `autoscrollToTopThreshold` following the top, which suits lists that grow upward. `WaitingDots` shows while streaming until the newest assistant item has text.
- Stream fixtures: `mobile/testing/streams/<name>.json` holds `{ description, chunks }`, each chunk one `data: {...}\n\n` line in the format of `createAgentRoute.ts` (`text_delta`, `tool_call`, `paused`, `done`, `error`). To add one, write the file, then use `streamResponse(fixture)` from `mobile/testing/fakeStream.ts` as the mocked `fetch` result. Fixtures are hand-written, not recorded from a server.
- Theme source: `tokens.ts` copies the values of the website's `src/app/globals.css` (`@theme` block, `:root`) and `docs/theme.md`; `languages.ts` copies `SUPPORTED_LANGUAGES` from the website's `src/lang-app/config.ts`. Both were read at `origin/main` 42c057a. The app is light only (`userInterfaceStyle: 'light'`), as the website has no dark mode. When the website changes a token, change `tokens.ts` by hand.
- Copied-config rule: `src/__tests__/config/languages.test.ts` imports the website's list and fails when `languages.ts` differs. Only that test file may import from the website's `src/`; app code may not.
- Components take colours, sizes and radii from `tokens.ts`, never literals. Right/wrong goes through `FeedbackBand` only. Icon-only `Button`s need an `accessibilityLabel`. `WaitingDots` reads `AccessibilityInfo.isReduceMotionEnabled` and starts no animation when it is on. Icons come from `lucide-react-native` at 18 with stroke 1.75.
- Streaming: on Android and iOS the global `fetch` is `expo/fetch`, which exposes a streamed `body`, and `TextDecoder` is provided by Hermes in SDK 58, so no setup file or polyfill exists.
- Updates: `runtimeVersion` uses the `fingerprint` policy, so the runtime version changes whenever native code or config changes; `updates.url` points at the project id.
- Build profiles: `development` (development client, internal, APK, channel `development`), `preview` (internal, APK, channel `preview`), `production` (channel `production`). `cli.appVersionSource` is `remote`, as Expo recommends.
- The website's tooling must not read `mobile/`: root `tsconfig.json` excludes `mobile`, root `vitest.config.ts` excludes `mobile/**` on top of vitest's defaults.

## Pitfalls

- `lucide-react-native` needs `react-native-svg`, a native module: a new cloud build is required after it was added. Jest maps `lucide-react-native` to its CommonJS file in `jest.config.js` because the package's `react-native` export is an ES module.
- Fraunces comes from `@expo-google-fonts/fraunces`, which ships the full font file, not a latin subset. Keep native-script words out of display text.
- Rendering limits of the library: inline code backgrounds sit on nested `Text`, so the radius 6 and padding of the website's inline code do not apply; the cursor sits below the last block, not inline after the last word; list marker width is set by the library, not the website's 18 px padding; `restyle` (muted blockquote, table cell size, bold or italic around code spans) walks `View` and `Text` children only, so a list inside a blockquote keeps its own colour; table columns are a fixed 120 wide and scroll sideways.
- Jest cannot use `marked`'s ESM build: jest's Babel preset rewrites its `\p{...}` regexes and bold after text is lexed wrongly (`**bold**` becomes literal asterisks). `jest.config.js` maps `marked` to `marked.umd.js`; Metro keeps the regexes (checked by transforming the file with the Metro caller). Check a lexing change on a device build.
- `npm install` rewrites the `@fluid/ui` lockfile entry to `git+ssh` again; `tool/check.sh` fails on it.

- EAS CLI reads `.easignore` only from the repository root, and when it exists it replaces every `.gitignore`. It therefore copies the root and `mobile/` ignore rules (the `mobile/` ones with a `/mobile/` prefix where anchored) plus the website folders. Change a `.gitignore` and the `.easignore` must change with it.
- A test file under `mobile/src/app/` becomes a route. Tests live in `mobile/src/__tests__/`.
- `@fluid/ui` ships TypeScript source and its `exports` map has only `import` and `types` conditions. Metro resolves it; Jest does not, so `jest.config.js` maps the two subpaths to files and lets Babel transform the package. Keep that mapping in step with the package's exports.
- `@fluid/ui` is installed from GitHub over https (`git+https://...#ce48286` in `package.json`). `npm install` rewrites its lockfile `resolved` entry to `git+ssh`, which Expo's cloud build cannot clone without a key: after any install that touches it, change that entry back to `git+https://github.com/...` by hand. `npm ci` keeps the https entry.
- The `@react-native-google-signin/google-signin` config plugin is not in `app.config.ts`: without Firebase it throws unless given an `iosUrlScheme`, and it only edits iOS `Info.plist`. Android autolinks the module. Add the plugin with the iOS URL scheme when iOS starts.
- `expo-doctor` is run with `npx` and is not a dependency of `mobile/`.

## Not there yet

- `eas init`, any `eas build`, and `autoIncrement` on `production` are not set up.
- No cards, audio, practice, vocabulary drawer or study time yet; `exercise` items show one muted line and Practice is a placeholder.
- The website's CI: the workflow covers `mobile/` only.
