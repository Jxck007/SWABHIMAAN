#!/usr/bin/env bash
# Build the sample-data web review into review-dist/. Works on a hosting provider or locally.
# The Google key (GOOGLE_MAPS_KEY or EXPO_PUBLIC_GOOGLE_MAPS_KEY) is read from the build environment only; never commit it.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export SWABHIMAAN_SOURCE_COMMIT="${VERCEL_GIT_COMMIT_SHA:-$(git -C "$root" rev-parse HEAD)}"
export EXPO_PUBLIC_GOOGLE_MAPS_KEY="${EXPO_PUBLIC_GOOGLE_MAPS_KEY:-${GOOGLE_MAPS_KEY:-}}"
# prepare.py rewrites files, so it only ever runs on a copy without Git.
tar -C "$root" --exclude=.git --exclude=node_modules --exclude=dist --exclude=review-dist --exclude='.env*' -cf - . | tar -C "$work" -xf -
cd "$work"
SWABHIMAAN_REVIEW_STAGING=1 python3 scripts/web-review/prepare.py
(cd grower && npm ci --legacy-peer-deps --no-audit --no-fund && npm run build -- --base=/grower-dashboard/)
(cd mobile && npm ci --no-audit --no-fund &&
  EXPO_PUBLIC_SWABHIMAAN_AUTH_PROVIDER= \
  EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1 \
  EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE=approved \
  EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE=approved \
  EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW=1 \
  EXPO_PUBLIC_GROWER_URL=/grower-dashboard/ \
  npx expo export --platform web --clear)
python3 scripts/web-review/stage.py
rm -rf "$root/review-dist"
cp -R review-dist "$root/review-dist"
