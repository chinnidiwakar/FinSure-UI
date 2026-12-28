# FinSureUI

A modern, Sure-inspired web frontend for **FinOS**, a self-hosted personal finance backend.

**Stack:** React 18 · TypeScript · Vite · Tailwind CSS · TanStack Query · Recharts · React Router

## Requirements

- Node.js 20+ (22 recommended; matches `Dockerfile`)
- A running **FinOS** backend. No server URL is hardcoded—configure your FinOS URL directly on the **Login** screen or change it anytime in **Settings**.

## Development

```bash
npm install
npm run dev
```

To connect the local Vite dev server to a FinOS backend, point Vite's proxy at it (same-origin cookies, no CORS setup) and leave the Login screen **Server** field blank:

```bash
# .env.local (gitignored) or shell env
VITE_FINOS_TARGET=https://your-finos-server.example.com
# or FINOS_API_URL=https://your-finos-server.example.com
npm run dev
```

Using the Login screen's Server field for a **different origin** only works when that FinOS deployment allows the UI origin via `CORS_ORIGINS` and can store a cross-site session cookie; the Vite proxy avoids both issues for local dev.

## Verification & Build

```bash
npm run typecheck
npm run build
npm run test
```

To regenerate TypeScript API types from a running or exported FinOS OpenAPI schema:

```bash
FINOS_OPENAPI_URL=http://localhost:8000/openapi.json npm run gen:api
```

## Deployment

No personal domain, IP, or API key is committed in this repository. All deployment modes read your FinOS backend URL from environment variables or secrets at runtime.

### Option A: Local Docker (with local or remote FinOS backend)

1. Copy `.env.example` to `.env` and set your backend URL (no trailing slash):
   ```env
   FINSURE_PORT=3005
   FINOS_API_URL=http://api:8000
   # Set TRUST_PROXY=1 if terminating HTTPS at nginx/Caddy/Cloudflare in front of FinSureUI
   TRUST_PROXY=0
   ```
   - Same Docker network as FinOS: `http://api:8000` (uses the `finos_internal` network defined in `docker-compose.yml`).
   - FinOS running on your host machine: `http://host.docker.internal:8000`.
   - Remote FinOS server: `https://your-finos-backend.example.com`.
2. Build and start (`Dockerfile` copies `.npmrc` for clean `npm ci` inside `node:22-alpine`):
   ```bash
   docker compose up -d --build
   ```
3. Open `http://127.0.0.1:3005` (or your configured `FINSURE_PORT`). `server.mjs` serves the React SPA and proxies `/api/v1/*` and `/v1/*` to `FINOS_API_URL`, keeping session cookies same-origin with zero CORS setup.

### Option B: Cloudflare Workers + FinOS Backend (local via Tunnel or remote)

`wrangler.jsonc` runs `worker.js` in front of the static Vite bundle (`./dist`) so `/api/v1/*`, `/v1/*`, and `/health` are proxied same-origin to your FinOS backend.

1. Expose your FinOS backend over HTTPS (if it runs locally on a home server, use **Cloudflare Tunnel** / `cloudflared` pointing a hostname like `api.example.com` to `http://localhost:8000`).
2. Build `FinSureUI`:
   ```bash
   npm ci
   npm run build
   ```
3. Authenticate and deploy to Cloudflare Workers:
   ```bash
   npx wrangler login
   npx wrangler deploy
   ```
4. Set your FinOS backend URL as a Worker secret (never committed to Git):
   ```bash
   npx wrangler secret put FINOS_API_URL
   # Enter: https://your-finos-backend.example.com   (no trailing slash)
   ```
5. Recommended Cloudflare dashboard settings:
   - **Cache Rule**: Bypass cache when `URI Path starts with /api/` (and `/v1/`).
   - **WAF Skip Rule (for mobile SMS forwarding)**: If `FinSureMobile` hits a Bot Fight Mode challenge, skip WAF checks for `URI Path starts with /api/v1/ingest/sms` (that route is already protected by the per-person `X-API-Key`).
6. Point **`FinSureMobile`** at `https://your-finsure-domain.example.com/api` (or your backend hostname directly) on the Login screen or in Settings.

> **Note:** Users on the web UI can also override the backend URL anytime on the **Login** screen or in **Settings** (stored only in browser `localStorage`).

## Key Features

- **Dashboard**: Net worth overview, recent activity, spending trends, and Insights & Pulse review alerts.
- **Transactions**: Search, URL-synced filters (account, category, tag, date range, `Needs review`), inline categorization, **Duplicate Merge Review Banner**, **Transaction Splits**, **Tags**, **Receipt Attachments**, CSV export, manual transaction deletion, and neutral/forex display for unsettled foreign-currency charges.
- **Spend & Cashflow**: **Sankey Cashflow Chart**, monthly **Budgets** with overspend alerts, category drill-downs, and merchant breakdown.
- **Bills & Recurring**: Due/upcoming grouping (color-coded overdue/paid/due-soon sidebar status), `Rent` bill kind/category support, inline reclassification, and **Recurring Price-Change Alerts**.
- **Accounts & Loans**: Bank/credit card/wallet cards with **90-day Sparklines**, **Savings Goals & Account Pledges**, and **Loans & EMI Tracker** with full amortization schedules.
- **Reports & Retirement**: Cash flow, net worth history, reconciliation bridge, counterparties, and **Retirement / FIRE Planner** with inflation-adjusted projection chart & one-click *Use current net worth*.
- **Insurance**: Policy vault with **Auto-fill from PDF** (HDFC ERGO & LIC), document upload with **Parse & Verify**, one-click **Accept / Accept all / Use PDF** for missing/conflicting fields, and consolidated provenance view (`Verified by document`, `Conflict`, `Manual only`).
- **Portfolio & Connections**: Gold/NPS/MF/Equity/Zerodha P&L, Groww & MFCentral connectors, and MCP OAuth grant management.
- **Settings**: Runtime-configurable FinOS server URL, **Two-Factor Authentication (TOTP MFA)** with 8 recovery codes + login challenge, **Web Push Notifications** (`public/sw.js`), **Invite Codes UI** + global signup ON/OFF toggle (admin), **Full ZIP Backup Export & Restore**, **Category Rule Dry-Run Preview**, theme/AMOLED unified dark canvas, and read-only workspace summary sidebar.
