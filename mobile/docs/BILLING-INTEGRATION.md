# Billing integration handoff

The app has the plans, checkout and payment states, but no live billing. Jack chose Google Play Billing on 31 December 2026; nothing is connected to it yet, and Production stays disabled.

Prices live in `mobile/src/billing/domain.ts` (`getBillingConfig`): ₹499 a month and ₹4,999 a year, both approved for display. The per-month figure and the saving are computed from them. The live total, taxes and renewal rule must come from a server or store quote. A null yearly price hides that plan. The ₹25/₹50/₹100/₹200 packs and the ₹50 minimum are development configuration and need an Expo development build with both `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1` and `EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW=1`. Keep both off in production.

## What the client does

- `PaymentQuote.walletAppliedPaise` holds the coins used for a membership. Success needs the confirmed amount to equal the total less those coins, and `walletDebitedPaise` to equal the coins. Coins never pay for a recharge. When coins cover everything, no payment screen opens.
- The slider only starts a payment. The result comes from the payment status, so nothing says "Paid" before a confirmation. Screen readers and keyboards can activate it.
- Buying before verification is allowed. A note says that both checks are needed to use the purchase and that membership time starts at payment.
- Results use one component, `PaymentStatus.tsx`, drawn from `payment-status-lottie.ts`. `paymentView` picks the state: a payment is called failed or cancelled only when the outcome is retry-safe; everything unresolved shows pending or unknown with Check status.
- After a confirmed outcome, "Payment successful" stays up for 1.2 seconds (`confirmationHold`), then the coins or membership scene plays. Each order is revealed once; opening it again shows the result without the scene.
- `createLivePaymentAdapter` throws when a connection drops, the server fails or a reply has no order ID. The attempt is kept and looked up by its key. Only a clear 4xx refusal lets the person start again. For a key it has never seen, the server must close that key and return a terminal no-payment outcome, or the person can never retry.

## Before connecting Google Play Billing

Play sells products with prices set in the Play Console and shows its own payment sheet. So these parts of the demo need a decision or a change:

- Payment method: leave `methods` empty. Google's sheet asks for the UPI app or card, so the slider then goes straight to it. `PayStep.tsx` is a labelled demo sample of that step; it takes no details and is never shown when `methods` is empty. The review screen then says that Google Play's payment screen opens and that the method is chosen there. Choosing the method on our own review screen was considered and left out: it would ask twice, and could offer a method that Play does not. Look at it again only if the provider offers a supported way to pass a choice on.
- Coins toward a membership: leave `coinsTowardMembership` false, unless coins cover the whole price and the server grants the plan. A Play price can't be lowered by an app's own balance.
- Other amounts: each coin pack is its own Play product, so free entry is not possible.
- Renewal: Play subscriptions renew by default; the screens now say that a plan does not renew. Use prepaid plans or change the wording and terms.
- Coins must be held by the server while a payment with coins is pending. The demo ledger can't hold them and only never goes below zero.

## Approved backend work required before enabling payment

1. Return authenticated, versioned INR quotes and pricing policy: plan price, taxes and charges, total, validity, renewal mode, terms, approved wallet presets, minimum and provider/policy maximum, if established. Check membership and order eligibility server-side. Requote any stale, expired or changed quote and require fresh review; distinguish an already-active membership without assuming renewal or overlap is allowed.
2. Bind an idempotency key to an authenticated account and immutable quote, with a unique server order ID and a persisted unresolved order constraint. Keep secrets, provider credentials and webhook validation on the server. A create-order timeout can still mean an order exists; authenticated reconciliation must lookup by idempotency key before clients get an order ID. Never ask for retry while any previous checkout is unresolved.
3. Only after separate approval of a provider, use its supported mobile checkout experience and verify its sandbox. Redirects, UI cancellation, a closed SDK, deep links, interrupted UPI, network errors or background/resume are signals to query, not evidence of payment. Configure app-owned redirect handling, scope local attempt storage by signed-in account, persist before creating an order, and recover without storing card, bank, UPI or sensitive provider credentials. On app launch, foreground and supported deep links, reconcile using the existing attempt. A provider callback should not cause another create-order request. Do not log payment credentials or raw provider failures.
4. Verify provider webhooks and fetch authoritative status on the server. Enforce uniqueness for order, provider transaction and ledger credits. Use monotonic reconciliation revisions and transactional wallet balance/ledger or subscription updates. A checkout close can be followed by confirmation; process out-of-order webhooks without regressing confirmed results. Only announce wallet credit or subscription activation after it is observable in authoritative projections. If payment is verified but credit/activation is not yet committed, return pending until it is safe to describe the result. Refund and terminal no-payment responses must also be authoritative. A backend should return a retry-safe result only once late previous payment can no longer cause a duplicate charge.
5. Fetch the authoritative wallet balance and history separately from subscription membership and payment history. Record proper status, date and reference. An unknown or unavailable balance is not zero. Preserve original action/navigation context without submitting a bid or rerunning any seller-contact action automatically.

## Client contract and tests

`mobile/src/billing/domain.ts` validates recharge currency in integer paise, exposes the explicit payment states, and serializes creation, recovery and acknowledgement. Production needs a live adapter and persistent attempt implementation; neither is configured today. `WalletBalance` and `WalletHistory` distinguish known, unavailable and loading states. Useful follow-ups after backend approval: the provider sandbox, physical Android Back and interrupted UPI, OS termination during checkout, and webhook retry/out-of-order tests using provider evidence.

Run `node --test tests/billing-domain.mjs tests/live-adapter.mjs tests/review-ledger.mjs tests/entitlements.mjs` and, against a preview export, `tests/payment-flow-web.mjs` from `mobile` on Node with TypeScript stripping support.

## Synthetic review experience
The explicit staged web review enables a local-only adapter using a separate compile-time marker. Production leaves the marker false and does not create a live adapter. ₹25 adds 25 contact credits; 25 credits cover one simulated seller contact. The existing ₹50/₹100/₹200 development examples are kept; no new commercial minimum or amount limit is implied. A selected demo outcome is labeled as such. An idempotent in-memory ledger credits only successful DEV orders, with a single shared review controller, no persistence or network. Membership gift motion uses existing art and opens the local Profile entitlement. Membership includes seller contacts while active; the precise real allowance, taxes and renewal remain unconfirmed. No real contact is opened or order submitted.
