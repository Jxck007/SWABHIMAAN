# Dashboard Bento and localization

## User-facing decisions

| Before | After | Why |
| --- | --- | --- |
| Four equal KPI cards followed by primary task | Primary action first; two small actionable tiles and full-width factual summaries | Familiar one-thumb task hierarchy |
| Narrow amount cell ellipsizes value | Full-width exact deal value with separate quantity units | Preserve digits, including at 320px |
| Duplicate counter banner and awaiting count | Two labeled segments of active bids in one tile | Show status without separate warnings or duplicate prompts |
| Grower historical seeded KPI offset | Sum exact retained order records only | Do not present an untraceable fixture aggregate as a measured result |
| Ready stock included reserved quantity | Ready = available minus reserved; independent kg / box proportional bars and labels | Avoid double counting and never aggregate dissimilar units |
| Grower dashboard stayed English after language choice | Display-only allowlisted en/ta/hi bridge with iframe query seed and readiness handshake; localized dashboard, header and navigation, script-aware fonts | Preserve farmer's language choice |
| Recent deal card tiny labels, badges and overflowing metric row | Single accessible tap target per recorded deal, full title and exact value | Progressive disclosure; existing accepted-deal details still open |

## References

The user's Plane Engineering Resource Library → UI libraries & interaction references contains Magic UI and shadcn/ui, while UI/UX Principles & Motion includes Fitts's law, dynamic viewport, truthful data and non-color-only feedback. [Magic UI Bento Grid](https://magicui.design/docs/components/bento-grid) and its [registry source](https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/bento-grid.tsx) inform the arrangement, not a new dependency or a direct React Native copy. Original fixed desktop rows, hover-revealed action and decorative animations are deliberately omitted for phone use. Implemented with existing React Native View/Pressable and grower React/Tailwind, Lucide and Harvest Ledger palette. UI/UX Pro Max and Emil design engineering emphasize touch targets, text wrapping, visible state and minimal motion.

## Scope

Frontend only: no changes to trading state or business rules, network authorization, contact unlocking, voucher state, identity or payment integrations. Existing records/fixtures are synthetic in review. The Grower dashboard, top and bottom shell, and accepted-deal dialog labels are localized; the other Grower tabs and dialogs still have legacy English copy and need a dedicated translation pass. Browser screenshots are review evidence; physical-device and Android WebView validation require later checks.

## Reproduction

From mobile, export a development test bundle with `EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW=1 EXPO_PUBLIC_GROWER_URL=https://grower-dashboard-test.invalid/ npx expo export --platform web --dev --output-dir dashboard-test-dist`; from grower run `npm run build`, then from mobile `node tests/dashboard-bento.mjs`. Set `DASHBOARD_CAPTURE=1` to capture screenshots separately from acceptance (Chromium may fail screenshot capture under load); specify `CHROMIUM_PATH` when needed. The test intercepts remote requests and uses only fixture authentication/locally built assets, exercises both route roles, all three locales, four widths, exact amounts and keyboard navigation.
