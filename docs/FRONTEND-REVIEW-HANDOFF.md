# SWABHIMAAN technical handoff — frontend review

## Current state · 2027-01-01

Read this first. The sections below describe the earlier review at PR #39 and are kept as history.

- `staging` is at `8a94b5e` (PR #72) and is ahead of `main` (PR #65).
- Colours and sizes come from `mobile/src/ui/tokens.ts` (forest, lime, mango, cream). The Harvest Ledger language named below no longer applies.
- PR #73 (draft) redesigns the Market and the Buyer, Grower and Both home pages. It is not merged.
- Privacy rule: before a deal, never show a grower's or buyer's name, place, address or phone. Only a rating and a blurred placeholder card.
- Red on staging: Trivy (21 high alerts in `node-forge`, `tar`, `ws`) and several older browser suites.
- Not tested: a real Android phone, TalkBack, very large text, native Tamil and Hindi reading. Ratings have no backend yet.

Status: **frontend review, not a production billing or trading release**. The reviewed Android candidate was validated and merged to protected staging at `443346a87b6460a8731bfce74c55e38ad78cc202` (PR #39); it is not a production deployment or main-branch release. Build provenance is the exact source revision plus the generated review metadata and asset checksum manifest. Do not present an unmerged review as deployed production software.

## Architecture and design

- Buyer and onboarding: Expo Router + React Native (Android and web). Grower: the existing React/Vite surface, reused in the mobile shell. Shared design tokens, Manrope and script-appropriate Noto Sans, and approved Harvest Ledger design language.
- The approved pricing drawer retains exactly two choices: monthly membership first, wallet second. The cards are existing mounted components, not redesigned profile foil cards. Review, wallet, payment outcomes and membership gift use the established sheet/navigation patterns; preserve reduced-motion support and localization in English, Tamil and Hindi.
- Material Design 3 and Astryx may be consulted as design-system/pattern references only; they are not claimed as imported runtime dependencies or automatically applied redesigns. Harvest Ledger is the source of truth: [design](DESIGN.md), [token manifest](design-system.json), [Settings readiness](../mobile/docs/SETTINGS-RELEASE.md).
- Preserve native-safe layout, real focus semantics, touch targets, safe areas, Back behavior, object constancy and accessible alternatives to gestures.

## Frontend feature and production boundary

The isolated web and Android reviews are explicitly synthetic and use a local, session-scoped review ledger. Successful synthetic outcomes update that ledger and the local membership view; failed, cancelled and pending outcomes do not grant anything. Sample contact use spends only synthetic credits, never reveals a real number, and does not submit a trade. The gift uses the existing gift media and branded profile card treatment; reduced-motion skips movement while preserving the card and Save action.

The source's synthetic marker defaults off. Only the isolated fresh static review archive or protected Android review-package transformation may enable it. Normal release source retains the marker off. There is no live payment gateway or durable real ledger. Live SMS, merchant onboarding, identity verification, payments, marketplace actions, live geocoding and contacts are disabled for the isolated web review. No real payment credentials, phone numbers or verification documents should be requested by the review. Public copy must distinguish synthetic payment events from real entitlements. Sign-out clears synthetic account/session benefits.

## Reproducible review build

Use lockfiles and the repository-approved dependency compatibility hooks. Create a **fresh git archive**, not a mutable checkout, from the exact approved review source. Run the web review prepare script only there, build the Grower surface with its package's production build, and export the Expo mobile web surface (clear Metro cache when moving across worktrees). Run the existing staging script with the exact source SHA, then verify the emitted release metadata and SHA-256 asset list. Deploy only the staged static directory after separate approval; never embed the review transformation or checkout fixture in a production build. See [Android review release procedure](ANDROID-REVIEW-RELEASE.md) for protected CI, signing and emulator gates.

The source/review manifest must show all live capability switches disabled. Evidence for tests should be archived privately and contain only synthetic data. Keep fixture access data, personal details, client-owned credentials, provider tokens, production connection strings and private evidence out of public GitHub documentation.

## Auth, business verification and maps

Phone OTP and business verification are separate. Real access requires an authoritative authentication service, OTP delivery/provider decision, session and rate limit policy, replay protection, server verification and account recovery; UI/format validation proves none of those. For business verification, keep currently approved scope (fictional review identity only; never solicit a real Aadhaar number or personal verification document); determine the appropriate consent, verification methods, business records and provider contract with the client before enabling. Do not persist raw verification credentials in the client.

Both the static web and isolated Android review use bundled low-resolution regional map data with local town search. It supports mouse/touch selection, pan, +/- and pinch zoom and keyboard arrows. Zoom alone does not select a point. Explicit center selection counts as a selection. Confirming a point opens genuine manually entered address fields when street/PIN details are unknown. The pin must be preserved or explicitly adjusted/cleared; no fabricated street, reverse geocode, GPS or postal code. Google Maps Android SDK, live reverse geocoding and GPS are not configured; they require separate approved credentials, package/signing restrictions, provider quota, attribution and device-permission decisions. See [Android client review](../mobile/docs/ANDROID-CLIENT-REVIEW.md). MapLibre rendering is not evidence of a provisioned live tile/geocoding service; verify tile source, provider license, API limits, real address lookup and native location permissions before enabling.

## Billing and entitlements

See [billing contract](../mobile/docs/BILLING-INTEGRATION.md). Product commercial values, allowable credit packs, taxation, maximum/minimum limits, membership validity/renewal, included contact allowances, refund rules and legally approved terms require versioned authoritative policy. The contact ledger is a non-withdrawable, non-transferable product-credit concept; do not imply regulated cash-wallet functionality without legal/payment-provider review.

A production payment adapter must obtain a server quote and unique idempotent order. Only authoritative server/provider verification may grant or remove entitlement. Integrate server-validated webhook authentication, monotonic reconciliation, duplicate/late callback handling, persistent unresolved-order recovery, safe retry and transaction ledger consistency. Client callbacks, cancelled UPI screen or payment SDK return are not proof of status. Cashfree is a candidate only if approved; verify the current supported React Native SDK, sandbox, merchant onboarding and webhook validation. Keep secrets server-side. Do not connect a gateway or deploy production billing as part of this frontend review. Provider selection and commercial approvals are open.

## Deployment dependencies

- Existing agreed hosting/DB architecture is not changed; preserve Google Cloud Run and the existing database. No real Cloud Run deployment or migrations are authorized by this review.
- Client/owner decisions: production domain, backend access, merchant verification/payment provider, legal and privacy copy, commercial terms, OTP service, map quotas, account recovery, real contact and trade authorization, support workflow.
- Engineering: provider adapters, authenticated data and transaction endpoints, server-side entitlements, immutable ledger, atomic updates, idempotency and reconciliation tests; safe rollout/signing and rollback plan. Production release remains gated.

## Verification and limitations

- Exact PR #39 [CI run 51994128564](https://github.com/Jxck007/SWABHIMAAN/actions/runs/51994128564) passed policy, full regression, security, native build/signature and emulator gates. The Android review wallet and local map/address path were verified on an emulator, not a physical device. Source fingerprint and test evidence remain bound to that review run.
- Browser QA included the local wallet/recharge flow, all six bundled produce images across 320/390/430px, and actual two-pointer pan/pinch/zoom and center selection for the bundled regional map in EN/TA/HI. At 320px Tamil, the pricing CTA wraps to a taller control; both actions remain usable. Continue compact and desktop visual refinement and check normal/reduced motion, pending/cancel/failure, gift redemption and duplicate protection.
- Remaining device/provider work: Android physical devices (including older supported devices), keyboard, Back/gestures, TalkBack/dynamic font scaling, app background/termination/deep-link/UPI behavior, provider sandbox and delayed/duplicate webhook reconciliation, authoritative membership/credit and real address accuracy, localization native-speaker review. Do not claim verification from a simulated payment or browser viewport.
