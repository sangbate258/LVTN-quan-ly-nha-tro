This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project Guardrails (Expo Web & Android Expo Go)

- **No nested buttons on Web:** Never nest `<Pressable>` or `<Button>` inside another `<Pressable>` or `<Card onPress={...}>` (causes `<button> cannot be a descendant of <button>` hydration errors). Wrap sibling actions in a `<View>`.
- **Android Modal keyboard:** Inside `Modal` (`DialogModal`), enable `<KeyboardAvoidingView>` on iOS only (`Platform.OS === 'ios'`) to avoid double-resizing against Android `SOFT_INPUT_ADJUST_RESIZE`. Use a single outer `ScrollView` with `keyboardDismissMode="on-drag"` and `keyboardShouldPersistTaps="handled"`.
- **Native image uploads:** Keep native multipart uploads routed through `expo-file-system` `File.upload` (`src/lib/native-upload.ts`, Web keeps `fetch` + `FormData`). Reject unsupported `mimeType` values (e.g. `image/gif`) in `resolveImageMeta` (`src/lib/api.ts`) instead of coercing them to `image/jpeg`.
- **Fast Refresh error checks:** Use `isApiError(err)` from `@/lib/api` instead of `err instanceof ApiError`.
- **Theme & lint hygiene:** Keep zero hardcoded hex colors outside `theme.ts`, do not use `Card` `tone="accent"` with dark body text (its background is `color.primary`), and pass `npx eslint src tests --max-warnings 0`.
