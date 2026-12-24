# Language continuity follow-up

Base: integrated review #11, df52c163b41535ae8861ab67b1dc4e3cc973b272.
This branch is deliberately separate from the staged review and APK release pipeline.

## Behavior
- Mobile uses the existing persisted onboarding preference. Welcome/sign-in and trading drawers read it instead of resetting to English. Existing profile settings remain the authoritative explicit language selection.
- Grower receives the host language using the existing ready handshake and validated EN/TA/HI locale bridge. Standalone access stores the preference locally; the account language picker updates it and reload preserves it. Embedded changes request the host update over the existing trusted frame path. No profile data is included in locale messages.
- Stock, incoming-bid filters, confirmation/negotiation/update sheets, account/preferences, membership, and notification headings now use translated copy. Standard category/grade/unit labels are translated for display without altering stored values. User names, real produce names, locations, identifiers, and reasons remain unchanged.
- Stock summaries separate kilograms and boxes instead of summing incompatible units. New-lot unit changes reset quantity to zero for explicit entry, not a fabricated default.
- Shortened translated wording, flex wrapping and scrollable dialogs support narrow mobile layouts. Existing trading guards, immutable status rules, accepted-contact disclosure rules, billing integrations and server APIs are not replaced.
- The screenshot review photo-picker block is deliberately left for the separate photo feature. Static English voucher artwork is replaced by concise localized text on the legacy Grower account (Expo profile retains its own voucher component).

## Verification
- Grower TypeScript and Vite production build; Mobile TypeScript; billing/trading 12/12 and journey domain regression.
- Reproducible standalone Grower browser suite: `cd mobile && CHROMIUM_PATH=/path/to/chromium node tests/grower-locales.mjs`. Covers EN/Tamil/Hindi × 320/360/390/412, with stock/add/update/counter/accept/reject dialogs, notifications, account, no horizontal document overflow, language changes and reload persistence; uses isolated static assets and no live writes.
- Review context: the earlier integrated browser suite already verified onboarding locale and embedded dashboard translation 24 cases. The new post-login language request path must also be rerun with the final integrated review source.

## Remaining verification / honest limits
- This is UI localization review, not native-speaker linguistic certification. Review Tamil/Hindi terminology with actual farmers before production.
- Some user-produced text and legacy free-form fixture values (including dates, notes, messages) intentionally remain unchanged; photo picker copy is supplied separately. Unknown provider/error messages need explicit translation keys when introduced.
- Large-font physical/native rendering, full actual native WebView locale change/restart, and comprehensive latest mobile browser walkthrough of all trading sheets still require verification before production. No live account/payment/SMS actions or external contact.
