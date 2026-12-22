# SWABHIMAAN Settings · frontend handoff

| Phase | Final screen and behavior |
| --- | --- |
| A · Profile and location | A compact Settings title sits above Search and the profile identity; the name uses one pencil action. Account holds saved business address, with a map picker and a manual fallback. |
| B · Membership and wallet | No membership card until there is a plan. An expired plan keeps the foil ring in grey and shows only “Expired on” and the expiry date, without active benefits. Active plans show “Expires on.” The wallet has its own foil face. When both faces are shown, their size and “Tap to turn” placement match. |
| C · Financial details | The Manage section holds Account, Subscription and Wallet. Subscription and Wallet open their own expandable details sheets independently of the visible card face. Membership shows the plan, its status, one expiry date, and payment history; the wallet shows the enabled balance and its own dated transactions. Never-subscribed and disabled-wallet states do not look active or invent a balance. No duplicate “Manage” rows, misleading payment actions, or charges. |
| D · Account and verification | Read-only masked mobile number. Changing a number requires a new OTP flow, which is not exposed here. The Account row includes a mobile number and business details subtitle. Account separates the mobile number and OTP requirement from the saved business name, labelled full name, optional GST, and address; edits use the pencil. One verification form, no extra review step. Saved does not mean verified, and changes to verified details require verification again. |
| E · Preferences | Localized settings search (English, Tamil and Hindi), language, trading mode, notification preferences, app permissions, and About. Search indexes actions, not private account values. Notification preferences are saved locally. |
| F · Account actions | Standalone Sign out button. Red confirmation above neutral Cancel. Delete account stays entirely out of the UI until placement is decided. No membership-years card or Rewards section. |
| G · QA and release | Use `tests/settings-final.mjs` for current settings regression and `tests/profile-phase-e.mjs` for preferences and permission behavior. Run mobile browsers at 320, 390 and 430 px. A native bundle is not a physical-device test. |

## Before a production release

- Connect live authentication, business verification and account data. Until then, the phone stays read-only and the test-only verification provider stays disabled in production.
- Connect live subscription/wallet data and agree supported payment actions. Plans & pricing is informational in release builds. Recharge and payment simulation require an explicit development preview; live payment is disabled. See [billing integration](BILLING-INTEGRATION.md).
- Verify notification delivery and OS permission behavior on physical devices. Map data attribution must remain visible.
- Keep account deletion out of this layout until placement and the real deletion flow are agreed.

## Registration verification and motion

After an eligible, new registration, the marketplace opens without a gift. Confirming business details then opens a dedicated identity step; either verification order is also available through Account. Both independent confirmations and authenticated marketplace entry are required before the gift can be granted. The in-memory journey never grants a second voucher or replays after dismissing it; server-side idempotent issuance and reconciliation are required before production. The profile shows only actual journey vouchers, not a hardcoded available card.

For local review only: opt in to `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1`, `EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE=approved`, and `EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE=approved` and use the documented sample phone/OTP and fictional business/address. The identity step accepts no Aadhaar numbers or documents; tap Verify sample identity to exercise the transition. Both providers remain unavailable in production. The gift timeline preserves the approved 3D choreography and runs 1.15× faster; OTP panel feedback is refined without changing the approved success/rejection hold or input behavior.
