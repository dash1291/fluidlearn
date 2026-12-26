# Mobile project (`mobile/`)

A separate Expo project (React Native, Expo Router) with its own `package.json` and `package-lock.json`. It is not an npm workspace: the website pins its own React, and Expo's docs warn that two React versions in one app cause runtime errors. `mobile/` shows one placeholder screen that renders the app name. No sign-in, server calls or `@fluid/ui` yet.

## Where it is defined

| Concept | Where |
|---|---|
| App name `Fluid`, slug `fluid`, Expo project id | `mobile/app.config.ts` (`extra.eas.projectId`) |
| Build profiles | `mobile/eas.json` (`development`, `preview`, `production`) |
| Routes | `mobile/src/app/` (`_layout.tsx`, `index.tsx`); alias `@/*` is `src/*` in `mobile/tsconfig.json` |
| Public env names | `mobile/.env.example` |
| Check script | `mobile/tool/check.sh` |
| Tests | `mobile/src/__tests__/`, preset `jest-expo` in `mobile/package.json` |
| Pull request check | `.github/workflows/mobile-check.yml` |
| Git ignore rules | `mobile/.gitignore`, root `.gitignore` |
| Upload filter for cloud builds | `.easignore` (repository root) |
| Website exclusions | `tsconfig.json` (`exclude`), `vitest.config.ts` (`test.exclude`) |

## The rules

- Install packages with `npx expo install` so versions match the SDK.
- Only public values are read by the app (`EXPO_PUBLIC_*`); no secret goes in the app or in `app.config.ts`.
- `tool/check.sh`, run from `mobile/`, stops at the first failure: `tsc --noEmit`, `expo lint`, `jest`, `expo-doctor`, `expo install --check`, `expo export --platform android` (to a temporary folder outside the repository). The workflow runs it on pull requests that touch `mobile/**`.
- Build profiles: `development` (development client, internal, APK, channel `development`), `preview` (internal, APK, channel `preview`), `production` (channel `production`). `cli.appVersionSource` is `remote`, as Expo recommends.
- The website's tooling must not read `mobile/`: root `tsconfig.json` excludes `mobile`, root `vitest.config.ts` excludes `mobile/**` on top of vitest's defaults.

## Pitfalls

- EAS CLI reads `.easignore` only from the repository root, and when it exists it replaces every `.gitignore`. It therefore copies the root and `mobile/` ignore rules (the `mobile/` ones with a `/mobile/` prefix where anchored) plus the website folders. Change a `.gitignore` and the `.easignore` must change with it.
- A test file under `mobile/src/app/` becomes a route. Tests live in `mobile/src/__tests__/`.
- `expo-doctor` is run with `npx` and is not a dependency of `mobile/`.

## Not there yet

- No Android application id (`android.package`): the owner chooses it; the first cloud build needs it.
- `eas init`, any `eas build`, `runtimeVersion` and `updates.url` (written by `eas update:configure`), and `autoIncrement` on `production` are not set up.
- The website's CI: the workflow covers `mobile/` only.
