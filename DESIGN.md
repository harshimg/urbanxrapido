# DESIGN.md — UrbanXRapid

Design system for the customer app, provider app (Expo / React Native) and admin panel (Next.js).
Tokens live in `packages/shared/src/theme.ts`; every app imports from there, never hard-codes values.

## 1. Idea and atmosphere

Two moods, one product:

| Borrowed from | What we take | Where it shows up |
|---|---|---|
| Urban Company–style service marketplaces | Calm white surfaces, category icon grid, service cards with price / time / rating, rate-card bottom sheets, trust badges ("Verified pro", "Fixed price") | Customer home, catalog, service detail, booking summary |
| Rapido / ride-hailing apps | Map-first tracking, a full-screen "finding your pro" search state, big thumb-zone CTAs, a timed offer card that the provider accepts or lets expire, one prominent Online/Offline switch | Instant booking flow, live tracking, the whole provider app |

We borrow **patterns, not brands**: no logos, names, illustrations or exact brand colours from either company.

Keywords: clean, trustworthy, fast, high-contrast, friendly.

## 2. Colour

Clean white marketplace: monochrome base (ink on paper), black primary buttons, and one calm indigo accent, **Spark**, that means *instant / live / act now*. **Light is the default everywhere.** Users can pick Light / Dark / System under Account → Appearance (mobile, saved on the device as `uxr.theme`) or the sidebar toggle (admin, saved in localStorage). The OS dark mode never switches the app on its own.

| Token | Light | Dark | Role |
|---|---|---|---|
| `ink` | `#0F0F10` | `#F4F4F2` | Primary text, primary buttons |
| `inkMuted` | `#545661` | `#A3A6AD` | Secondary text |
| `inkFaint` | `#9A9CA5` | `#6B6E75` | Placeholders, disabled |
| `paper` | `#FFFFFF` | `#0E0F11` | Screen background |
| `surface` | `#F5F6F8` | `#17181B` | Cards on paper, grouped lists |
| `surfaceRaised` | `#FFFFFF` | `#1F2024` | Sheets, modals |
| `line` | `#E8E9ED` | `#2A2B30` | Dividers, input borders |
| `spark` | `#4F46E5` | `#7C83F5` | Instant mode, live states, countdowns |
| `sparkSoft` | `#EEEFFE` | `#1E1F3D` | Spark backgrounds (chips, banners) |
| `success` | `#12A150` | `#3DD68C` | Completed, accepted, online |
| `warning` | `#D97706` | `#F5A524` | Pending quote, expiring |
| `danger` | `#DC3545` | `#F2555A` | Cancel, reject, errors |
| `info` | `#2563EB` | `#5B8DEF` | Links, scheduled jobs |

Rules
- One filled `ink` button per screen (the main action). Everything else is outline or text.
- `spark` is reserved for instant/live: the Instant mode switch, search radar, offer countdown, "Live" badges. Never for decoration.
- Text on `spark` is always white; text on `paper`/`surface` is `ink`/`inkMuted`. Contrast ≥ 4.5:1.

## 3. Typography

Font: **Plus Jakarta Sans** (Google Fonts; `@expo-google-fonts/plus-jakarta-sans` on mobile, `next/font/google` on web).
Numbers use tabular figures (prices, timers, OTPs).

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 32 / 40 | 800 | Splash, empty states, big timers |
| `h1` | 24 / 32 | 700 | Screen titles |
| `h2` | 20 / 28 | 700 | Section titles |
| `h3` | 17 / 24 | 600 | Card titles |
| `body` | 15 / 22 | 400 | Default text |
| `bodyStrong` | 15 / 22 | 600 | Prices, emphasis |
| `caption` | 13 / 18 | 500 | Meta: time, distance, rating |
| `micro` | 11 / 14 | 600, +0.4 tracking, uppercase | Badges, chips |

## 4. Spacing, radius, elevation

- Spacing scale (4-pt): `0 4 8 12 16 20 24 32 40 56`. Screen side padding **16**; card padding **16**; gap between cards **12**.
- Radius: `sm 8` (chips, small inputs) · `md 12` (inputs, tiles) · `lg 16` (cards) · `xl 24` (bottom sheets, top corners only) · `pill 999` (buttons, switches, status chips).
- Elevation (soft, low-opacity; none in dark mode — use `surfaceRaised` instead):
  - `e1` cards: y 1, blur 3, ink @ 8%
  - `e2` floating CTA / map cards: y 4, blur 12, ink @ 12%
  - `e3` sheets / modals: y 12, blur 32, ink @ 18%

## 5. Components

### Shared
- **Card** — white (`surfaceRaised`) with a 1px `line` border, radius 16; `raised` adds `e1`. No grey-filled cards.
- **Pill** (slots, filters) — outline; selected = `sparkSoft` fill + `spark` border and text.
- **AppearancePicker** — Light / Dark / System segmented control on Account screens.
- **Button** — height 52 (primary) / 44 (secondary), pill radius, full width in thumb zone. Variants: `primary` (ink fill), `spark` (instant actions only), `outline`, `ghost`, `danger`.
- **Chip / Badge** — pill, `micro` text. Status chips: `Searching` (spark), `Assigned` (info), `On the way` (info), `In progress` (warning), `Completed` (success), `Cancelled` (danger).
- **Input** — height 52, radius 12, 1px `line` border, focus border `ink`. OTP input: 4 boxes, 56×56, `display`-weight digits.
- **BottomSheet** — radius 24 top, grab handle 36×4, max 90% height.
- **PriceTag** — shows the pricing model clearly:
  - Fixed: `₹499`
  - Visit + quote: `₹149 visit` + caption "Final price after inspection"
  - Boosted (customer raised offer): `₹499 + ₹50 boost` with spark boost amount

### Customer app (UC-style browse, Rapido-style instant)
- **ModeSwitch** — segmented control on `surface`; the active segment is white with `e1` shadow and ink text, the ⚡ icon in spark.
- **CategoryTile** — 3-column grid inside a bordered "What are you looking for?" panel; icon on a `surface` square (radius 12), `caption` label under it.
- **ServiceCard** — title (`h3`), rating + duration (`caption`), PriceTag, `Add` outline button on the right. Optional "Fixed price" / "Visit + quote" badge.
- **SearchRadar** — full-screen state after an Instant booking: map behind, pulsing spark rings, text "Finding a pro near you", wave indicator (`Wave 1 of 2 · 3 km`), cancel ghost button. After the final wave: Boost sheet ("Add ₹30 / ₹50 / ₹100 to get matched faster").
- **ProCard** — assigned pro: photo, name, rating, jobs done, ETA, call (masked) + chat buttons, OTP displayed big.
- **JobTimeline** — vertical steps: Booked → Pro assigned → On the way → Started → Quote approved → Completed.
- **QuoteSheet** — itemised quote from pro, total, Approve (primary) / Decline (outline).

### Provider app (Rapido captain-style)
- **OnlineToggle** — large pill switch in the header; green "Online" / grey "Offline". It's the first thing on the home screen.
- **OfferCard** — slides up over the map when a job is offered: service, distance + ETA, earnings (`display`), pricing model, area name (not exact address until accepted), **countdown ring in spark** (30 s). Buttons: `Accept` (primary, full width) and `Skip` (ghost). No penalty copy: "Skipping is fine — it won't affect your rating."
- **ActiveJobBar** — persistent bottom bar during a job: next step button (Arrived → Enter OTP → Send quote → Complete).
- **EarningsCard** — today's earnings (`display`), jobs, online hours; subscription status chip.

### Admin web
- Left nav (240px), content max width 1280, 8-col grid.
- **StatCard** (live jobs, online pros, avg match time, acceptance rate), **DataTable** (sticky header, 48px rows, status chips), **LiveMap** (jobs + pros), **KYC Review** (documents left, decision panel right).
- Uses the same tokens; light theme default, dark supported.

## 6. Layout and motion

- Mobile: design at 390×844; primary CTA always in the bottom 30% (thumb zone), respecting safe-area insets.
- Lists over tables on mobile; tables only on admin.
- Motion: 200 ms ease-out for sheets and taps; radar pulse 1.6 s loop; countdown ring linear. Respect reduce-motion (no pulse, static ring).
- Haptics: light impact on accept / OTP success; warning when an offer is about to expire.

## 7. Voice

Short, human, reassuring. "Finding a pro near you", "Ramesh is 6 min away", "Share this code when your pro arrives".
Prices are always explicit — never "starting from" without saying what changes the price.

## 8. Do / Don't

Do
- Keep one primary action per screen.
- Show price model, ETA and rating before the user commits.
- Make every state explicit: loading, empty, searching, no pros found, error.

Don't
- Use another company's logo, name, illustrations or exact brand colours.
- Use spark for decoration or more than one spark element competing on a screen.
- Hide cancellation fees or penalties.

## 9. Agent prompt guide

When generating UI for this project: import tokens from `@uxr/shared/theme`, use Plus Jakarta Sans, ink primary buttons with pill radius, spark only for instant/live states, 16px side padding, cards radius 16 on `surface`. Customer screens follow the browse-and-book patterns above; provider screens are map-first with the timed OfferCard.
