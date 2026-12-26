# SWABHIMAAN — next-generation design exploration
Status: user approved directions 01 and 02 as inspiration on 27 Dec 2026 IST. Refine a combined visual system on this isolated branch; no production rollout approved.
Baseline frozen at protected staging `dbab5390741a099dff1dbbf3ab485ad3762d5945` (runtime PR39); previous review link and APK unchanged.

## Product intent
India farm-to-business marketplace, not grocery delivery. Draw inspiration from quick-commerce visual energy (fresh photography, sharp typography, appealing editorial seasonal banners, elegant microinteractions), but keep SWABHIMAAN's approved brand, mascot, gold Crown Octagon token, and buyer/grower trading model distinct. Same common dashboard component geometry, typography, placement and semantics for both roles; vary only role-specific cards. Preserve user-entered data, wallet and verified release behaviors.

## Concept round 1
1. Market Fresh — bright lime, forest green, off-white, photo-first banners.
2. Harvest Pop (initial recommendation) — mango amber, pine, warm neutral, original illustrated farmland and photography.
3. Farm to Trade — deep emerald, mint, lavender accent, denser market signal panel.
Mockups are visual hypotheses, not specifications or live app screenshots. Do not replace approved logo, actual location, or real market values from generated mockups; do not copy grocery competitors' branding. Keep search plus one filter; categories belong in a deliberate browse section, not duplicate filter chips.

## Approved next iteration
Combine 01's fresh lime/forest palette and photo-led market cards with 02's warm mango accent and original harvest illustration. Use lime for primary action, mango for seasonal editorial accents, cream for calm content surfaces, forest for readable text. Maintain identity, exact approved mascot and token. Develop side-by-side Buyer/Grower and wallet concepts next before changing runtime screens; avoid duplicate filters, card clutter or invented market values.

## Phase 1 — approved pre-login redesign
The user approved the welcome, phone number, OTP and confirmation storyboard on 27 Dec IST. Prioritize the whole pre-login flow first, not post-login. Preserve the existing approved apple character, including its yellow hands, green shoes, leaves, body silhouette and original Lottie loop. New expressive pose sheet is derived from the exact existing character. Keep login verification controls accessible and genuine; confirmation only follows actual review authentication state. Buyer/Grower and wallet board is concept-only: actual pricing stays ₹499/month; fixtures in mockups are not business facts.

## Motion lab
- Welcome: one seamless breathing/floating loop; no reset jump, no idle CPU waste, honor reduced-motion.
- OTP: keyboard/focus responsive immediately; six clear inputs, verification state derived from real request, short success check/error shake with inline error, no fake success or blocked controls during motion.
- Trading: quick press feedback (100–160 ms), reversible drawer navigation (180–250 ms), consistent buyer/grower switch, quiet skeletons and interruption-safe transitions.
- Membership: gift box opens once only after confirmed entitlement; reveal card without overlap, tap opens associated Profile card; gold coin remains large and readable.
- Map: preserve tested offline behavior until production SDK credentials verified; no fabricated live geocoding.

## Candidate animation libraries (not dependencies yet)
- [React Native Reanimated](https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/layout-transitions/) for responsive native layout/gesture motion if compatible with the actual React Native version.
- [Rive state machines](https://rive.app/docs/editor/state-machine/state-machine) for interactive mascot expressions and reward states; cap frame rate and benchmark binary/CPU cost.
- [Lottie](https://airbnb.io/lottie/) for short non-interactive vector sequences; assess asset/runtime size and compatibility.
- [Motion for React](https://motion.dev/docs/react-layout-animations) for web review layout transitions where appropriate.
Keep existing native animation primitives when they are enough. Confirm exact framework dependencies before installation and select only one motion engine per interaction surface. No audio by default.

## Gates
User approved the combined 01/02 inspiration; review role-specific refinements before replacing existing runtime UI. Prototype on this separate branch only, using fictional fixtures; no live payment/identity, no production deploy. Then test 320/390/430 widths, physical Android gestures, Tamil/Hindi/English text fit, reduced motion, repeat tap, background/resume, keyboard, 60fps where device permits and APK footprint. Preserve staging/client APK until explicitly approved to replace it.
