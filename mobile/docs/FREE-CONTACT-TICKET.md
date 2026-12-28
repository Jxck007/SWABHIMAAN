# First contact ticket

A native port of the [React Bits Tear Ticket](https://reactbits.dev/c/micro/tear-ticket) layout. The photo, paper, punched seam and right-hand barcoded stub make up the entire unlock surface; there is no nested card or dialog. The 460×250 reference proportions scale to fit the screen. Pull the right-hand stub down to tear it. Short or sideways drags reset without requesting an unlock. The stub is also the accessible button, so the same action works without a gesture. Reduced motion skips the tear animation, not the action.

The ticket accepts a confirmation callback and never consumes a voucher or exposes a contact by itself. A caller may only open it for an eligible first unlock tied to the active account and exact bid/contact. Only a validated, server-owned redemption receipt can let the caller render the contact. Verify that the authenticated account, request ID, and the intended bid/contact all match. Ambiguous outcomes must stay locked and reconcile against that same request; only explicit rejection before redemption permits retry. Persist the stable idempotency key outside the component once the live endpoint exists.

Current staging has no contact-redemption endpoint or authoritative receipt. Bid acceptance explicitly does not grant contact access. The live Market route remains unchanged and will not mount the ticket until that contract exists.

## Synthetic app review

Start Expo in development mode with both `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1` and `EXPO_PUBLIC_SWABHIMAAN_TICKET_PREVIEW=1`. Open `/market/ticket-review`. The original reward gift-box animation reveals the single horizontal ticket, with no extra voucher layer. A reduced-motion preference skips the gift animation. Test deliberate rejection with `?result=reject` and ambiguous confirmation with `?result=unknown`. This route simulates the confirmation envelope in memory, without reading or changing any actual benefit or contact. It redirects to the home screen without the flags or in a release build.

Run `TICKET_REVIEW_URL=http://127.0.0.1:8767 node tests/contact-ticket-review.mjs` against the running development app. Set `CHROMIUM_PATH` if Chromium is installed at a different path. Set `TICKET_REVIEW_DISABLED=1` to verify the redirect instead. For offline artifact testing, export with `npm run export:web -- --dev` and both review flags, then run the same test with `TICKET_REVIEW_DIST=dist` and no URL. Use a normal export with both flags unset for the production redirect check.
