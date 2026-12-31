# SWABHIMAAN review interaction iteration (December 2026)

This is frontend review work, not a production trading, identity or billing rollout.

## Scope
- Market: a single search/filter action, with categories in its filter drawer. Buyer and Grower bell/profile buttons keep 48dp targets and separated 40dp visual surfaces. Recorded accepted deals keep their Rate/Quantity/Total row and use one accessible detail arrow; active and negotiation actions retain their existing behavior.
- BOTH: the segmented workspace selector remains in the scroll content. It scrolls naturally out of view; the fixed header shows the current active mode after scrolling and the original Both label at the top. Existing role switching/bridge origin trust remains unchanged.
- Grower photos: existing known produce fixtures retain their bundled images. The gallery/device chooser validates source image signatures and file/dimension limits; the manual square crop supports zoom and pan, provides a live canvas preview, and commits the re-encoded image only on explicit confirmation. Cancelling the crop is non-mutating. Inventory and matching local bids use the confirmed listing photo.
- Browser-local photo privacy: selected JPEG bytes are stored only in tab-session image maps. Durable stock and bid snapshots retain non-sensitive metadata and bundled example artwork; photos are not sent to a remote upload service. Native storage behavior and existing provider boundaries remain separate.

## Safety and acceptance
- Review authentication, identity, offers and billing are synthetic only. Live contact disclosure, order settlement, live payments and real identity verification require approved integrations and authoritative backend validation.
- Keep the protected staging workflow and existing Android review CI gates. Do not interpret a successful web export as native device verification; do not distribute a failed or unverified APK as a matching release.
- Source image inputs are borrowed only for local processing, bounded and re-encoded; do not commit user-selected files, raw payment credentials, contact details or verification data.
- Run Grower and Mobile TypeScript checks, the focused local photo tests, the existing localized Grower flow regression, and browser acceptance against the isolated synthetic review export. Cover both role switching, localized labels, pointer and keyboard detail controls, file selection/crop cancellation/confirmation, local inventory/bid photo continuity and scroll geometry. Confirm no external or non-GET requests are issued in the browser fixture.

### Isolated hosted review build
Run the existing web-review preparation only inside a disposable Git archive, never the production checkout. Use the same synthetic configuration as the existing Android review workflow: `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1`, `EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE=approved`, `EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE=approved`, `EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW=0`, and the exact hosted Grower URL. Leave live API URLs and credentials unset. Export using Expo's `--clear` when fixture flags change: a warm Metro cache can otherwise reuse a stale bundle. The resulting demo business/identity approvals are fixed fictional review results, not live Aadhaar, GST, SMS or provider verification. Verify compiled bundle hashes and a complete synthetic user journey, then use the existing web-release staging script.

### Wallet token identity
The approved Crown Octagon token is the unchanged transparent 512×512 PNG at `mobile/assets/billing/wallet-coin-crown-octagon.png` (SHA-256 `8a0f98b99ca5712bbd10f17b1a0962de6e35c7ac50cd1089f01825f92875d052`). It is a decorative wallet/credit mark, not a new payment product. Use the shared native-compatible WalletCoin component beside existing text for the Wallet row, confirmed balances, recharge packs/credit values and the existing contact-unlock review action. Keep profile foil treatment, pricing-card geometry across expansion, accessible labels, accounting semantics and payment availability unchanged.
