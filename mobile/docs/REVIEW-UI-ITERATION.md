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
