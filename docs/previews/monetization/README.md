# SWABHIMAAN monetization UI preview (V4)

For review only. From a local checkout, open `docs/previews/monetization/index.html` in a browser. The page uses the repository’s own fonts and the assets in this directory. It is not bundled into the Expo app.

- Start at Plans & pricing. Use **Compare plans** or drag the handle to expand.
- Open **Recharge** and choose ₹50, ₹100, ₹200, or **Custom**. Review and payment outcomes fill the screen. Simulate checkout to see checking and pending; pending can be checked or left without trying to pay again.
- Direct review states include `index.html?state=7` (wallet success), `?state=20` (pending), `?state=28` (subscription success), `?state=23` (cancelled) and `?state=24` (unsuccessful). These are standalone design studies, not app routes.

The displayed prices, balances and results are samples. No provider is opened and no money, wallet balance or membership changes. Browser-only layout and motion studies are not physical-device or payment-sandbox verification. The separate [billing integration handoff](../../../mobile/docs/BILLING-INTEGRATION.md) describes the Expo checkout scaffolding and what is still needed for live billing.
