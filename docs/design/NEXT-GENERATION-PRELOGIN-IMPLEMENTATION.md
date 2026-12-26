# Fresh Harvest pre-login prototype

Isolated design branch only. The verified Android client review and protected staging remain unchanged.

## Visual implementation
- Combined the approved Market Fresh lime/forest and Harvest Pop warm cream/mango direction, scoped to pre-login tokens. Existing brand wordmark, localized Manrope/Noto fonts, role icons and approved Welcome Lottie are retained. Shared button, progress, layout and choice components opt into the new presentation; post-login defaults are unchanged.
- Original `harvest-fields.svg` illustration and native-compatible WebP show a warm sun, layered hills, farm architecture, crops and foreground foliage. The three owner-approved transparent mascot poses are bounded 420×420 WebPs for phone entry, OTP shield and confirmed state. Existing mascot geometry, approved animation payload, and post-login assets are not edited.
- Phone/form input, OTP six-cell accessible single-input semantics, change and resend, wrong-code feedback, keyboard viewport, registration state and Buyer/Grower/Both routing retain the existing authentication logic. The pose changes only when real UI input/pending/verified state changes. Confirmation is never staged on a timer; the established verified-only return to marketplace is retained.
- Motion: approved closed 4.4-second Welcome loop remains intact; independent leaves use bounded eased reversals, stop when unfocused/background, and are static under reduced motion. Real focus/pending state causes a brief 160ms pose response; confirmed art uses a 220ms easing. Keyboard-critical content stays immediately interactive and art yields space to the keyboard. No new animation library.
- Source-inspired original illustration and approved pose assets add approximately 124 KiB combined WebP (plus source vector). No live services or new paid dependencies.

## Actual validation
Runtime source `f0adc2bad825e5132f38ba013d7fe46b04d514e6` was exported into a private temporary static review with all live capability switches disabled. Scope is browser actual-render verification, not a physical Android installation. Source TypeScript passed and the original idle contract tests passed 2/2.

`mobile/tests/prelogin-fresh.mjs` passed the real user entry through Welcome → language → role → phone → OTP rejection and confirmed synthetic verification → the appropriate role destination:
- English 320×568 Buyer.
- Tamil 390×844 Grower.
- Hindi 430×932 Both.
- Simulated compact keyboard viewport retained focus/input, hid nonessential artwork, and maintained the action region. The reduced-motion contexts had static artwork and no animation player. Network interception verified zero external requests and writes, zero page errors.
- Real rendered normal-motion 390px Welcome: 497 geometry samples over 11 seconds, 10.04px movement range, three neutral returns, 0.52px maximum dense adjacent step; 289 distinct foliage transforms. Real phone focus visibly changed the pose transform.

Actual browser capture evidence is retained privately. The preceding native review APK and public URL are unchanged. Physical-device keyboard, accessibility and performance, native APK compilation of this concept, and user visual approval of the new live prototype remain outstanding. Existing older visual snapshot assumptions (old auth guidance dimensions and Lottie-only phone/OTP cues) need reconciliation with the intentionally changed presentation before any production/staging integration.
