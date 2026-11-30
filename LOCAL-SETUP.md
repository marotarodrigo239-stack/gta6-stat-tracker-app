# Local Setup Checklist

Everything you need to clone, run, and deploy GTA6StatTracker yourself.

## 1. Files to copy from this repo (exhaustive list)

Copy **all** of the following into a new empty folder on your machine (e.g., `C:\dev\gta6-stattracker\`):

### Source code
- `app/api/[[...path]]/route.js`          - backend (all endpoints)
- `app/u/[username]/page.js`              - public profile
- `app/dashboard/page.js`                 - dashboard
- `app/layout.js`                         - root layout
- `app/page.js`                           - landing
- `app/globals.css`                       - theme
- `lib/api.js`                            - fetch helper
- `lib/utils.js`                          - cn() helper
- `hooks/use-toast.js`                    - shadcn toast
- `components/ui/*`                       - shadcn components (all 50 files)

### Config
- `package.json`
- `yarn.lock`                             - lockfile (commit it)
- `next.config.js`
- `tailwind.config.js`
- `postcss.config.js`
- `jsconfig.json`
- `components.json`                       - shadcn config
- `.env.example`                          - copy to .env.local and edit
- `.gitignore`
- `setup.ps1`                             - Windows installer
- `docker-compose.yml`                    - Optional local Mongo
- `README.md`

**Do NOT copy:** `node_modules/`, `.next/`, `.env` (the one with server-specific URLs).

## 2. Quick start (Windows)

```powershell
# From the project folder
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

The script will:
1. Check Node.js is installed (18+).
2. Install deps (yarn if available, else npm).
3. **Prompt you for a port** (default: `3100`, avoids port 3000 collision).
4. Prompt you for MongoDB (Atlas or local).
5. Generate a secure `AUTH_SECRET`.
6. Set `NEXT_PUBLIC_BASE_URL` to match your chosen port.
7. Optionally start a local MongoDB via Docker.
8. Start `next dev` on `http://localhost:<your-port>` (default 3100).

## 3. Quick start (Mac / Linux)

```bash
cp .env.example .env.local
# Edit .env.local:
#   - MONGO_URL (mongodb://localhost:27017 or mongodb+srv://... from Atlas)
#   - AUTH_SECRET=$(openssl rand -hex 32)
# NEXT_PUBLIC_BASE_URL is already set to http://localhost:3100

yarn install          # or: npm install
yarn dev:local        # runs on port 3100
# -> or any custom port:  yarn next dev --port 3200
```

App is live on **http://localhost:3100**.

## 4. First smoke-test

1. Go to **http://localhost:3100** -> demo seed runs automatically in the background.
2. Click **View demo profile** or search `VinnyLeone` -> you should see stats.
3. Click **Sign in**, enter any email (e.g. `me@test.com`), click **Send magic link**.
4. Copy the shown magic-link URL, click **Open magic link & sign in** -> you land on `/dashboard`.
5. Go to tab **Add snapshot** -> click **Fill with demo values** -> **Save snapshot**.
6. Go to tab **Upgrade** -> **Upgrade now (mock)** -> wait ~1.5s -> account becomes **PRO**.
7. Go back to **Overview** -> historical chart is now unlocked.
8. Go to tab **Leaderboard** -> try different metrics.

## 5. Deploy to Vercel + Atlas

See full walkthrough in `README.md` section "Deploy to Vercel + MongoDB Atlas".

TL;DR:
```bash
git init && git add . && git commit -m "init"
git remote add origin https://github.com/<you>/gta6-stattracker.git
git push -u origin main
# Then import into vercel.com/new and set env vars:
#   MONGO_URL, DB_NAME, NEXT_PUBLIC_BASE_URL, AUTH_SECRET
```
