# SWABHIMAAN mobile

From this directory, with Node.js 22+:

```sh
npm ci
npm run web
npm run typecheck
npm run lint
npm run export:web
```

The app uses Expo SDK 54. Run `npm start` for local device development with a compatible Expo client. Browser and bundle checks are not physical-device tests.

For the local frontend review journey only, run `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1 npm run web`. Use test phone `9000000005` and test OTP `024681`. Development sign-in is not available in an exported production build. Do not enter real identity information in the review flow.

See [the settings release notes](docs/SETTINGS-RELEASE.md) for implemented behavior, regression tests, and the outstanding production integrations.
