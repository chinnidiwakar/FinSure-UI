# FinSureUI

A modern, Sure-inspired web frontend for **FinOS**, a self-hosted personal finance backend.

**Stack:** React · TypeScript · Vite · Tailwind CSS · TanStack Query · Recharts · React Router

## Requirements

- Node.js 18+
- A running **FinOS** backend. No server URL is hardcoded—configure your FinOS URL directly on the **Login** screen or change it anytime in **Settings**.

## Development

```bash
npm install
npm run dev
```

For local dev proxying via Vite, you can optionally set `VITE_FINOS_TARGET` in a local `.env` file (see `.env.example`).

## Verification & Build

```bash
npm run typecheck
npm run build
```

To regenerate TypeScript API types from a running or exported FinOS OpenAPI schema:

```bash
npm run gen:api
```

## Key Features

- **Dashboard**: Net worth overview, recent activity, spending trends, and Insights & Pulse review alerts.
- **Transactions**: Search, URL-synced filters (account, category, date range, `Needs review`), inline categorization, CSV export, manual transaction deletion, and neutral/forex display for unsettled foreign-currency charges.
- **Bills & Recurring**: Due/upcoming grouping (with bills >60 days out collapsed into *Upcoming later*), `Rent` bill kind/category support, and inline reclassification.
- **Insurance**: Policy management with **Auto-fill from PDF**, document upload with **Parse & Verify**, and a consolidated field-by-field verification/provenance view (`Verified by document`, `Conflict`, `Manual only`).
- **Accounts, Spend, Reports & Portfolio**: Bank/credit card/wallet tracking, category spending analysis, and investment holdings with reconciliation feedback.
- **Settings**: Runtime-configurable FinOS server URL, theme/AMOLED unified dark canvas, and connection management.
