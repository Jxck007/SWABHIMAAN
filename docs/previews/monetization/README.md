# SWABHIMAAN monetization UI review

Open `index.html` with the supplied assets and repository fonts, or use the portable HTML review file. The default route presents payment-unavailable behavior; it does not show unapproved amounts. Use `?qa=1` to turn on fixture checkout and the **Payment scenarios** picker in the owner-only review. Use `?qa=1&start=settings` to exercise opening from Settings. Capture links use `?capture=1&state=<id>`.

Detailed comparison, Wallet terms and Monthly subscription terms are the only full-screen monetization views. The same cards remain mounted during expansion and collapse. Separate payment states share a stationary drawer and illustration frame. Backdrop and drag dismissal are guarded; **Keep open** preserves the current step and entered amount. Leaving an unresolved attempt does not cancel it. Reopen the same attempt from Settings; no transaction history is shown in checkout.

Fixture amounts, charges and expiry are not approved commercial policies. The browser review does not call a payment provider, handle credentials, submit a trade or affect a real account. See the [mobile integration notes](../../../mobile/docs/BILLING-INTEGRATION.md).

## Verification

After installing mobile dependencies, run `CHROMIUM_PATH=/path/to/chromium node docs/previews/monetization/verify.mjs` from the repository root. Set `SWABHIMAAN_CAPTURE_DIR` to capture each manifest state at 390 CSS px. Use `SWABHIMAAN_PLAYWRIGHT` only to point at an alternate Playwright installation.

The design audit used UI/UX Pro Max for targets and responsive checks, Awesome DESIGN.md (Stripe and Wise) for amount hierarchy and tabular numerals, Oil UI for screenshot review against Harvest Ledger, and Emil Design Engineering for continuity and reduced motion. Browser results do not establish physical Android gesture, keyboard, or lower-end performance behavior.
