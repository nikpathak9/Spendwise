# Spendwise

**Your money. A clearer view.**

A personal expense tracker that turns payment-alert emails into a readable monthly picture. Understand spending by category and merchant, keep bank accounts and credit cards separate, and open any total to see the individual payments behind it.

Built with **Next.js · React · TypeScript · Supabase · Gmail API**.

![Spendwise landing page with a dark green theme and an illustrative spending preview](docs/images/landing.jpg)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Setup guide](docs/SETUP.md) · [Architecture](docs/ARCHITECTURE.md)

## Features

| Area                 | What you can do                                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**         | See captured monthly spending, weekly activity, bank/card totals, recent payments and items needing attention.                               |
| **Spending**         | Explore category and merchant totals, payment counts and shares. Filter by month, account and currency, then drill into individual payments. |
| **Accounts & cards** | Name bank accounts and credit cards, link matching payment sources, and review each account's activity separately.                           |
| **Gmail imports**    | Connect multiple inboxes, import supported payment alerts, recover older months and inspect payment-email details.                           |
| **Transactions**     | Add or edit payments, search merchants and references, filter categories and payment methods, and import/export CSV files.                   |
| **Review**           | Resolve uncertain recipients, categories and card identities; preview bulk category changes; review possible duplicates and undo merges.     |
| **Budgets**          | Add optional monthly INR limits to selected categories and follow spent/remaining amounts. Actual spending works without setting a budget.   |

The interface adapts to desktop and mobile, with colourful category icons, keyboard-accessible controls and motion that respects reduced-motion preferences.

## Screenshots

All screenshots use the built-in demo or illustrative sample data. They contain no connected inboxes or personal financial records. Click an image to view it at full size.

<details open>
<summary><strong>Monthly overview</strong> — spending, payment sources and recent activity</summary>

![Spendwise demo overview showing monthly spending, calendar-week activity, account totals and recent payments](docs/images/overview.jpg)

</details>

<details>
<summary><strong>Spending</strong> — categories, payment counts and monthly comparisons</summary>

![Spending page showing category totals, distinct coloured icons and the comparison coverage notice](docs/images/spending.jpg)

</details>

<details>
<summary><strong>Transactions</strong> — searchable history with category and payment-method filters</summary>

![Transaction history with sample merchants, categories, payment methods, dates and amounts](docs/images/transactions.jpg)

</details>

<details>
<summary><strong>Optional budgets</strong> — category limits and progress</summary>

![Budget page showing optional category limits, spending progress and remaining amounts](docs/images/budgets.jpg)

</details>

## How it works

1. **Create a workspace.** Continue with Google to sign in. Signing in alone does not grant Gmail access.
2. **Bring in payments.** Connect the Gmail inboxes that receive payment alerts, import a CSV or add entries manually.
3. **Read and organise.** Supported emails supply payment amounts, merchants and available funding details. Saved merchant rules and supported aliases suggest categories.
4. **Review and explore.** Resolve uncertain records, link accounts/cards, and browse the payments behind every category or merchant total.

Gmail syncing is **manual plus one automatic job per connected inbox per Indian calendar day while the app is open and visible**. A job can process multiple pages. There is no background sync when the app is closed, and new payments appear after a sync.

## Quick start

Use **Node.js 22+** and npm. From the project directory:

```sh
npm ci
npm run dev
```

If the app is already running on port 3000, reuse that server.

| Local route                                             | Purpose                                                                                |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [127.0.0.1:3000](http://127.0.0.1:3000)                 | Landing page when signed out; your workspace when signed in.                           |
| [127.0.0.1:3000/demo](http://127.0.0.1:3000/demo)       | Explore the app using isolated sample data. No Supabase or Gmail credentials required. |
| [127.0.0.1:3000/welcome](http://127.0.0.1:3000/welcome) | Preview the public landing page, including while signed in.                            |

Demo data stays in this browser's local storage and is never copied into a signed-in account. A real workspace starts with no expenses or budget limits.

### Connect your own accounts

Follow the [setup guide](docs/SETUP.md) to create a Supabase project, apply the database migrations and configure Google sign-in and Gmail access.

The repository includes an empty [`.env.example`](.env.example). Create `.env.local` from it and supply your own values:

| Variable                               | Purpose                                            | Visibility           |
| -------------------------------------- | -------------------------------------------------- | -------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL                               | Browser              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key                           | Browser              |
| `SUPABASE_SECRET_KEY`                  | Privileged database access for server integrations | Server only          |
| `APP_URL`                              | App origin; locally `http://127.0.0.1:3000`        | Server configuration |
| `GOOGLE_CLIENT_ID`                     | OAuth client for the Gmail connection              | Server configuration |
| `GOOGLE_CLIENT_SECRET`                 | Gmail OAuth client secret                          | Server only          |
| `TOKEN_ENCRYPTION_KEY`                 | Key used to encrypt stored Gmail refresh tokens    | Server only          |

Google **sign-in** credentials are configured in Supabase's Google provider settings. The Google client in `.env.local` is for the separate **Gmail connection**; the two flows use different callbacks. The setup guide explains both.

## Privacy and data handling

- **Separate consent:** choose whether to connect Gmail after signing in. Read-only permission covers the mailbox; payment-alert searches are an application filter, not a narrower Google permission.
- **Read-only email access:** Spendwise cannot send, edit or delete Gmail messages. Disconnecting revokes Gmail access and retains imported payments.
- **Per-user storage:** authenticated workspace data uses Supabase ownership rules. Gmail refresh tokens are encrypted on the server with AES-256-GCM and are not returned to the browser.
- **Private configuration:** environment files, credentials, agent instructions, local databases and generated output are ignored by Git. `.env.example` contains no credentials. Keep personal exports in the ignored `exports/` directory.

## Understanding the totals

Spending reports **captured expense records**, not a live bank balance, credit-card balance or complete bank statement.

- Income, own-account transfers, card-bill repayments classified as transfers, excluded emails and merged duplicate records do not inflate spending.
- Refunds are shown separately. Payments awaiting review remain included until corrected or excluded.
- Amounts retain their original currency and precision. There is no automatic exchange-rate conversion or addition of foreign amounts to INR totals.
- Debit cards need an explicit link to their parent bank account. Credit-card alerts need a matching registered card; incomplete or conflicting details remain unassigned or in review.
- Monthly change amounts and percentages are shown only when the required email-scan coverage is verified. A completed scan still covers matching alerts, not every possible payment.

## Tech stack and structure

| Layer                  | Technology                                        |
| ---------------------- | ------------------------------------------------- |
| Application            | Next.js App Router, React, TypeScript             |
| UI                     | Feature-scoped CSS, Lucide icons, Recharts        |
| Identity & persistence | Supabase Auth and PostgreSQL                      |
| Email integration      | Gmail API and Google OAuth, processed server-side |
| Validation & tests     | Zod, Node.js test runner, tsx, Prettier           |

```text
app/                 Routes, server endpoints and root layout
components/          One public component per file, grouped by feature
hooks/               Focused React state, effects and actions
services/            Browser networking and persistence
lib/                 Pure domain rules and server integrations
styles/              Shared theme and feature styles
types/               Shared contracts
supabase/migrations/ Database schema and security migrations
supabase/tests/      Database regression checks
tests/               Parsing, financial rules and workflow tests
docs/                Setup, implementation notes and screenshots
```

`components/workspace/workspace.tsx` composes screens and wires actions. Feature markup belongs in components, state/effects in hooks, browser requests in services, and calculations/validation in `lib/`. Privileged integrations remain server-side. See the [architecture notes](docs/ARCHITECTURE.md) for account matching, import safety, daily syncing, review and duplicate handling.

## Development commands

| Command                | Purpose                                                |
| ---------------------- | ------------------------------------------------------ |
| `npm run dev`          | Start the local development app.                       |
| `npm run typecheck`    | Check TypeScript types and unused declarations.        |
| `npm test`             | Run application regression tests.                      |
| `npm run format:check` | Check formatting.                                      |
| `npm run format`       | Format source files.                                   |
| `npm run setup:check`  | Verify configured Supabase access and required tables. |
| `npm run build`        | Create a production build.                             |
| `npm start`            | Serve a completed production build.                    |

Database regression scripts under `supabase/tests/` are separate from `npm test`; run them against a suitable test database. For deployment configuration, see [Deploying Spendwise](docs/SETUP.md#deployment).

## CSV import

Required columns are `date`, `merchant` and `amount`. Optional columns include `category`, `method`, `account`, `kind`, `reference`, `card_type`, `payer_upi_id` and `currency`.

```csv
date,merchant,amount,category,method,account,kind,currency
2026-12-08,Sample Grocery Store,850.50,Groceries,UPI,Sample bank,expense,INR
2026-12-08,Sample Subscription,9.99,Subscriptions,Card,Sample card,expense,USD
```

Use valid `YYYY-MM-DD` dates and positive decimal amounts in the specified currency; omitted currency defaults to INR. Files are limited to 2 MB. See the [CSV reference](docs/SETUP.md#csv-reference) for accepted methods, kinds and round-trip limitations.

## Current limits

Payment email formats vary. Unsupported, missing, delayed or ambiguous alerts may be skipped or require review. The importer checks for completed-payment evidence and rejects promotions, reminders, statements, OTPs and failed/pending payment messages; review remains necessary.

Spendwise currently has no direct bank/NPCI transaction feed, closed-app sync worker, EMI tracking, PDF statement parser, automatic refund-to-purchase matching or exchange-rate conversion. The app tracks the supported alerts and records you supply.
