---
version: alpha
name: SWABHIMAAN · Harvest Ledger
description: Mobile agricultural trading. Forest green marks actions, warm ivory and dark ink are readable
  outdoors, and foil is reserved for registration and entitlement cards.
colors:
  canvas: '#F8F8F3'
  surface: '#FFFFFF'
  text: '#17251E'
  secondary: '#526158'
  primary: '#18543C'
  onPrimary: '#FFFFFF'
  primarySoft: '#E5F0E8'
  danger: '#9D2F26'
  dangerSoft: '#F8E9E6'
  accent: '#EBC36B'
  border: '#DCE3DB'
  controlBorder: '#77867B'
  focus: '#24558A'
  pendingText: '#684B0B'
  pendingSurface: '#F8EDD3'
  membershipBase: '#0D3124'
  membershipRim: '#8B7545'
  expiredBase: '#333333'
  expiredRim: '#777777'
  walletBase: '#0E2930'
  walletRim: '#5B8C86'
typography:
  display:
    fontFamily: Manrope
    fontWeight: 700
    fontSize: 36
    lineHeight: 44
    letterSpacing: -0.72
  headline:
    fontFamily: Manrope
    fontWeight: 700
    fontSize: 28
    lineHeight: 36
    letterSpacing: 0
  body:
    fontFamily: Noto Sans
    fontWeight: 400
    fontSize: 16
    lineHeight: 24
    letterSpacing: 0
  action:
    fontFamily: Noto Sans
    fontWeight: 600
    fontSize: 16
    lineHeight: 24
    letterSpacing: 0
  caption:
    fontFamily: Noto Sans
    fontWeight: 400
    fontSize: 13
    lineHeight: 20
    letterSpacing: 0
  settings-title:
    fontFamily: Noto Sans
    fontWeight: 600
    fontSize: 22
    lineHeight: 30
    letterSpacing: 0
  settings-group:
    fontFamily: Noto Sans
    fontWeight: 600
    fontSize: 18
    lineHeight: 26
    letterSpacing: 0
  row-subtitle:
    fontFamily: Noto Sans
    fontWeight: 400
    fontSize: 14
    lineHeight: 21
    letterSpacing: 0
  sheet-title:
    fontFamily: Manrope
    fontWeight: 700
    fontSize: 21
    lineHeight: 29
    letterSpacing: 0
  wallet-balance:
    fontFamily: Manrope
    fontWeight: 700
    fontSize: 34
    lineHeight: 43
    letterSpacing: 0
rounded:
  control: 12
  panel: 16
  pill: 999
spacing:
  xs: 4
  sm: 8
  md: 12
  base: 16
  lg: 20
  xl: 24
  xxl: 32
  section: 40
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.onPrimary}'
    typography: '{typography.action}'
    rounded: '{rounded.control}'
    padding: '{spacing.base}'
  button-secondary:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.primary}'
    typography: '{typography.action}'
    rounded: '{rounded.control}'
    borderColor: '{colors.controlBorder}'
  field:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.body}'
    rounded: '{rounded.control}'
    borderColor: '{colors.controlBorder}'
    padding: '{spacing.md}'
  otp-slots:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.action}'
    rounded: '{rounded.control}'
    borderColor: '{colors.controlBorder}'
  panel:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.body}'
    rounded: '{rounded.panel}'
    borderColor: '{colors.border}'
    padding: '{spacing.base}'
  settings-row:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.action}'
    rounded: '{rounded.control}'
    padding: '{spacing.md}'
  manage-sheet:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.sheet-title}'
    rounded: '{rounded.panel}'
    padding: '{spacing.base}'
  badge-pending:
    backgroundColor: '{colors.pendingSurface}'
    textColor: '{colors.pendingText}'
    typography: '{typography.caption}'
    rounded: '{rounded.pill}'
  monthly-active:
    backgroundColor: '{colors.membershipBase}'
    textColor: '{colors.onPrimary}'
    typography: '{typography.action}'
    rounded: '{rounded.panel}'
    borderColor: '{colors.membershipRim}'
  monthly-expired:
    backgroundColor: '{colors.expiredBase}'
    textColor: '{colors.onPrimary}'
    typography: '{typography.action}'
    rounded: '{rounded.panel}'
    borderColor: '{colors.expiredRim}'
  wallet-face:
    backgroundColor: '{colors.walletBase}'
    textColor: '{colors.onPrimary}'
    typography: '{typography.action}'
    rounded: '{rounded.panel}'
    borderColor: '{colors.walletRim}'
  voucher-card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.body}'
    rounded: '{rounded.panel}'
    padding: '{spacing.base}'
  lot-card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.body}'
    rounded: '{rounded.panel}'
    borderColor: '{colors.border}'
    padding: '{spacing.base}'
  verification-prompt:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    typography: '{typography.sheet-title}'
    rounded: '{rounded.panel}'
    padding: '{spacing.base}'
  sign-out-confirm:
    backgroundColor: '{colors.danger}'
    textColor: '{colors.onPrimary}'
    typography: '{typography.action}'
    rounded: '{rounded.control}'
---

## Overview

**Design system:** Harvest Ledger · **Platform:** mobile-first Expo / React Native · **Revision:** 14 December 2026
**Purpose:** A design and implementation reference for the agricultural trading app. This file specifies how the product should look and behave; it does not certify a production deployment or a connected service.


Make three things unmistakable: **what is being traded**, **what action is available now**, and **what happened after it was taken**. A grower weighing an offer in sunlight should not have to decode an icon, a badge, or a wall of small gray text.

- **Visual tone:** royal forest green on warm ivory, with dark ink and quiet borders. Use typography, spacing, and legible labels for hierarchy. Save gold and motion for moments that deserve them.
- **Identity:** one expressive apple mascot, with a recognizable silhouette and restrained gestures. It guides onboarding; it does not become an icon in every row or sit beside every action.
- **Work surfaces:** market, trade detail, forms, Settings and history are flat and calm. Foil belongs to the voucher, monthly subscription, and wallet cards only. The registration unboxing is the one rich celebration.
- **Interaction:** one clear primary action per step. Put cost, status, terms and the affected object next to the decision. Use progressive disclosure for secondary detail, never to hide what an action commits.
- **Precedence:** latest owner direction → latest Manage Screens patch → Settings source bundle → older review PDFs and Plane references. Older behavior such as the label “Profile” as the page title, purchase/start dates on the expired card, and extra account/reward routes is superseded.

## Colors

These core values are taken from `src/ui/tokens.ts` in the Settings handoff. Bind semantic roles to these tokens; do not paste hex values throughout screens.

| Role | Value | Guidance |
| --- | --- | --- |
| Canvas / surface | `#F8F8F3` / `#FFFFFF` | Warm page background; white for cards, fields and sheets. |
| Text / secondary | `#17251E` / `#526158` | Primary copy and support text. Keep critical values and errors readable in sunlight. |
| Primary / on-primary / soft | `#18543C` / `#FFFFFF` / `#E5F0E8` | Forest green actions, white on filled green, soft fills for selection and positive context. |
| Border / control border | `#DCE3DB` / `#77867B` | Light separators; stronger outline for a field or interactive boundary that needs to be identifiable. |
| Focus | `#24558A` | Keyboard/assistive focus independent of selection; do not rely on green alone. |
| Danger / danger soft | `#9D2F26` / `#F8E9E6` | Destructive actions and error text/surfaces only, paired with a clear label. |
| Accent | `#EBC36B` | Decorative foil, celebratory highlights. Not small text or the sole status cue on ivory. |
| Pending pair | `#684B0B` on `#F8EDD3` | Current Manage sheet palette. Label “Pending”; do not imply a debit or receipt. |

Foil presets from `BenefitCard`: **membership** `#0D3124` with `#8B7545` rim; **expired** `#333333` with `#777777` rim; **wallet** `#0E2930` with `#5B8C86` rim. Keep grain and highlights behind the safe text area. Each preset needs its own contrast check at the brightest point. Static token checks: ink on canvas **14.94:1**, secondary on canvas **6.14:1**, white on primary **8.85:1**, control outline on white **3.83:1**, and pending text on its soft fill **6.94:1**. These checks do not cover artwork, opacity, or device rendering.

## Typography

| Role | Family | Size / line height |
| --- | --- | --- |
| Display | Manrope 700 | 36 / 44; slight negative tracking in Latin only |
| Headline | Manrope 700 | 28 / 36 |
| Body | Noto Sans 400 | 16 / 24 |
| Action | Noto Sans 600 | 16 / 24 |
| Caption | Noto Sans 400 | 13 / 20; never use for a critical amount or control |
| Settings title / group label | Noto Sans 600 | 22 / 30 and 18 / 26 |
| Settings row subtitle | Locale regular | 14 / 21 |
| Manage sheet title / wallet balance | Manrope 700 where supported | 21 / 29 and 34 / 43 |

- Use bundled Noto Sans Tamil and Noto Sans Devanagari for native-script copy (regular/bold); reserve Manrope for supported Latin headings. Never reduce type or apply Latin casing/tracking just to make a translation fit. Let labels wrap and let the sheet grow.
- Use tabular figures on balances and ledger columns where supported. Format money and dates for the chosen locale. Show an explicit currency and unit on prices, e.g. ₹ per kg, and keep price distinct from quantity. Never format missing amounts as zero.

## Layout

- Spacing in dp: **4, 8, 12, 16, 20, 24, 32, 40**. Typically 16 inside a sheet panel, 24 on onboarding sides, 12 between related controls, 24–32 between groups. Align onboarding to one column, capped at 480 dp when space allows. Do not squeeze critical UI to fit above the fold.
- Corner radii: **12 control**, **16 panel**, **pill** only for badges and compact chips. Use 1 dp outlines before adding shadows. Reserve pronounced depth for the gift and foil cards.
- Primary control height **56 dp**; Settings rows **52 dp minimum**; all interactive targets at least **48 × 48 dp** (expand hit area for small glyphs). Decorative glyphs do not talk to screen readers.
- Use the existing icon family and supplied trade assets. Give the pencil, close, back, and flip affordances an accessible name. Use words alongside symbols wherever the meaning is not universal.



## Elevation

Use the canvas as the lowest plane, panels and sheets as the functional surfaces, and the voucher reveal as deliberate depth. A quiet border is preferable to a shadow on daily work surfaces. Foil highlights are decoration, never state or the only contrast boundary.

## Shapes

Use {rounded.control} for inputs and buttons, {rounded.panel} for surfaces, and {rounded.pill} for badges. Keep rectangular utility surfaces distinct from circular ornaments. Match the subscription and wallet silhouette in both faces.

## Components

### button-primary

**`button-primary`** — One filled action for one decision. Keep visible progress and avoid double submission.

Tokens: backgroundColor {colors.primary}, textColor {colors.onPrimary}, typography {typography.action}, rounded {rounded.control}, padding {spacing.base}. States: default, pressed, focused, disabled, loading.

### button-secondary

**`button-secondary`** — Use for a real alternative such as Cancel rather than adding a second primary action.

Tokens: backgroundColor {colors.surface}, textColor {colors.primary}, typography {typography.action}, rounded {rounded.control}, borderColor {colors.controlBorder}. States: default, pressed, focused, disabled.

### field

**`field`** — Persistent label, visible focus and inline validation. Keep safe user-entered values after an error.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.body}, rounded {rounded.control}, borderColor {colors.controlBorder}, padding {spacing.md}. States: empty, filled, focused, invalid, read-only, disabled.

### otp-slots

**`otp-slots`** — Six visual slots. A single accessible entry should support paste and OS autofill without submitting. Do not shift digits on local deletion.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.action}, rounded {rounded.control}, borderColor {colors.controlBorder}. States: empty, partial, ready, verifying, invalid, expired.

### panel

**`panel`** — Group related information. A decorative divider is not a control outline.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.body}, rounded {rounded.panel}, borderColor {colors.border}, padding {spacing.base}.

### settings-row

**`settings-row`** — 52 dp minimum. Explain the destination in the subtitle. Search exposes the action, not a private value.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.action}, rounded {rounded.control}, padding {spacing.md}. States: default, pressed, focused.

### manage-sheet

**`manage-sheet`** — One task per sheet. Give it a title and labelled Close; hardware Back closes it and focus returns to its trigger.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.sheet-title}, rounded {rounded.panel}, padding {spacing.base}. States: expanded, loading, empty, unavailable.

### badge-pending

**`badge-pending`** — Use only with a known pending state. Do not imply successful payment or verification.

Tokens: backgroundColor {colors.pendingSurface}, textColor {colors.pendingText}, typography {typography.caption}, rounded {rounded.pill}. States: pending.

### monthly-active

**`monthly-active`** — Use the forest/gold ring and one confirmed Expires on date. Show associated wallet benefit copy only if it applies.

Tokens: backgroundColor {colors.membershipBase}, textColor {colors.onPrimary}, typography {typography.action}, rounded {rounded.panel}, borderColor {colors.membershipRim}. States: active.

### monthly-expired

**`monthly-expired`** — Preserve the ring and geometry in gray. One confirmed Expired on date; no active benefits. For never subscribed, show the neutral Trading benefits face without inventing an active plan or balance.

Tokens: backgroundColor {colors.expiredBase}, textColor {colors.onPrimary}, typography {typography.action}, rounded {rounded.panel}, borderColor {colors.expiredRim}. States: expired.

### wallet-face

**`wallet-face`** — Match the subscription face geometry and flip hint. Never use ₹0 as a substitute for unavailable data.

Tokens: backgroundColor {colors.walletBase}, textColor {colors.onPrimary}, typography {typography.action}, rounded {rounded.panel}, borderColor {colors.walletRim}. States: loading, available, unavailable, empty activity.

### voucher-card

**`voucher-card`** — One registration reward shown directly in profile, not a Rewards section. Color unused, grayscale used; label status independently of the color.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.body}, rounded {rounded.panel}, padding {spacing.base}. States: not issued, unused, used.

### lot-card

**`lot-card`** — Put product, quantity, unit, price basis and relevant location first. Extra specs belong on the lot.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.body}, rounded {rounded.panel}, borderColor {colors.border}, padding {spacing.base}. States: loading, available, stale, unavailable.

### verification-prompt

**`verification-prompt`** — Triggers on the first gated bid action, not browsing. Not now returns to the same lot. Completing business verification does not submit a bid.

Tokens: backgroundColor {colors.surface}, textColor {colors.text}, typography {typography.sheet-title}, rounded {rounded.panel}, padding {spacing.base}. States: required, dismissed, pending, approved, rejected.

### sign-out-confirm

**`sign-out-confirm`** — Standalone Sign out entry. Put red Sign out above neutral Cancel; Delete account is not placed anywhere in the current UI.

Tokens: backgroundColor {colors.danger}, textColor {colors.onPrimary}, typography {typography.action}, rounded {rounded.control}. States: open, cancelled, confirmed.

## Screen and flow contracts

### Navigation, marketplace and trade

| Surface | Contract |
| --- | --- |
| App shell | Honor status/nav bars, keep back predictable and restore scroll/filters when returning from detail. Avoid redundant global and page-level navigation. Preserve native font scaling. |
| Marketplace | Browsing is open before business approval. Use a scannable lot list with product, quantity and unit, price basis, and relevant location. Secondary specs and seller information live on detail. Do not unlock contact just by viewing or verifying. |
| Lot detail | Give “Place a bid” one clear home. When verification is required, open a focused prompt with an explanation and “Verify business” / “Not now”. Dismiss returns to the same lot; completing verification never places a bid. |
| Trade feedback | Treat loading, offline, no results, submit pending, success, rejection and stale inventory as distinct. Show actionable error text and preserve input when it is safe. Only display a confirmed bid or wallet change after the service responds. |

The market/lot rules above describe approved gate behavior and recommended detail hierarchy. Do not infer release-ready trading, stock reservation or order flows from a prototype.

### Welcome, language, Phone and OTP

1. **Welcome:** honor the approved first-time introduction and returning treatment. Show a stable wordmark and two understandable entry actions: Get started and Sign in. Do not add a Skip intro button to the current design. Reduced motion, app restore and animation failures must resolve without delay or trapping the user.
2. **Language and trading:** same onboarding shell, same back alignment, stable guide stage. Use 56 dp minimum primary actions, 12 dp between actions, and the established filled primary/outlined secondary pair. Keep actions above the bottom safe area when there is room; put them in scroll flow on short screens. Give English, தமிழ், and हिन्दी native-script labels. Trading offers buyer, grower or both using radio semantics and the approved labels. One choice at a time; the selected treatment includes a visible mark, not just a green tint.
3. **Mascot direction:** speaking on Language, thinking about the choice on Trading, holding/using a phone on Mobile, looking at the code on OTP. Selection changes pose without remounting the guide. Keep the guide stage stable when the keyboard opens. Keep its artwork out of form hit areas and hide it from assistive tech when decorative. Put essential instructions in real text.
4. **Mobile:** fixed +91, one real field, ten normalized digits grouped 5+5 visually, accepting formatted paste. Send is available for the approved format starting 6–9 only. Format validation does not establish ownership or delivery. Keep the mobile and OTP sheets usable when the keyboard is open. WhatsApp-first and SMS fallback are provider goals, not features verified by the frontend.
5. **OTP:** six visual slots; paste/OS autofill fills slots without submitting. Show **Verify** at all times, enabled only for six filled digits. Tapping an occupied slot lets the user replace it. Deleting slot three leaves slot three blank and does not shift the following digits. Wrong code retains entered digits and announces an inline error. Resend uses a visible countdown and reports service errors. Never store OTPs in ordinary app storage or expose details in logs.

### Settings and Manage

**Order:** compact **Settings** header → Search settings → profile identity and masked number → eligible cards → **Manage** → Preferences / permissions / About → standalone Sign out. Do not add a large “Profile” title. Search localized action names and helper words, never account values, business identifiers or mobile digits. Keep private details out of results.

| Row | Suggested subtitle (English) | Interior |
| --- | --- | --- |
| Account | Mobile number and business details | One sheet, separate mobile and business groups. Mask the mobile number, read-only here. Future change-number flow must reverify with a new OTP; do not show a fake control. One pencil icon per editable group; screen-reader label describes the edit. Business details live in Account, no standalone “Review business details” page. |
| Subscription | Plan and payment history | Show the monthly plan status and exactly one date line when a date is verified. Payment history belongs here, separate from wallet transactions. Use a truthful empty state if there is no plan/history. |
| Wallet | Balance and activity | Show a verified balance when enabled, dated transactions or a truthful empty state. When disabled or unavailable, suppress balance and any spend/recharge control. Do not show “₹0” as a stand-in for unavailable data. |
| Preferences | Individual actions, not another Manage block | Language, trading mode, notifications, app permissions and About. Distinguish app preference from OS permission and actual delivery. |

- Use the established expandable sheet. Make title and Close visible and support hardware back; contain focus while open and restore it to the activating row. Expansion buttons and touch dismissal supplement drag, not the other way round.
- A signed-out session exits Settings. **Sign out** is a standalone destructive red-outline button with a confirmation dialog: “Are you sure?”, red **Sign out** above neutral **Cancel**. **Delete account stays out of this UI until placement is decided.** It is not a replacement for any applicable release obligation; handle that separately.
- No duplicate “Manage subscription” or “Manage wallet” elsewhere. Use honest row labels if the sheet is read-only. Do not expose billing, upgrade, cancellation, top-up or renewal actions before they exist and are approved.

### Monthly card, wallet face and one-time voucher

| State | What to display |
| --- | --- |
| Never subscribed | Show the neutral forest-green Trading benefits card with a truthful no-membership state and the corresponding wallet face; no invented balance, plan, dates or voucher. The Subscription row opens the existing empty state. Do not show a yearly/member-years card. |
| Active monthly | Green/gold foil with ring; “Expires on” and the confirmed date. Show active wallet coverage copy only if active and actually applicable. |
| Expired monthly | Same ring, layout, size and geometry, rendered in gray. “Expired on” and the confirmed date only. No active badge, benefits, duplicate dates or wallet coverage claims. |
| Unknown / loading | Reserved space or skeleton if needed; never infer active, expired, balance, or transaction state. |
| Wallet available | Cool foil design, clear balance where appropriate. When both card faces exist, use the same bounds, insets, title baseline, and “Tap to turn” position. If only one face is shown, omit the flip hint. |
| Registration voucher unused / used | One seller-contact voucher following eligible new registration and both required business and identity checks; business approval alone and returning sign-in do not grant one. The public synthetic review may show a post-login animation preview and explicit replay, neither changes the voucher ledger. Show it directly in profile, without a Rewards section. Color when unused, monochrome when used, with meaning available to assistive tech. Saving/collecting is not spending; only use it after the server confirms a qualifying contact unlock attached to a submitted bid. |

The foil is a decorative layer, not the status system. Do not treat the light divider token as the only visible boundary of an input. Keep all statuses available as text or accessible state, and the Manage rows reachable independently of the visible face. Display no fake dates, transactions or names to fill empty space.

### Business verification and location

- Treat “details saved”, “verification pending”, “verified”, and “not confirmed” as separate states. The green verification tick only appears after confirmed business approval. An approved record may require reverification when its relevant details change.
- Use one editable verification form with labelled full name, business name, optional GST and address according to the reviewed implementation. Use field-level validation and a visible summary when submission fails. Do not route people through a duplicated business review page or mark a saved form as verified.
- Use a full-screen map with a fixed center pin, search/result selection, address and PIN above **Confirm pin**. Confirm the resolved address and PIN, not the previous selection. Show manual entry after two lookup failures per the reviewed flow. Retain readable map attribution and preserve values if the user goes back.
- Phone OTP and identity or business verification are different events. The current design exposes **business verification only**. Do not add a personal Aadhaar screen or an Aadhaar OTP action. Any change to the agreed verification policy, or any Cashfree integration, requires a separate provider, consent and scope decision. Never imply a successful check without provider/server evidence.

## Motion and accessibility

| Moment | Motion rule | Reduced-motion rule |
| --- | --- | --- |
| Press / selection | Immediate visual acknowledgment; optional subtle 100–150 ms offset or fill transition. | Change state in place. |
| Sheet / confirmation | 200–280 ms exit/entry target except native OS flows. No bounce on financial or destructive confirmations. | Appear in place with focus placement preserved. |
| Card flip | Existing 360 ms ease-in-out; same geometry front/back, no double-tap-induced intermediate state. | Swap faces immediately; announce visible face. |
| Registration unboxing | One realistic square box with symmetrical faces and believable lid; animate lid reveal, clear the box before lifting the voucher, then brief paper confetti. Keep ticket geometry and top/bottom perforation. The final voucher stays usable if motion fails. | Reveal voucher immediately; no 3D, confetti or delay. |
| Mascot / dialogue | Prefer quiet idle and one purposeful gesture; captions are independent, stable and grapheme-aware. | Static fallback pose and full text immediately. |

- Target WCAG 2.2 AA: 4.5:1 regular text; 3:1 large text and required UI boundaries. Check status pairs, field outlines and foil text over real final colors. Test large type and real TalkBack navigation on Android; check iOS VoiceOver separately if in release scope.
- Never make drag, haptics, color, animation, or sound the only clue. Respect reduced motion and retain retry/back actions. Use unambiguous pressed, disabled, focus, errors and loading states.
- At 320/360/390/430 dp, plus a short viewport, verify keyboard-safe CTA, no clipping, localized text reflow, aligned baselines, sheets scroll independently, and consistent focus restoration. Check high ambient light on a physical phone, not only desktop emulation.
- Keep accented and Indic glyphs readable; do not hard-wrap localized labels or dates. Run English, Tamil and Hindi through every gating flow; native-speaker copy review remains a separate check.

## Implementation and release checks

- Use `src/ui/tokens.ts` and existing components first. Centralize new semantic tokens rather than duplicating hex values. Consult the latest `ProfileExperience`, `BenefitCard`, `AccountSecuritySheet`, `FinancialSheets`, and `manage-sheet-styles` before creating parallel UI.
- Run the existing project checks and browser regressions, including `tests/settings-final.mjs`, `tests/profile-phase-e.mjs`, location review, business verification, and relevant OTP/first-bid suites. Report native exports separately from physical-device tests.
- Keep fixtures development-only. Missing auth/KYC/billing/notifications should surface honest unavailable states, not mock badges in the rendered product. Production build must fail closed if an eligibility or ledger result is missing. Do not submit a second bid when returning from verification.
- Minimum acceptance matrix: first/returning launch × EN/TA/HI; valid/invalid/formatted mobile; OTP paste/wrong/delete-middle/resend; no plan/active/expired with same ring; wallet enabled/disabled/empty; voucher issued/collected/used/returning; unverified/pending/approved/reverification; map success/fallback; sign-out confirm/cancel; interrupted animations and reduced motion.
- Still needs production validation: real authentication and session behavior, provider verification and consent, truthful wallet and membership state, idempotent voucher entitlement and atomic redemption, push and OS permissions, native keyboard/autofill, device performance and full Tamil/Hindi review. Do not claim these passed based on design screenshots or previews.

## Responsive Behavior

| Logical width | Contract |
| --- | --- |
| 320 dp | One scroll column. Wrap subtitles and place actions in normal flow if the keyboard or text scaling reduces space. |
| 360–390 dp | Default native rhythm. Keep the mascot stage stable and controls independently reachable. |
| 430 dp and above | Retain safe areas and maximum onboarding width of 480 dp. Treat tablet and web navigation as separate layouts until reviewed. |

Cover short screens, Android keyboard, system back, and increased font scale independently. The appendix reports earlier web/export coverage; this is not proof of a passing native device run.

## Do’s and Don’ts

- **Do** keep one next action, readable labels next to symbols, and shared layout tokens for front/back card faces.
- **Do** provide actionable loading, empty, retry and unavailable states; retain safe drafts when a request fails.
- **Don’t** add a Rewards tab, years-of-membership card, extra Manage rows, a separate Review business details route, or a Delete account placement.
- **Don’t** let form completion, payment redirect, phone formatting, or a mock fixture masquerade as a verified service response.

### Grower Inventory (grower/src/components/MyStockView.tsx)

1. One lime primary action per card and per sheet; everything else is outlined or text.
2. No stat shows 0 or ₹0 to fill space: hide the row, chip or figure instead.
3. Every status is text plus colour, never colour alone; every bar has a legend.
4. Numbers use tabular figures and Indian grouping; ₹1 lakh and up shows in lakh or crore, with the exact value for screen readers.
5. Touch targets are at least 48 × 48; text is at least 12 px; one heading level per section (page h1, section h2, card h3).
6. Sheets have a handle, a title, a × close, scrim tap and Escape close, and return focus to the opener.
7. Copy is short and plain, and English, Tamil and Hindi say the same thing at the same length.
8. Motion confirms something the grower did (a save, a new lot, a changed total), never loops, and is off under reduced motion.
9. The mascot appears only for the empty inventory and the first lot added, at one size.
10. Every new surface is checked in dark mode.

## Known Gaps

No backend, payment or verification status should be inferred from the frontend. Before a real release, verify:

- Real WhatsApp/SMS OTP and native autofill.
- Provider-backed business verification, consent and reviewer workflow.
- Wallet/subscription ledger, charges and history integration.
- Voucher idempotency and concurrent stock/bid authorization.
- Push, OS permissions and native accessibility/performance.
- Tamil and Hindi native-speaker copy validation.

## Source notes

- Implementation: see the Expo app in `mobile/` and its [settings release notes](../mobile/docs/SETTINGS-RELEASE.md).
- Reference patterns consulted: [Shopify design analysis](https://getdesign.md/shopify/design-md) for distinguishing brand moments from transactional surfaces; [Stripe design analysis](https://getdesign.md/stripe/design-md) for tabular money and clear ledger content. SWABHIMAAN retains its own colors, fonts, layout and behavior.

- Documentation format: [getdesign.md format guide](https://getdesign.md/what-is-design-md). The supplied /News URL did not open during review. The palette, dimensions and behavior describe SWABHIMAAN, not any reference site.
- The YAML uses native units (dp/sp). The companion JSON is a SWABHIMAAN design contract, not an official Stitch import format. Use this Markdown for design intent and the JSON for implementation checks.

### Phone review corrections — v32

- Match the onboarding segmented profile progress in both dashboards; derive each step from actual phone, business and identity confirmation. Hide only when all three complete; Grower host sync carries booleans, not personal details.
- Keep the existing notification inbox on the trading dashboard and one notification preference entry in Profile. Restore the premium entitlement card in empty states. Edit name and local avatar together in one sheet; web review supports user-initiated local photo selection and cropping, strips metadata on re-encode and does not transmit or persist personal pictures.
- Keep one semantically editable OTP field with six decorative slots, invisible native paint and real editable selection; middle-digit replacement/deletion and paste must not show duplicate text.
- Use red only for destructive actions; bid withdrawal and rejection require an explicit reason, with cancel preserving the original state. Inventory saves do not publish listings. Separate kg and box quantities in charts; their sub-bars communicate actual available and reserved stock.
- The public review has synthetic session data, no real contact, payment, identity or trading operations; a hard reload starts the sign-in journey again. It is not evidence of native app session persistence.

## Dark mode

Appearance in Profile follows the device by default and offers Light and Dark overrides. The mobile palettes are defined in `design-system.json`. Dark mode uses near-black neutral surfaces, warm off-white text and sage (`primary`) for links, prices and secondary buttons. Keep lime (`action`) for the main action on a screen and mango for status accents. Use the divider token for separation and the control border token for interactive outlines. Preserve the original colours of artwork, card plates, photos and map tiles. Test text at 4.5:1 and interactive outlines and icons at 3:1. The splash, launch and sign-in screens stay light in every theme because their artwork is light. In dark mode the wordmark is warm off-white with a lime leaf and sits directly on the header, with no box behind it. The header uses the canvas colour so the two blend.
