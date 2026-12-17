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
