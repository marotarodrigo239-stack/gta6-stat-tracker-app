# GTA6StatTracker

> The #1 community-powered stat tracker for **Grand Theft Auto 6** (release: **November 19, 2026**).
> Track KD, earnings, missions, heists, leaderboards - and historical snapshots (Pro-only).

![GTA6StatTracker](https://img.shields.io/badge/Status-MVP%20ready-ec4899) ![Next.js](https://img.shields.io/badge/Next.js-14-black) ![MongoDB](https://img.shields.io/badge/MongoDB-7-green) ![Tailwind](https://img.shields.io/badge/Tailwind-3-blue)

---

## TL;DR - Run locally in 30 seconds

> The local dev server runs on **port 3100** by default (so it won't clash with another project already using port 3000). You can pick any free port when running `setup.ps1`.

```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy Bypass -File .\setup.ps1
# The script will prompt you for a port (default: 3100)
```

```bash
# Mac / Linux
cp .env.example .env.local
# Edit .env.local: set MONGO_URL (Atlas or local) + AUTH_SECRET
# NEXT_PUBLIC_BASE_URL is already set to http://localhost:3100
yarn install && yarn dev:local
# or on a different port:  yarn next dev --port 3200
```

Open **http://localhost:3100** -> search a demo player (`VinnyLeone`, `LuciaReyes`, `JasonDuval`, `CayoKing`, `NightRider`) or sign in with any email (MOCK magic link returned in the UI).

### Changing the port manually

1. Edit `package.json` -> script `dev:local` -> change `--port 3100` to your port.
2. Edit `.env.local` -> `NEXT_PUBLIC_BASE_URL=http://localhost:<your-port>`.
3. Run `yarn dev:local`.

---

## What's in the MVP

| # | Feature | Tier | Status |
|---|---------|------|--------|
| 1 | **Public lookup** `/u/[username]` - latest stats + paywall teaser | Free | [OK] |
| 2 | **Magic-link auth** (email only, MOCK - link shown in UI) | - | [OK] |
| 3 | **Dashboard** with Overview + Add Snapshot + History | Free/Pro | [OK] |
| 4 | **Leaderboard** global top 20, sortable by Money / KD / RP / EPM | Free | [OK] |
| 5 | **Pricing page** Free vs Pro $9.99/mo | - | [OK] |
| 6 | **Stripe MOCK** checkout -> confirm -> `isPro=true` | - | [OK] |
| 7 | **Historical charts** multi-axis (money/KD/RP over time) via Recharts | **Pro** | [OK] |
| 8 | **Demo seed** 5 demo users x 14 daily snapshots (auto on first load) | - | [OK] |
| 9 | **Scroll-driven animations** reveals, parallax glows, scroll progress bar, page transitions | - | [OK] |
| 10 | **OCR screenshot scan** (beta) — drop a stats screenshot, values pre-fill the form (in-browser, no upload) | - | [OK] |

### Tracked stats (per snapshot)
- Total money earned ($)
- EPM (earnings per hour, $/h)
- Rank / RP
- Player kills / Player deaths -> **KD ratio auto-computed**
- Missions completed + success rate
- Heists completed + success rate
- `capturedAt` timestamp

---

## Stack

- **Next.js 14** (App Router) + React 18
- **MongoDB** (native driver, no ORM - simple UUID-based docs)
- **Tailwind CSS** + **shadcn/ui** (pre-installed in `/components/ui/`)
- **Recharts** for historical graphs
- **sonner** for toasts
- **Zod** + **react-hook-form** (available, ready to plug for stricter validation)
- Stripe & email are currently **MOCKED** - swap-in ready when credentials are provided

---

## Folder structure

```
gta6-stattracker/
├── app/
│   ├── api/
│   │   └── [[...path]]/
│   │       └── route.js          # ALL backend endpoints (auth, stats, billing mock, leaderboard)
│   ├── u/
│   │   └── [username]/
│   │       └── page.js           # Public profile page (Free tier)
│   ├── dashboard/
│   │   └── page.js               # Private dashboard (5 tabs)
│   ├── layout.js                 # Root layout + dark theme + Toaster
│   ├── template.js               # Page-enter transition (replays on navigation)
│   ├── page.js                   # Landing + search + login modal
│   └── globals.css               # Theme tokens + GTA neon effects + animations
├── components/
│   ├── animate.jsx               # Reveal / ScrollProgress / Parallax (scroll-driven, no deps)
│   ├── ocr-scan.jsx              # Screenshot OCR upload (tesseract.js, runs in the browser)
│   └── ui/                       # shadcn/ui components (pre-installed)
├── hooks/
│   └── use-toast.js
├── lib/
│   ├── api.js                    # fetch wrapper with Bearer token (client-side)
│   ├── ocr.js                    # OCR text -> stats fields parsing (pure, testable)
│   └── utils.js                  # cn() helper
├── .env.example                  # Copy to .env.local
├── components.json               # shadcn config
├── docker-compose.yml            # Optional local MongoDB
├── jsconfig.json                 # Path aliases (@/*)
├── next.config.js
├── package.json
├── postcss.config.js
├── setup.ps1                     # Windows one-shot install script
└── tailwind.config.js
```

---

## Backend API reference

All routes are under `/api/*`. Authenticated routes require header `Authorization: Bearer <sessionToken>`.

### Auth (MOCK magic link)
| Method | Route | Body / Query | Purpose |
|---|---|---|---|
| POST | `/api/auth/magic-link` | `{ email, username? }` | Creates a magic-link token. **Returns the link directly in the response** (no SMTP). |
| GET  | `/api/auth/verify` | `?token=...` | Consumes the token, creates/finds user, returns `{ sessionToken, user }`. |
| GET  | `/api/auth/me` | - | Returns current user (requires Bearer). |
| POST | `/api/auth/logout` | - | Deletes current session. |

### Stats
| Method | Route | Purpose |
|---|---|---|
| POST | `/api/stats/snapshot` | Save a new snapshot (authed). KD auto-computed. |
| GET  | `/api/stats/history` | All my snapshots, sorted asc. |
| GET  | `/api/stats/me` | My user + latest snapshot + total count. |
| DELETE | `/api/stats/snapshot/:id` | Remove a snapshot I own. |

### Public
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/users/:username` | Public profile (user + latest snapshot, no auth). |
| GET | `/api/search?q=...` | Username autocomplete. |
| GET | `/api/leaderboard?metric=money\|kd\|rp\|epm` | Top 20 by metric (no auth). |
| POST | `/api/seed-demo` | Idempotent demo seed (5 users x 14 snapshots). |

### Billing (MOCK)
| Method | Route | Purpose |
|---|---|---|
| POST | `/api/billing/checkout` | Creates a mock Stripe checkout session. |
| POST | `/api/billing/confirm` | Simulates successful payment -> `isPro=true`. |
| POST | `/api/billing/downgrade` | Flips user back to Free (for testing). |
| POST | `/api/billing/webhook` | Placeholder for real Stripe webhook. |

---

## Deploy to Vercel + MongoDB Atlas

### 1) Create a MongoDB Atlas cluster (free M0 is enough)
1. Sign up at https://www.mongodb.com/atlas
2. Create a free M0 cluster.
3. Database Access -> add user (remember password).
4. Network Access -> **Allow access from anywhere** (`0.0.0.0/0`) while Vercel IPs are dynamic.
5. Clusters -> Connect -> Drivers -> copy the connection string, e.g.
   ```
   mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

### 2) Push the repo to GitHub
```bash
git init
git add .
git commit -m "GTA6StatTracker MVP"
git remote add origin https://github.com/<you>/gta6-stattracker.git
git push -u origin main
```

### 3) Import in Vercel
1. https://vercel.com/new -> pick your GitHub repo.
2. Framework preset: **Next.js** (auto-detected).
3. Environment variables (Settings -> Environment Variables):
   | Key | Value |
   |---|---|
   | `MONGO_URL` | your Atlas connection string |
   | `DB_NAME` | `gta6stattracker` |
   | `NEXT_PUBLIC_BASE_URL` | `https://<your-project>.vercel.app` |
   | `AUTH_SECRET` | 64 hex chars (run `openssl rand -hex 32`) |
4. Deploy. First build takes ~2 min.
5. After deploy, hit `POST /api/seed-demo` once to seed demo players (or just load `/` which auto-seeds).

### 4) Custom domain (optional)
Settings -> Domains -> add your domain and follow Vercel's DNS instructions.

---

## Switching from MOCK to real services

Everything is **env-driven** — no code changes needed. Each integration switches
from MOCK to REAL automatically when its env vars are set (locally in `.env.local`,
or in Vercel -> Project -> Settings -> Environment Variables). `GET /api/config`
shows which mode each integration is running in.

### A) Real Stripe (subscriptions)
1. Create a Stripe account + a recurring **Product** at $9.99/mo. Copy its **Price ID** (`price_...`).
2. Set env vars: `STRIPE_SECRET_KEY` + `STRIPE_PRICE_ID`.
   -> `/api/billing/checkout` now creates a real hosted Checkout Session and the
   dashboard redirects to it. On return, `/api/billing/confirm` verifies the
   payment with Stripe before unlocking Pro.
3. (Recommended) Add a webhook in Stripe Dashboard -> Developers -> Webhooks:
   - Endpoint: `https://<your-domain>/api/billing/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.deleted`
   - Set `STRIPE_WEBHOOK_SECRET=whsec_...` -> signatures are verified (HMAC),
     Pro is granted on payment and revoked on subscription cancellation.

### B) Real magic-link email (Resend)
1. Create an API key at https://resend.com (free tier: 100 emails/day).
2. Set env vars: `RESEND_API_KEY` (+ optional `EMAIL_FROM` once your domain is verified).
   -> The link is emailed and never exposed in the API response. Clicking the
   link (`/?magicToken=...`) signs the user in automatically.

### C) Google OAuth
1. In Google Cloud Console, create OAuth credentials with redirect URI
   `https://<your-domain>/api/auth/callback/google`.
2. Set env vars: `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`.
   -> A "Continue with Google" button appears in the login modal. Accounts are
   matched by email (same user whether they sign in via Google or magic link).

---

## Data model (MongoDB collections)

```ts
users {
  id: string (UUID)
  email: string
  username: string (unique)
  displayName: string
  isPro: boolean
  proSince?: Date
  isDemo?: boolean
  createdAt: Date
}

sessions {
  token: string
  userId: string
  expiresAt: Date
  createdAt: Date
}

magicTokens {
  token: string
  email: string
  username?: string
  expiresAt: Date  // 15 min
  used: boolean
  createdAt: Date
}

snapshots {
  id: string (UUID)
  userId: string
  username: string
  capturedAt: Date
  money: number
  epm: number
  rp: number
  playerKills: number
  playerDeaths: number
  kd: number               // auto-computed
  missionsCompleted: number
  missionsSuccess: number
  heistsCompleted: number
  heistsSuccess: number
  createdAt: Date
}

checkoutSessions {
  id: string
  userId: string
  plan: 'pro_monthly'
  amount: 999
  currency: 'usd'
  status: 'pending' | 'paid'
  paidAt?: Date
  createdAt: Date
}
```

---

## Roadmap (post-MVP)

- [ ] Real Stripe + live webhook
- [ ] Real email (Resend) for magic link
- [ ] Google OAuth
- [ ] Crew tracking
- [ ] Custom alerts (email/push on KD drop, money milestone)
- [x] OCR import from in-game screenshot (beta - in-browser via tesseract.js, "Add snapshot" tab)
- [ ] Player comparison page
- [ ] Rockstar Social Club API integration (when available)
- [ ] Zod schemas on every POST route
- [ ] Rate limiting + CSRF

---

## License & credits

Not affiliated with Rockstar Games. *Grand Theft Auto 6* (c) Take-Two Interactive. Community project only.

Built in one-shot with Next.js 14 + MongoDB + shadcn/ui. Theme: neon pink & cyan.
