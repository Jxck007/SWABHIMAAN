# SWABHIMAAN mobile

From this directory, with Node.js 22+:

```sh
npm ci
npm run web
npm run typecheck
npm run lint
npm run export:web
```

`npm run web` starts both the mobile app and the grower dashboard it embeds. Run `npm run web:app` only when you need the mobile app without the grower dashboard. The app uses Expo SDK 54. Run `npm start` for local device development with a compatible Expo client. For device testing, start the grower server separately from `../grower` with `npm run dev`, and set `EXPO_PUBLIC_GROWER_URL` to an address reachable from the device. Browser and bundle checks are not physical-device tests.

For the local frontend review journey only, run `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1 npm run web`. Use test phone `9000000005` and test OTP `024681`. Development sign-in is not available in an exported production build. Do not enter real identity information in the review flow.

To use Google Maps on Business details, create `mobile/.env.local` with one line, `EXPO_PUBLIC_GOOGLE_MAPS_KEY=your-key`, and restart. Git ignores this file. See [map operations](src/setup/BusinessMap-OPERATIONS.md) for limits and key restrictions.

See [the settings release notes](docs/SETTINGS-RELEASE.md) for implemented behavior, regression tests, and the outstanding production integrations.
