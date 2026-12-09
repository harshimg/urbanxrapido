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

## Getting started (after cloning)

### 1. Install the prerequisites

| Tool | Version | Why |
|---|---|---|
| [Git](https://git-scm.com/downloads) | any | to clone the repo |
| [Node.js](https://nodejs.org/) | 20.9 or newer (22 LTS recommended) | runs everything; npm comes with it |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | any recent | runs the PostgreSQL + PostGIS database |
| Expo Go app ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iPhone](https://apps.apple.com/app/expo-go/id982107779)) | latest (supports Expo SDK 58) | optional: to open the mobile apps on a phone. Without it you can use the browser. |

Open Docker Desktop and wait until it says it's running before you continue.

### 2. Clone and install

```bash
git clone https://github.com/harshimg/urbanxrapido.git
cd urbanxrapido
npm install
```

`npm install` at the root installs every app and package at once (it's an npm workspaces monorepo), so
don't run it inside the individual app folders.

### 3. Create the API's settings file

The real `.env` files aren't in git. Copy the example:

```powershell
# Windows (PowerShell)
Copy-Item apps/api/.env.example apps/api/.env
```

```bash
# macOS / Linux
cp apps/api/.env.example apps/api/.env
```

The example values work as-is on your own computer. For anything beyond local development, replace
`JWT_SECRET` with a long random string, for example the output of:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

(The admin panel needs no settings file; it talks to `http://localhost:4000` by default. To point it
elsewhere, copy `apps/admin/.env.example` to `apps/admin/.env.local` and edit `API_URL`.)

### 4. Start the database and load the demo data

```bash
npm run db:up                  # starts PostgreSQL + PostGIS in Docker on port 5433
npm run migrate -w @uxr/api    # creates the tables
npm run seed -w @uxr/api       # adds the service catalogue, an admin and 5 demo pros
```

All three commands are safe to run again. Your data is kept in a Docker volume between restarts.

### 5. Run the apps

Each one keeps running, so give each its own terminal window, all opened in the project folder.
Start the API first.

| Terminal | Command | Opens at |
|---|---|---|
| 1 | `npm run api` | http://localhost:4000 (API) |
| 2 | `npm run customer` | press **w** for the browser, or scan the QR code with Expo Go |
| 3 | `npm run provider` | press **w** for the browser (port 8082), or scan the QR code with Expo Go |
| 4 | `npm run admin` | http://localhost:3000 |

You only need the apps you want to try, but the API must always be running.

### 6. Try a full booking (about 5 minutes)

There are no real SMS messages in development. After you tap **Get code**, the 6-digit code is shown on
the login screen ("Dev mode: your code is …") and printed in the API terminal.

| Who | Phone number to log in with |
|---|---|
| Admin | `0000000001` (admin panel) |
| Demo pros | `0000000101` … `0000000105` (already approved, based in Koramangala, Bengaluru) |
| Customer | any other 10-digit number, e.g. `9876543210` |

1. **Provider app**: log in as `0000000101`. Go to **Account** and turn on **Demo location**, then go
   back to **Home** and tap the big switch to go **online**.
2. **Customer app**: log in with your own number. Tap the location at the top of Home, choose
   **Koramangala, Bengaluru (demo)**, then book any Plumber or Electrician service with **Find a pro now**.
3. **Provider app**: the job pops up with a 30-second timer. Tap **Accept job**.
4. Follow the job through: **Start trip** → **I've arrived** → type the 4-digit start code shown in the
   customer app → (for repairs, send a quote and approve it in the customer app) → type the completion
   code from the customer app.
5. **Admin panel**: open **Jobs** to see the booking, every pro it was offered to and its full timeline.
   Sign up a new pro in the provider app and approve them under **Providers**.

### Running tests

```bash
npm test
```

The tests need the database container running (`npm run db:up`). They create and use their own
`uxr_test` database, so your demo data is never touched.

### Stopping and resetting

```bash
npm run db:down                # stop the database (your data is kept)
docker compose down -v         # stop it AND delete all data; then repeat step 4 to start fresh
```

Press `Ctrl + C` in each app's terminal to stop it.

### Troubleshooting

| Problem | Fix |
|---|---|
| `npm run db:up` fails with "cannot connect to the Docker daemon" | Docker Desktop isn't running. Start it and wait until it's ready. |
| `port is already allocated` for 5433, or the API says port 4000 is in use | Something else is using the port. Stop it, or change `ports` in `docker-compose.yml` / `PORT` in `apps/api/.env`, and update `DATABASE_URL` to match. |
| API exits with `JWT_SECRET must be at least 32 characters` or a `DATABASE_URL` error | `apps/api/.env` is missing or incomplete. Redo step 3. |
| `relation "…" does not exist` | The tables weren't created. Run `npm run migrate -w @uxr/api`. |
| The phone app can't reach the server | Phone and computer must be on the **same Wi-Fi**. Allow Node.js through the Windows Firewall when asked. If it still fails, set the API address yourself, e.g. `$env:EXPO_PUBLIC_API_URL="http://192.168.1.20:4000"; npm run customer` (use your computer's IP). |
| Expo Go says the project needs a newer/older SDK | Update Expo Go from the app store. The apps use Expo SDK 58. |
| Expo asks to use another port | The other mobile app is already on that port. Answer **yes**; both apps still work. |
| A provider never receives offers | The pro must be **online**, approved, offer that service, and be within 6 km of the customer. Use **Demo location** in the provider app and **Koramangala, Bengaluru (demo)** in the customer app. |

## App notes

### Customer app

```powershell
npm run customer        # then scan the QR code with Expo Go, or press w for the browser
```

- On a phone, the app finds the API at your computer's LAN IP on port 4000 automatically (same Wi-Fi;
  allow Node through Windows Firewall if asked). Override with `EXPO_PUBLIC_API_URL`.
- Not in Bengaluru? Tap the location at the top of Home → **Koramangala, Bengaluru (demo)** to be near the demo pros.
- Demo pros start offline. Put one online from the provider app (see step 6 above).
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
