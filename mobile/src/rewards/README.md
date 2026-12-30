# Registration voucher

The mobile frontend's verified registration flow presents one seller-contact voucher only after confirmed new registration, authenticated marketplace entry, business review and identity confirmation. Signing in, saving business details or passing business verification alone never create a voucher. Business approval and a submitted, eligible bid are required before redemption.

The gift reuses the approved 3D choreography over the marketplace. Collecting the voucher saves the presentation to Profile without spending it. The same foil card is shown there directly, in color before use and monochrome afterward. There is no Rewards section.

Development authentication and entitlement state are local fixtures. In a live system, the server must decide whether a registration is new, issue the entitlement idempotently, restore it for returning accounts, and redeem it atomically against an eligible bid. The client must not infer eligibility from the entry route or from local storage.


## Unlock contact and the tear ticket

`Unlock contact` on an accepted deal chooses one way to open the contact: active
membership, then the one-time ticket, then 25 coins; otherwise it leads to
verification or the plans. With a ticket, `TearTicketSheet` rises from the
bottom. The ticket is spent at the moment the stub tears free, never earlier:
letting go before that heals the perforation. "Tear it for me", TalkBack
activation and reduced motion reach the same result without a drag.
`tear-physics.ts` is pure and covered by `tests/tear-ticket.mjs`. The opened
contact is a labelled sample, held in memory only. A live system must redeem
the ticket and release the real contact on the server.

The membership envelope opens on the same blurred screen as the gift box, then
fades so the card is left alone. It is four layers in `assets/rewards/envelope-*.webp`:
`CHROMIUM_PATH=/path/to/chromium node tools/reward/export-envelope.mjs`.

`Celebration.tsx` adds the glow, glitter stars and headline to both scenes. It is
decorative: it takes no touches and adds no waiting. Reduced motion shows still
stars and no burst. Its art comes from `tools/reward/export-sparkles.mjs`.

## Coins

Buying coins plays `billing/WalletCelebration.tsx`: coins drop into a glass jar,
the lid closes and the count ends on the exact confirmed credit. It waits for a
tap. Spending 25 coins on a contact plays `CoinUnlock.tsx`: the coins are already
spent and the contact already open, so skipping changes nothing.

Both are Lottie files in `assets/rewards/lottie`, written by
`node tools/reward/export-coins.mjs` (there is one jar for each top-up size, and
the coins' falls come from a small physics run). Their markers say when the jar
is full, the lid closed or the lock open; `coin-lottie.ts` reads them.

## Phone review animation

The static review build may set both `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1` and
`EXPO_PUBLIC_SWABHIMAAN_REWARD_PRESENTATION_PREVIEW=1` to automatically show a
presentation-only gift on the first authenticated **new** registration. The
public review transformation allows only the non-personal sample phone. The
Profile replay control is available only when preview authentication is on.
Replay and collection of a preview do not create a voucher, change an earned
or used voucher, or mark notifications as read. Returning sign-ins can replay
from Profile, but never automatically receive another registration gift.
The real grant remains behind the separate business + identity gate.

For GPU-capable devices the existing procedural Three.js scene remains the
primary renderer. The low-power fallback now plays 48 transparent,
pre-rendered frames of the **same** approved geometry and ribbon/lid
choreography at 1.15×, then hands off to the localized, readable voucher UI.
It is an 8×6, 2048×1536 WebP sprite decoded once (12 MiB RGBA maximum;
about 375 KiB encoded), not a runtime 3D canvas or invented CSS package.
Reduced-motion mode and an explicit Skip still render the accessible ticket
immediately.

Reproduce the static asset using the pinned project Three.js and Vite,
Chromium software WebGL, and Pillow from a local tool environment (no network):
```sh
GIFT_FRAME_DIR=/tmp/swabhimaan-rendered-gift CHROMIUM_PATH=/path/to/chromium node tools/reward/render-fallback.mjs
GIFT_SIZE=680 GIFT_FRAMES=1 GIFT_FRAME_DIR=/tmp/swabhimaan-rendered-rest CHROMIUM_PATH=/path/to/chromium node tools/reward/render-fallback.mjs
GIFT_REST_FRAME=/tmp/swabhimaan-rendered-rest/frame-00.png GIFT_FRAME_DIR=/tmp/swabhimaan-rendered-gift python tools/reward/pack-fallback.py
REWARD_VITE=../grower/node_modules/vite/dist/node/index.js node tools/reward/build-native.mjs
```
Actual static pixels on low-power browsers are animation frames, not claimed
native GPU performance. If decoding fails, the original approved sealed art
and accessible ticket remain the last-resort route.
