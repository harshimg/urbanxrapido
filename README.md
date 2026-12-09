# UrbanXRapid

Home services (electrician, plumber, AC repair, cleaning, salon…) with **Rapido-style instant dispatch**:
a booking is offered to nearby qualified pros in timed waves, and the first pro to accept gets the job.

| App | Path | Stack |
|---|---|---|
| API + dispatch engine | `apps/api` | Node.js, Express 5, Socket.io, PostgreSQL + PostGIS |
| Customer app | `apps/customer` | Expo (React Native) |
| Provider app | `apps/provider` | Expo (React Native) |
| Admin panel | `apps/admin` | Next.js |
| Shared types + design tokens | `packages/shared` | TypeScript |

UI rules live in [DESIGN.md](DESIGN.md); tokens in `packages/shared/src/theme.ts`.

## Run it locally

Prerequisites: Node 20+, Docker Desktop (running), the Expo Go app on your phone.

```powershell
npm install
npm run db:up
Copy-Item apps/api/.env.example apps/api/.env   # first time only
npm run migrate -w @uxr/api
npm run seed -w @uxr/api
npm run api                                     # http://localhost:4000
```

Tests (need the database container running): `npm test`

### Customer app

```powershell
npm run customer        # then scan the QR code with Expo Go, or press w for the browser
```

- On a phone, the app finds the API at your computer's LAN IP on port 4000 automatically (same Wi-Fi;
  allow Node through Windows Firewall if asked). Override with `EXPO_PUBLIC_API_URL`.
- Not in Bengaluru? Tap the location at the top of Home → **Koramangala (demo)** to be near the demo pros.
- Demo pros start offline. Put one online from the provider app (coming next) or with the API:
  `POST /provider/online { "online": true, "lat": 12.9392, "lng": 77.6275 }`.
- The browser preview draws a schematic map; real maps (react-native-maps) render on the phone.

### Provider app

```powershell
npm run provider        # Metro on port 8082, so it can run next to the customer app
```

- Log in as a demo pro (`0000000101` … `0000000105`, already approved), or sign up with a new number:
  onboarding asks for name, services and ID, then waits for admin approval.
- Account → **Demo location** puts you in Koramangala, next to the demo customers.
- Home → tap the big switch to go online. Offers slide up with a 30-second ring; Accept or Skip.
- On a job: Start trip → I've arrived → enter the customer's start code → (repairs: send a quote) →
  enter the completion code.

Shared mobile code (UI kit, API client, auth, socket, map) lives in `packages/mobile-ui`.

### Admin panel

```powershell
npm run admin           # http://localhost:3000, sign in with +91 0000000001
```

- **Dashboard**: live jobs, pros online, jobs today (IST), pending KYC, average time to match, offer
  acceptance and "no pro found" rate. Refreshes every 10 s.
- **Providers**: approve / reject new sign-ups (Pending KYC), suspend approved pros.
- **Jobs**: filter by status; open a job to see every pro it was offered to (wave, distance, score,
  result, response time), the quote and the full event timeline.
- Security: the admin's token is kept in an httpOnly, SameSite=strict cookie and never reaches browser
  JavaScript. All data is fetched on the Next.js server; every server action re-checks the session, and the
  API re-checks the admin role. Set `API_URL` in `apps/admin/.env.local` if the API isn't on localhost:4000.

Demo logins (OTP is printed in the API console and returned as `devCode` in development):
- Admin: `+910000000001`
- Providers: `+910000000101` … `+910000000105` (approved, around Koramangala, Bengaluru)
- Customers: any phone number, e.g. `+919876543210`

## How dispatch works

```
customer books ──► job "searching"
   wave 1: top 5 pros within 3 km, 30 s to respond ──► first accept wins ──► "assigned"
   nobody accepted / everyone skipped
   wave 2: top 10 pros within 6 km, 30 s
   nobody ──► "no_provider" ──► customer adds a boost (₹) ──► new search round from wave 1
```

- **Candidates**: approved, online, has the skill, location fresh (<10 min), inside the radius, not already offered
  this job in this round, and (for instant jobs) not busy on another job.
- **Ranking** (`apps/api/src/dispatch/scoring.ts`): 50% proximity, 25% smoothed rating, 25% fairness
  (time since last job, so work rotates). Acceptance rate is *not* used: skipping an offer carries no penalty.
- **First accept wins** (`apps/api/src/dispatch/engine.ts`): provider row lock → job row lock → conditional
  `UPDATE jobs … WHERE status = 'searching'`. Concurrent accepts queue on the job lock; only the first
  succeeds, the rest get `409 already_taken`, and every other open offer is revoked over Socket.io.
- **Empty waves are skipped instantly**; if everyone in a wave skips, the next wave starts immediately.
- **Crash-safe**: on start the server resumes timers for searches that were in flight.
- Scheduled bookings use the same engine with wider radii and minutes (not seconds) to respond.

## Pricing

- `fixed`: rate-card price (e.g. AC jet-spray ₹599).
- `visit_quote`: visit fee up front; after inspection the pro sends an itemised quote; the customer approves
  (pays visit + quote) or declines (pays the visit fee only).
- `boost`: the only bidding: when no pro is found, the customer raises the offer and the search restarts.

## Job lifecycle

`searching → assigned → en_route → arrived → in_progress (start OTP) → [quote_pending → in_progress] → completed (end OTP)`

Customers can cancel while `searching`, `no_provider`, `assigned` or `en_route`.
Every transition is written to `job_events` (the timeline shown in the apps and admin).

## API overview

| Method | Path | Who |
|---|---|---|
| POST | `/auth/otp/request`, `/auth/otp/verify` | anyone |
| GET | `/catalog/categories`, `/catalog/categories/:slug/services`, `/catalog/services/:id` | anyone |
| POST/GET | `/jobs`, `/jobs/:id`, `/jobs/:id/cancel`, `/jobs/:id/boost`, `/jobs/:id/quote/approve\|decline`, `/jobs/:id/rate` | customer |
| POST/GET | `/provider/profile`, `/provider/me`, `/provider/online`, `/provider/location` | provider |
| GET/POST | `/provider/offers`, `/provider/offers/:id/accept\|skip` | provider |
| POST | `/provider/jobs/:id/en-route\|arrived\|start\|quote\|complete` | provider |
| GET/POST | `/admin/stats`, `/admin/providers`, `/admin/providers/:id/approve\|reject\|suspend`, `/admin/jobs` | admin |

Socket.io (connect with `{ auth: { token } }`): server emits `offer:new`, `offer:revoked`, `job:updated`,
`job:search_progress`, `provider:location`; providers emit `provider:location`.

## Security

- Phone OTP login (HMAC-hashed codes, 5-minute expiry, 5 attempts, rate-limited), JWT (HS256) with role checks.
- Admins can't self-register; providers can't go online until an admin approves their KYC.
- Prices, OTPs and job state are decided by the server only; all input validated with Zod.
- Providers see only the area until they accept; customers never see provider phone numbers.
- Helmet headers, CORS allow-list, JSON body size limit, parameterised SQL everywhere.
