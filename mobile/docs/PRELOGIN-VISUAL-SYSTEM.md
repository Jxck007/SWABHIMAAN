# SWABHIMAAN pre-login visual system

**Theme:** Market Fresh × Harvest Pop.  
**Scope:** Expo mobile welcome, language choice, trading preference, phone entry, and OTP/confirmed state.  
**Evidence:** design branch at [`0fdded40c`](https://github.com/Jxck007/SWABHIMAAN/tree/0fdded40c78323e09a731c4596a6f760b0f2949a). UI rules come from the route and component source. The landscape, role badges, and role/auth mascot assets were inspected visually. This is a design reference, not a release, device, or production-auth sign-off. If an older design-document palette disagrees, use the scoped design branch’s [tokens](../src/ui/tokens.ts) and [onboarding aliases](../src/onboarding/fresh-theme.ts).

## Design character

- **Friendly agricultural marketplace, not a game or anime theme.** The apple mascot is deliberately playful: rounded silhouette, large expressive eyes, rosy cheeks, leaves, small shoes, and soft glossy 3D-like shading. Props signal the task. Keep the character warm; keep actual input and verification surfaces calm and precise.
- **Two visual treatments, intentionally separate.** The background is a mostly flat, gently shaded illustrated landscape: layered rounded hills, sloping bands of green crops, small clustered trees, a farmhouse, a warm circular sun and cream sky. The character uses volume and soft highlights. The three small role badges use flatter illustration: thick soft-ended forest outlines, restrained fills, a pale rounded ground and simple silhouettes. Don't impose the mascot's gloss on input controls or turn the whole screen into a cartoon.
- **Curved, not puffy.** The hero/field uses rounded shapes and broad curves. Controls are clean and consistently rounded, with strong text and limited decorative detail. No chrome, busy shadows, harsh outlines, anime speed lines, or unrelated gradients.
- **Texture placement.** Crop rows, gentle haze, sun glow, foliage and the mascot's satin-like highlights carry detail. Cards and form fields sit on quiet, largely solid surfaces. Reserve red for the character or meaningful error states rather than a second CTA color.

## Color and geometry

| Token | Value | Use |
| --- | --- | --- |
| Canvas / cream | `#FFF9EA` | Persistent pre-login canvas and chrome |
| Surface | `#FFFEF7` | Quiet card, field and dialogue surfaces |
| Ink | `#143624` | Headings, body hierarchy and text on lime |
| Muted | `#4D6250` | Secondary information and guide copy |
| Forest / primary | `#164A31` | Brand emphasis, active borders and checks |
| Lime / action | `#C6E94D` | Filled primary CTA |
| Pressed lime | `#ABD03C` | CTA press state |
| Soft lime | `#EDF5CC` | Selected-card fill and soft state tint |
| Mango | `#F4B84A` | Limited accent; not primary text or a second CTA |
| Edge / field edge | `#DCDDC5` / `#849A74` | Decorative border / stronger control boundary |
| Focus | `#24558A` | Keyboard focus; do not replace with selection tint |
| Error / error tint | `#9D2F26` / `#F8E9E6` | Inline validation with readable text |

- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40 dp. Content cap: 480 dp; default action height: at least 56 dp; minimum touch target token: 48 dp.
- Base control/panel radii: 12/16 dp. Actual fresh onboarding variants differ: 18 dp choice cards, 20 dp fresh dialogue surface when boxed, 24 dp primary/secondary buttons. Preserve state and tap area while changing artwork.
- Typography: English Manrope 700 headings and Noto Sans 400/600 supporting text/buttons. Tamil uses Noto Tamil 700/400; Hindi uses Noto Devanagari 700/400. Web mixed-script forms use Noto Sans fallback. Base display 36/44 and headline 28/36; the shared shell renders its centered heading at 27/34, or 23/29 on short screens. Body 16/24; caption 13/20. The role is always written out in the active language; never rely on an image or color alone.

## Route-by-route

| Screen | Visual anchors | Interaction to preserve |
| --- | --- | --- |
| Welcome (`/`) | SWABHIMAAN wordmark in the top chrome, anchored mascot over landscape, short centered headline/copy; outlined Sign in and filled Get started | Keep both routes clear; compact text at short height, narrow width or large type |
| Language (`/onboarding/language`) | Same scene and chrome, back and progress; English, Tamil and Hindi rows with A / அ / अ letter chips | Native radio semantics, visible selection/focus, no Continue until a language is chosen |
| Trading preference (`/onboarding/trading-preference`) | Same header/landscape; idle guide becomes the chosen role pose. Buyer/Grower/Both cards show a small role badge, localized label and separate selected check | Both is one role option, not two checkboxes. Keep card selection, guide copy and mascot pose in sync; Continue disabled until selected |
| Phone (`/auth/mobile`) | Phone-holding mascot, labeled numeric input, clear notice/error area, lime send action | Keep paste, caret, keyboard and pending state usable. Don't let the scene push the field or CTA below a small viewport |
| OTP (`/auth/otp`) | Shield/lock mascot before validation, masked destination and code field, resend/change-number actions; cheerful confirmed pose after success | Preserve compact keyboard layout, numeric entry, resend countdown, clear validation, and readable status. Illustration does not imply live SMS or identity verification |

The scene stays anchored across routes in [FreshSceneHost](../src/onboarding/FreshSceneHost.tsx). Geometry comes from viewport and safe area rather than the current card; the hero clamps height and can narrow in extreme landscape. [FreshScene](../src/onboarding/FreshScene.tsx) composites the base, clouds, sunlight, crop-light bands and foliage from [bundled assets](../assets/onboarding-fresh/layers). Decorative layers do not intercept touches or add accessibility announcements. Keep the approved onboarding art distinct from any checkout backdrop.

## Role art: observed versus proposed

| Role | Observed hero prop in the selected pose | Existing badge | Recommendation for replacement art |
| --- | --- | --- | --- |
| Buyer | Produce basket held in front | Basket with produce in a pale circle | Use a compact produce basket silhouette. Pick two recognizable produce shapes at most |
| Grower | Silver hand trowel held up. The mascot has leaves on its head; it does not hold a sprout | Sprout over soil in a pale circle | Trowel plus a simple sprout or soil cue if the tool alone reads as generic gardening. The sprout is a proposed badge cue, not a held prop |
| Both | Produce basket in one hand, hand trowel in the other | Basket, plant, and small two-way-arrows disc | Pair basket + trowel or basket + sprout in one clear mark. Test without the extra arrows and read it at the smallest size |

Reference [role poses](../src/onboarding/RoleMascotStage.tsx) and [badge mapping](../src/ui/RoleBadge.tsx). **Use the prop as a visual motif, not a crop of the hero.** A literal crop imports glossy shading, irregular margins and unnecessary detail. Keep Buyer/Grower/Both distinguishable in silhouette at equal optical weight. Prefer a consistent ready-made illustration family or a faithful simplification of the props. Match the palette before judging it, but don't add a new mascot, wordmark, badge container or ornamental marks without reviewing an in-context comparison. Existing badges are evidence, not the approved direction for a redesign.

The same role meaning should carry from the pre-login card toward the relevant home header if an icon is needed there. In the header use a smaller, quieter mark and keep the text label. The SWABHIMAAN wordmark and mascot identity are separate from the role artwork. A cleaner header with no duplicate decorative mark is a valid comparison. Standard web shadcn/UI and React Bits components do not ship inside this Expo flow: preserve native controls and use native-compatible SVG or bundled raster assets.

## Motion and release checks

- Current scene motion is slow and ambient: cloud cycle 17.6 s, field/wind 6.2 s. Foreground leaves pivot subtly; no vertical bobbing of the landscape. Auth art uses rooted, low-amplitude idle motion (5.6 s) and quiets when engaged or pending. Role poses use a quick transition, slight sway and blinking instead of moving the entire frame.
- Choice fade: approximately 180 ms in / 130 ms out, with a visible selection indicator independent of movement. Content arrival is 200 ms. Respect system reduced motion, pause off-screen/backgrounded loops, and leave validation and controls usable without animation.
- Before accepting new art: compare all three unselected and selected at the actual 44 dp badge size and in a smaller mock header; check at 320, 390 and 430 px, large text, English/Tamil/Hindi, keyboard focus, reduced motion, phone/OTP keyboard visible, and one physical Android run before release. Check that the badge looks like it belongs against the real cream and landscape, without competing with the hero.
- No UI change is made by this guide. Proposed replacements are not approved artwork. The review build is not proof of live authentication, identity, payment, or trade readiness.
