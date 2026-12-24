# Produce photos: frontend review

Tested against integrated client review baseline `df52c163b41535ae8861ab67b1dc4e3cc973b272` in a separate feature branch. No real farmer images or personal data were used. No live upload service, API, or payment was added.

## Observed and corrected

- The Grower picker previously read unrestricted original files and gave little feedback about invalid files, removal, cover selection, or size. Accept selected JPEG, PNG and WebP only (signature and decode checked); max three images and 10 MiB per source, 24 MP after decode. Browser canvas re-encodes as JPEG up to 1280px on the longest side and 256 KiB per photo; no original EXIF metadata is retained. Aspect ratio is preserved.
- Grower preview shows the full photograph with accessible removal and cover actions, progress/errors and retry; publishing waits while conversion is running. Review-only sample images are labelled illustrative and absent from production picker by default.
- Buyer listing uses the chosen cover; detail contains the full image with accessible gallery controls. Missing/failed imagery uses a neutral label instead of an unrelated produce photo. Bridge rejects non-raster/oversized data URLs, arbitrary cross-origin URL references and duplicates; only bundled paths and same-origin HTTPS images are allowed.
- Listing with three boxes at ₹70 retains exact quantity/rate/unit, not kg defaults.
- EN/Tamil/Hindi photo copy; 44px controls and keyboard feedback.

## Evidence

Grower typecheck/build, photo domain tests (2/2), Buyer typecheck/targeted ESLint and Expo static development export passed. Browser regression uses local synthetic files and actual embedded Grower → Buyer bridge, verifying invalid/corrupt/oversize/duplicate rejection, compression, remove/retry/cover order, exact listing, both synced photo bytes, neutral fallback and zero unauthorized external requests/writes. Layout inspected at 320, 390 and 412px. Run `node mobile/tests/produce-photo-journey.mjs` with its documented local server/browser environment.

## Outstanding before production

Physical Android/iOS file picker/camera-permission behavior, memory on older devices and HEIC support have not been verified; the pixel cap follows decode and is not a complete protection against hostile compressed input. Browser-local persistence and sync are demo architecture: multi-device durability, secure server-side validation/re-encoding and authoritative media storage, auth, quotas/retention/deletion, and upload retry need a backend. LocalStorage quotas across many listings remain a limit. No synthetic photos or unrelated defaults should be represented as verified real seller images.

## Compact mobile gallery refinement

Following Jack's feedback, the three slots are familiar photo tiles: tap image to choose cover, compact 24px visible × with independent 44px button target, dashed add tile, short helper and inline errors. Prior UI/UX Pro Max accessibility/touch priorities, Emil design engineering immediate feedback and existing Plane Magic UI/shadcn references recorded in `docs/dashboard-bento-review.md` informed the tile arrangement. No external component introduced.

| Before | After | Why |
| --- | --- | --- |
| Repeated removal and cover buttons beneath photos | Image selection and independent overlay × | Less reading and scrolling; no overlapping button nesting |
| Full-width extra add action | Familiar dashed add tile | One visual row, predictable placement |
| Repeated prose | Conditional single-line helper | Progressive disclosure; no loss of context or accessible labels |

Grower TypeScript and Vite build passed for the compact source before cloud interruption. Previous detailed full embedded browser results above cover the earlier picker, not this refined layout. Re-run the updated cross-panel test after integration; current cloud run timed out before reaching the picker, and screenshots/compact acceptance are pending. Validation/compression and Buyer bridge code are unchanged.
