# Fresh Harvest pre-login prototype

Isolated design branch only. The verified Android client review and protected staging remain unchanged.

## Earlier prototype (superseded motion direction)
The section below records the preceding revision for traceability, not the currently mounted motion design.

### Visual implementation
- Combined the approved Market Fresh lime/forest and Harvest Pop warm cream/mango direction, scoped to pre-login tokens. Existing brand wordmark, localized Manrope/Noto fonts, role icons and approved Welcome Lottie are retained. Shared button, progress, layout and choice components opt into the new presentation; post-login defaults are unchanged.
- Original `harvest-fields.svg` illustration and native-compatible WebP show a warm sun, layered hills, farm architecture, crops and foreground foliage. The three owner-approved transparent mascot poses are bounded 420×420 WebPs for phone entry, OTP shield and confirmed state. Existing mascot geometry, approved animation payload, and post-login assets are not edited.
- Phone/form input, OTP six-cell accessible single-input semantics, change and resend, wrong-code feedback, keyboard viewport, registration state and Buyer/Grower/Both routing retain the existing authentication logic. The pose changes only when real UI input/pending/verified state changes. Confirmation is never staged on a timer; the established verified-only return to marketplace is retained.
- Motion: approved closed 4.4-second Welcome loop remains intact; independent leaves use bounded eased reversals, stop when unfocused/background, and are static under reduced motion. Real focus/pending state causes a brief 160ms pose response; confirmed art uses a 220ms easing. Keyboard-critical content stays immediately interactive and art yields space to the keyboard. No new animation library.
- Source-inspired original illustration and approved pose assets add approximately 124 KiB combined WebP (plus source vector). No live services or new paid dependencies.

### Actual validation of earlier prototype
Runtime source `3ae8bdb08f153c531337da3d522f7a34900678cc` was exported into a private temporary static review with all live capability switches disabled. Scope is browser actual-render verification, not a physical Android installation. Source TypeScript passed and the original idle contract tests passed 2/2.

`mobile/tests/prelogin-fresh.mjs` passed the real user entry through Welcome → language → role → phone → OTP rejection and confirmed synthetic verification → the appropriate role destination:
- English 320×568 Buyer.
- Tamil 390×844 Grower.
- Hindi 430×932 Both.
- Simulated compact keyboard viewport retained focus/input, hid nonessential artwork, and maintained the action region. The reduced-motion contexts had static artwork and no animation player. Network interception verified zero external requests and writes, zero page errors.
- Real rendered normal-motion 390px Welcome: 579 geometry samples over 11 seconds, 10.04px movement range, three neutral returns, 0.62px maximum dense adjacent step; 270 distinct foliage transforms. Real phone focus visibly changed the pose transform.

- The deep OTP editing regression also passed 4/4 (EN 390×844, TA 320×568, HI 360×800, EN 844×390 landscape): single hidden input semantics, active 2px focus outline even after rejection, middle-character replacement/deletion, localized paste, overlength rejection, browser autofill-style insertion, compact keyboard visibility and actual corrected verification. Public fixture keeps autocomplete off; default developer test retains existing one-time-code behavior. No external calls or writes.

Actual browser capture evidence is retained privately. The preceding native review APK and public URL are unchanged. Physical-device keyboard, accessibility and performance, native APK compilation of this concept, and user visual approval of the new live prototype remain outstanding. Existing older visual snapshot assumptions (old auth guidance dimensions and Lottie-only phone/OTP cues) need reconciliation with the intentionally changed presentation before any production/staging integration.


## Current owner-requested fixed-art direction

The mascot is fixed in Welcome and every step; approved state-specific images change only with the actual phone, OTP and verified states. The original approved image and Lottie asset remain unmodified in the repository; the idle Lottie is no longer mounted by the Fresh welcome/choice screens. The character is not generically moved up and down, scaled, rotated or transformed.

The original new farm illustration has five authored layers (source SVG and native-compatible WebP, approximately 77 KiB total compressed assets): the warm sky, detailed crop rows and orchard base; drifting cloud and bird layer; slow sun-glow breathing; subtle crop light; and rooted swaying foreground leaves. Each motion has an independent continuous periodic phase. Scene movement pauses at its current position during input focus, real pending authentication, backgrounding or loss of focus. Reduced motion is static. Forward and Back navigation animate only the card/body with restrained opposite horizontal arrivals, never the mascot; typing or locale selection does not replay the step transition. No artificial OTP delay, new network permission, animation dependency or live service was added.

### Current runtime verification
- Private static browser export from runtime source `ab2f984b5dfd07e48bb7eaf0af76d08fe3b31216`; subsequent test-only change waits for the existing intro overlay to fully hand off before sampling the scene. TypeScript passed; original approved welcome asset contract 2/2 passed.
- Actual rendered 320px English Buyer, 390px Tamil Grower, and 430px Hindi Both completed onboarding, incorrect and corrected synthetic OTP, keyboard handling, and verified role navigation. Reduced-motion contexts remained static; zero external requests, writes or page errors.
- Actual 390px normal-motion Welcome, 947 samples over 16 seconds: all four mascot geometry ranges were 0 px; cloud translation range 16 px; sun opacity range 0.36; crop light translation range 4.40 px; maximum dense adjacent cloud step 0.328 px; independent foreground leaves produced 767 and 766 unique transforms. Forward/Back directional sign and input-focus freeze checks passed.
- Captured actual 313-frame browser screencast and six-screen comparison, retained privately; no fabricated animation frames or external service.
- Only the isolated design branch changed. This concept's physical Android installation, performance, native keyboard and accessibility remain unverified; existing staging, signed APK and published review are not replaced.
