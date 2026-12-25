# SWABHIMAAN - Phases 2–8 frontend quality refinement

**Baseline:** main `740cc45ac7ea902726ef858fa488423c416ca28d` (Phase 0–1 baseline reviewer score **6.28/10**).
**Final review application source:** `7056e1c3ed60db0d2b105d04275e25ca0e378c03`. Subsequent commits add packaging disclosure, test gates and this handoff. The work stays on local `yumi/quality-phases-2-8` until separately authorized for the public GitHub repository. The existing review Site is an isolated sample-only build, not production.

## Results
| Phase | Implemented and verified outcome |
|---|---|
| 2 Shared foundations | Harvest Ledger ivory/forest tokens across Buyer/Grower, local script fonts, consistent 48dp key controls, semantic focus, 62% notification sheet and reduced-motion behavior. Offline Grower web fonts compressed 2,007,672 → 641,616 bytes (~68% reduction) without loss of cmap, glyph order or horizontal metrics. |
| 3 Onboarding | English/Tamil/Hindi 320×568 OTP error composition verified: primary bottom 596/591/596 → 560/560/560; common guide envelope 210×60, 54×54 mascot; no replay of dialogue on keyboard resize. Original apple and three role illustrations retained. |
| 4 Location and verification | Bounded map loading, honest manual fallback, appropriate focus and editable address. Actual sample-only flow tested; real map/geocoder/GPS correctness and native IME not certified. Real Aadhaar and payment data are not collected in review. |
| 5 Trading | Preserve numeric input; reject decimals/out-of-bounds; exact unit/stock minimum; no invented competitor ranking/verification badge or phone. Grower stock ready/reserved split. Exact acceptance terms and replay protection verified against the local iframe bridge, not an authoritative backend. Buyer drawer offers context restored after verification and reward. Both workspace switch shares one profile and keeps separate Buyer notification read state. |
| 6 Profile and finances | Reduced duplicate settings, visible business/identity entry, masked sample phone with no false verification, confirmed wallet/membership priority, no invented recharge/payment transaction. Approved foil/flip assets retained. Benefit flip may be retargeted; physical/native performance NV. |
| 7 Rewards | Post-login business **and** identity success only, visible Open/Save and skip, reduced-motion direct reveal, bounded fallback, interruption cleanup, original cube/foil artwork, 1.15× playback preserved. Actual browser-rendered 320×568 native-payload card measured 268×167.5px vs 148.65px before. Normal physical-device timing is not verified. |
| 8 Evidence and validation | Exact dependency install, typecheck/lint/exports, integrated browser scenarios, isolated real viewport tests, bridge and domain regressions, safe review artifact sample-only login+map/photo controls. Added tests to existing protected feature/staging/release process; hosted GitHub CI/new APK has not been run for this unpushed branch. |

## Evidence-backed scoped score change (not a new app-wide score)
| Slice | Baseline → revised | Evidence |
|---|---:|---|
| Auth compact layout EN/TA/HI | 5/4/5 → 8/8/8 | CTA, heading and inline error visible at 320×568. |
| Buyer offer visual/interaction | 4–5 → 8 | 34→48px controls, Tamil missing glyphs eliminated, 12/12 viewport/locale paths. |
| Grower add-produce layout | 4→8 | 18/108 baseline overflow observations → zero of 108 after. |
| Grower small-lot numeric validation | 4→8 | 12/12 local actual synthetic paths; exact whole quantity. |
| Grower local bridge integrity | 3→7 | Stale rate, wrong unit and missing terms rejected; ₹27×50 recorded once, replay no duplicate. |
| Profile layout and interaction | 4–5→8 | 24/24 targeted shared/standalone mobile viewport paths; read-only phone and unavailable payments truthful. |
| Reward, Hindi reduced-motion comparable state | 6.53→7.93 | Scoped 15-category screenshot/source/interaction assessment, performance excluded. |

No revised overall 9/10 is asserted: the full 71-state/16-category Phase 0–1 matrix was not independently resurveyed for every cell on final integration. Untested areas stay NV rather than being scored as passed.

## Test evidence and boundaries
- Final integrated fixture: 6/6 EN/TA/HI × Buyer/Grower authentication, phone, keyboard, wrong OTP, sample verification, gift and voucher flip with no external writes.
- Independent integrated fixture: 24/24 notification viewport checks, 24/24 dashboard viewport checks, and actual local iframe current-terms/replay/redaction test. 48 screenshots.
- Active Both mode: 3/3 at 320×568 EN, 390×844 TA and 430×932 HI, checked radio semantics, shared synthetic profile name and masked phone, Buyer unread state retained, role remains Both.
- Exact optimized Site artifact: blocked non-sample number; wrong and correct sample OTP; no map search/GPS; manual fallback reachable; 48px Grower notification close; sample images only (no file input); zero external writes, requests or page errors. Direct Tamil Grower one-time notice visible/dismissible and 48px target checked.
- Component evidence: 12/12 Buyer marketplace combinations, deep EN320 journey; 108/108 Grower capture geometries and 12/12 small-lot workflows; 24/24 profile paths; actual browser-payload reward geometry and reduced-motion tests. Independent agent captures may precede final narrowly scoped integration fixes.
- Exact main lock installed. Final integrated mobile TypeScript, ESLint (0 errors; one pre-existing mascot-tool warning), Grower typecheck/build and dev/optimized Expo export passed. Domain/billing, profile, phone, registration, server and release-policy suites passed; legacy browser launch/short software renderer and outdated test-label attempts were logged and corrected or reported as not verified.
- No new application package or lockfile dependencies. No public GitHub push/force push, production deployment, live identity/payment, external contact, actual user photo upload or paid service.

## Outstanding release decisions
Physical Android/iOS and 60Hz/device RAM/thermal/battery profiling; signed APK build on this revision; independent native screen-reader/large text and full WCAG audit; native-speaker copy and some untranslated unit/source labels; authoritative server authentication, identity/payment, durable trade/stock and finance ledger/contact policy; map/geocoder production provider and quota verification; production delete-account service and release-approved theme variants. Review fixtures and locally stored sample entitlements are not proof of any live service.

## Skills and architecture register
- Existing Harvest Ledger `docs/DESIGN.md` and `docs/design-system.json` remain authoritative. Added semantic runtime alias checks and locally bundled equivalent fonts, not competing systems.
- UI/UX Pro Max (layout, touch, validation, typography, accessibility), Emil Design Engineering (purposeful motion, interruption, response), existing Vercel RN/Web and Expo conventions (local renderer, reduced motion, keyboard, typed contracts), Playwright for actual local browser verification. No wholesale installs.
- Original React Native/Expo + separate Vite Grower app and existing Reanimated/Lottie/Three.js preserved. No Gorhom/Skia/FlashList adoption without measured need. Font compression uses generated WOFF2 derivatives from approved TTF; no new app dependency.
- API/server architecture unchanged. Local bridge intentionally fail-closed for ambiguous operations and does not claim live reconciliation.
- Review-only reproducible scripts: `scripts/web-review/prepare.py`, `stage.py`, `standalone-notice.html`. They require an isolated archive and sample-only transform; never apply to production checkout.
