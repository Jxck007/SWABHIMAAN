# SWABHIMAAN monetization UI review

Open `index.html` with the supplied assets and repository fonts, or use the standalone HTML review file. Start in the half-height pricing drawer; open **Compare plans** (or drag up from the handle) to see the same cards above the comparison. The only full-screen presentations are detailed comparison, Wallet terms and Monthly subscription terms. Choose **Preview screens** to jump to representative states.

A live flow in the review goes from recharge or subscription → review → checking → pending; **Check status** returns the example confirmed outcome. Other outcomes can be inspected directly. The review uses sample prices, balances, charges, expiration and payment results; it does not call a provider, store credentials, submit a trade, or change real balances or membership.

The payment artwork uses the original 3D poses. A fixed-size ring and an offset status badge remain mounted as the drawer changes status. Runtime deductions, prices, expiry, fees and refund rules remain subject to approved policy. See the [mobile integration handoff](../../../mobile/docs/BILLING-INTEGRATION.md). Review screenshots are browser captures, not physical-device or payment-sandbox tests.

## Browser verification

After installing `mobile` dependencies, run `CHROMIUM_PATH=/path/to/chromium node docs/previews/monetization/verify.mjs` from the repository root. Optional `SWABHIMAAN_CAPTURE_DIR` captures every review state once at 390 px and writes the state manifest. It checks layout and touch targets at 320/360/390/412 px, same mounted plan cards and artwork, recharge input and short-viewport CTA, pending lockout, and skeleton geometry.

Design audit: UI/UX Pro Max for touch and responsive checks; Awesome DESIGN.md (Stripe and Wise) for amount hierarchy and stable numeric alignment, not palette; Oil UI for screenshot review against Harvest Ledger; Emil Design Engineering for mounted-state continuity and reduced motion.

Checkout uses one stable drawer height for pricing, recharge, review and status, with internal scrolling and an anchored CTA. Tap the backdrop or swipe down to ask before leaving. **Keep open** does not remount the drawer. A pending attempt is never marked cancelled by leaving; revisit it from Settings. Transaction history and details are available only in Settings.
