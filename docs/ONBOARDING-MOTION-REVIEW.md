# Onboarding dialogue and feedback polish

## Design basis

The existing Harvest Ledger design in `DESIGN.md` remains authoritative: forest/ivory tokens, approved apple mascot, native-script fonts, one action, visible field labels and real verification states. The Plane UI/UX Principles & Motion playbook (91 concepts) and Motion inspiration & mobile animation collection were consulted: dynamic viewport, visible feedback, interruptibility, progressive disclosure, clear touch targets, and reduced motion. UI/UX Pro Max and Emil design-engineering principles were applied: simplify before decorating, animate transform/opacity, and avoid animation restarts on keyboard interaction. We used the app's already-installed React Native Reanimated runtime (rather than copying a web-only animation component or adding a dependency); no third-party source is copied.

## Scope

- The reported Tamil Android-browser capture showed the phone caption retyping after the soft keyboard closed. The old effect depended on compact viewport state and explicitly cleared text when transitioning back to normal layout. Now one keyed semantic caption completes at most once during that route instance. Compact viewport, loss of screen focus and reduced motion can finish (never restart) the caption; real language or choice changes create a new caption. No app data or verification behavior is inferred from the recording.
- Language changes replay the approved speaking (mouth-animated) Lottie segment, not the generic selection cue. Caption reveal is bounded to the same approximately 1.33-second clip. All revealed characters are grapheme-safe, with immediate fallback where unsupported.
- Shorter English/Tamil/Hindi language, trade, phone and OTP instructions. Reserve a compact common localized caption envelope across language, trading, phone and OTP, keeping the guide geometry stable and real input labels visible. Empty, untouched mobile fields do not show validation solely because the keyboard closes. Error feedback is still visible for invalid input.
- Incorrect OTP: preserved digits, clear inline error and a brief 3dp nudge of decorative slots; actual input stays stationary. Verified OTP: inline label on light green, subtle 240ms fade and scale, then existing automatic transition after 620ms. No fullscreen tick, cross, pop-up or sound. Reduced motion presents these same outcomes without displacement or scale. No new real SMS, identity, payment, or contact integration.

## Verification

`mobile/tests/onboarding-polish.mjs` exercises actual app UI at 320, 390 and 412 CSS pixels; language switches, caption visibility before/after repeated simulated keyboard resize and blur, incorrect code correction, success feedback and market navigation with synthetic fixture `9000000005` / `024681`. The web test does not substitute for real Android keyboard testing.

### Executed results (24 December 2026)

- Mobile TypeScript and ESLint for all changed TypeScript files: passed.
- Existing billing/trading domain: 12/12 passed; existing post-login dual verification and bid/voucher journey: passed.
- Expo development-only web export: passed, with final locale copy and OTP animation marker confirmed in its JS. Synthetic fixture only.
- Actual headless Chromium, offline-intercepted exact export: English 390×844 and Tamil 320×680 passed real animated SVG sampling during the grapheme reveal after language switches, nine total keyboard focus/resize/blur cycles across all three locales without any caption replay, real incorrect OTP slot movement with editable digits preserved, verified-label scale/opacity motion, and automatic marketplace navigation. Hindi 412×844 passed the same flow with reduced motion enabled and static confirmation/rejection. Zero uncaught page errors; expected development-only HMR WebSocket connection warnings.
- Captures show shorter phone/OTP captions and readable localized statuses. At the 320px Tamil incorrect-code result, the long localized error and resend text can push Verify beneath the initial viewport; it remains accessible via scroll and was tapped in the test. The transient Tamil success label and motion were verified through DOM samples, while its subsequent screenshot captured the marketplace after automatic navigation. Do not characterize that screenshot as an OTP success screen.
- Test viewport resizing simulates the soft keyboard; physical Android input-method behavior and production identity services are not verified by these browser checks.

### Follow-up: complete phone and OTP regression gate

The approved design requires a fixed +91 prefix, one actual field, ten normalized digits shown 5+5, formatted paste and valid Indian numbers only. The previous broad auth failure (raw `9000000001` presented instead of `90000 00001`) was reproducible. The implementation now keeps canonical digits in draft state and formats the real display, translates selection to the grouped input caret, skips the separator when deleting, handles localized/Indian-prefixed pastes, and never silently drops the last digit when adding a digit to an already full number. Unsupported country prefixes remain invalid. The stored normalized number, not display spacing, is passed to verification.

OTP pastes now normalize locale digits and harmless separators but retain an overflow sentinel digit so 7-digit input remains invalid with localized inline length feedback; the Verify gate still requires exactly six digits. Existing occupied-slot correction and blank-slot behavior remain intact.

The broad auth suite proceeded through English verification and revealed a genuinely stale destination assertion: the app lands at its approved tabbed buyer Home dashboard, which no longer has a standalone Marketplace heading. The assertion now checks the real /market route, rendered interactive profile control and locale-specific Home/Market navigation text; it does not skip navigation or verification. All existing input and geometry assertions remain.

Verified against the final exported app: broad auth EN 390×844, TA 320×568 and HI 360×800 all pass, including network retry, expiry/resend while keyboard is open, back/change-number persistence, shared guide dimensions, and locale-specific dashboard. `tests/phone-editor.mjs` and existing `tests/profile-model.mjs` cover pure caret/format/OTP rules. Expanded localized browser test additionally performs actual keyboard Backspace/Delete at the space boundary, middle digit replacement, full number insertion rejection, and overlong OTP refusal, in addition to the previously verified motion and repeated keyboard cycles.
