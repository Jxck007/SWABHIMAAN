# Android client review: maps, stock photos and wallet

The prior review transform disabled the map picker and intentionally blocked all
network/location permissions. This made the Android screen differ from the
hosted review. The Android review now uses the same bundled Natural Earth
regional data, local city search and camera projection in a self-contained,
network-denied WebView. It supports pointer pan, tap, pinch, +/- and accessible
camera controls. Explicit city results prefill the known city and state only;
confirming a free pin keeps its coordinates and prompts for the missing address.
It does not represent street-level maps or GPS, and does not fabricate postcode,
street or reverse geocoding. Manual entry remains available.

## Google Maps Android SDK (connected build, not the isolated review)

The installed Expo 54 manifest pins `react-native-maps` compatibility to 1.20.1.
When a connected environment is authorized, use the Expo-compatible native
library and the Android Google provider, with a separately enabled Maps SDK
Android key. Native prebuild and an actual signed-device test are necessary.

- Restrict the Android application key to the correct connected-app package and
  signing SHA-1 and to Maps SDK for Android only. Provision it via secure build
  configuration, not Git or a literal environment string in app.json.
- Keep the isolated package (`dev.jxcks.swabhimaan.review`) without INTERNET,
  foreground/background location or live provider credentials. No dummy keys.
- On a connected app, request foreground GPS only on explicit Use my location,
  handle denied/approximate/timeout/out-of-region fixes, preserve user selection
  and cancellation. Route reverse lookup through an approved backend with a
  restricted server-side Geocoding API key, quota/budget and privacy controls.
  Never log coordinates or address queries. Confirm the result before saving;
  do not overwrite manually edited address fields.
- No Google Cloud project, billable resources, keys or live provider calls were
  created by this review change. Native SDK integration and actual connected
  GPS/address lookup remain to be completed and verified after credentials are
  available.

Official references:
- https://developers.google.com/maps/documentation/android-sdk/get-api-key
- https://developers.google.com/maps/documentation/android-sdk/start
- https://developers.google.com/maps/api-security-best-practices
- https://docs.expo.dev/versions/v54.0.0/sdk/map-view/

## Review photos and wallet

Six owner-provided seeded produce photos are retained. The native inliner uses
512-pixel derived JPEGs under the existing 256 KiB session/bridge bound, avoiding
oversized base64 images that could be stripped on persistence or cross-role
projection. New custom images remain explicit local crop/confirmation only;
review storage excludes personal photo data from durable records. No uploads.

The approved Crown Octagon PNG remains unchanged. Larger role-appropriate
sizes (32 settings, 34 pricing, 56 balance, 62 recharge hero, 29 pack, 28
contact) and a single credit/cost explanation remove repeated ₹25/25 coins.
Review-only billing uses the existing isolated synthetic adapter and clearly
disclosed payment confirmation; production payment configuration remains off.
The display-only ₹499 monthly price and 25 coins/contact policy are unchanged.

## Validation

- `mobile/tests/native-offline-map.mjs` runs the actual bundled document under
  Chromium, including real two-pointer pinch, tap, pan, zoom, re-center and
  network isolation in EN/TA/HI; not physical-device verification.
- The Android CI smoke script installs the signed APK on an Android emulator,
  uses a synthetic account, verifies wallet credit/review, map selection/known
  field prefill/save, and captures inventory. Actual device camera permission,
  live geolocation/reverse geocoding and Google SDK are explicitly unverified.
