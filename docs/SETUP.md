# Setup guide

This guide connects a local Spendwise workspace to your own Supabase project and Gmail inboxes. To explore the interface without credentials, use the [demo instructions](../README.md#quick-start).

## 1. Prepare the local configuration

Install dependencies with `npm ci`. If `.env.local` does not already exist, copy the empty template:

```sh
cp .env.example .env.local
```

Set `APP_URL=http://127.0.0.1:3000`. Use that exact origin throughout the local setup; mixing `localhost` and `127.0.0.1` can separate the cookies used by the sign-in flow. The app's development redirect normalises the local alias to the configured origin.

Keep `.env.local` private. The two `NEXT_PUBLIC_SUPABASE_*` settings are used in the browser; privileged keys, OAuth secrets and the token-encryption key belong only in server configuration.

## 2. Set up Supabase

Create a Supabase project and fill in:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY=YOUR_SERVER_SECRET_KEY
```

The values above are placeholders. Legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are also supported by the app for existing projects.

Apply the files under [`supabase/migrations/`](../supabase/migrations/) in filename order:

| Migration                      | Adds                                                                 |
| ------------------------------ | -------------------------------------------------------------------- |
| `001_initial.sql`              | Transactions, preferences, Gmail connections and ownership policies. |
| `002_payment_sources.sql`      | Payment-source preferences.                                          |
| `003_duplicate_review.sql`     | Atomic duplicate-review operations.                                  |
| `004_transaction_currency.sql` | Currency-aware transaction constraints.                              |
| `005_account_registry.sql`     | Saved bank/card profiles.                                            |
| `006_gmail_auto_sync.sql`      | Server sync state and inbox leases.                                  |
| `007_gmail_daily_sync.sql`     | Shared daily automatic-sync limits.                                  |
| `008_bulk_review.sql`          | Atomic bulk-review operations.                                       |
| `009_import_coverage.sql`      | Monthly scan-coverage metadata.                                      |

Existing projects should apply only migrations that have not already been applied. These are schema migrations, not files to rerun every time the app starts.

In Supabase Auth's URL configuration:

- Set the local Site URL to `http://127.0.0.1:3000`.
- Add `http://127.0.0.1:3000/auth/callback` to the allowed redirect URLs.

Run the configuration check once the database and keys are ready:

```sh
npm run setup:check
```

The script checks configured access and required tables without printing credentials or transaction records. It does not replace a real sign-in and per-user access check.

## 3. Configure Google sign-in

App sign-in and Gmail reading are **separate consent flows**. Use separate Google OAuth clients to make their callbacks and responsibilities clear; both clients can belong to the same Google Cloud project.

For app sign-in:

1. Configure your Google project's consent screen and audience. Add the intended accounts as test users when the project's testing configuration requires them.
2. Create an OAuth client of type **Web application** for Spendwise sign-in.
3. Configure `http://127.0.0.1:3000` as the local authorised JavaScript origin.
4. Add the Supabase callback as an authorised redirect URI: `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. Copy the exact value from your Supabase project's Google provider settings.
5. Enable Google's provider in Supabase Auth and enter this client's ID and secret there. Keep the provider's normal verification protections enabled.
6. Select **Continue with Google** in Spendwise. Google returns to Supabase, which returns to the app's `/auth/callback` route and establishes the session.

Signing in requests identity access; it does not connect an inbox. The sign-in client's secret belongs in Supabase's provider configuration, not in browser code.

## 4. Configure Gmail access

In the Google Cloud project:

1. Enable **Gmail API**.
2. Configure the consent screen for the intended users and the read-only scope `https://www.googleapis.com/auth/gmail.readonly`.
3. Create a separate OAuth client of type **Web application** for Gmail.
4. Add the exact authorised redirect URI `http://127.0.0.1:3000/api/gmail/callback`.
5. Set this client's values in `.env.local`:

```dotenv
GOOGLE_CLIENT_ID=YOUR_GMAIL_OAUTH_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_GMAIL_OAUTH_CLIENT_SECRET
```

Generate a 32-byte token-encryption key:

```sh
openssl rand -hex 32
```

Save the resulting 64 hexadecimal characters as `TOKEN_ENCRYPTION_KEY` in `.env.local`. Keep this key stable and private: replacing it makes existing encrypted Gmail refresh tokens unreadable.

The callbacks are intentionally different:

| Flow             | Callback configured with Google                         | Credentials stored in                |
| ---------------- | ------------------------------------------------------- | ------------------------------------ |
| Google sign-in   | `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` | Supabase's Google provider settings. |
| Gmail connection | `http://127.0.0.1:3000/api/gmail/callback`              | Server environment variables.        |

Google publishing, testing-user and restricted-scope requirements depend on how the app is distributed. Complete the appropriate Google consent and verification configuration before making the integration available to other users.

## 5. Connect and import

Use the existing development server at `http://127.0.0.1:3000`. On a fresh checkout, start it with `npm run dev`; do not start a second instance if port 3000 is already serving the app.

1. Sign in and open **Settings**.
2. Connect each Gmail inbox that receives your payment alerts. Approve Gmail access separately for each account.
3. Use **Sync latest payments** to import recent supported alerts.
4. Use **Import history** for a particular older month. Keep the page open until the scan finishes.
5. Check **Review**, then name/link the bank and card profiles in **Accounts** as needed.

Imported alerts do not create a verified credit-card profile automatically. Add the card you own and link matching sources; debit cards need a link to their parent bank account. Missing details remain unassigned rather than inventing another card.

Manual syncing stays available. The automatic scheduler starts at most one job per inbox per Indian calendar day while the app is open and visible; large jobs can continue through several pages. It does not run as a closed-app background service.

Read-only Gmail permission covers the mailbox. Spendwise searches for payment alerts and cannot send, edit or delete emails. Disconnecting revokes access but retains imported records.

## Troubleshooting

| Symptom                              | Check                                                                                                             |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Google sign-in is unavailable        | The public Supabase URL/key and Supabase's enabled Google provider.                                               |
| OAuth reports a redirect mismatch    | The exact callback for the relevant flow, including scheme, hostname, port and path.                              |
| Sign-in returns without a session    | Use the same local origin for sign-in and callback; check `APP_URL` and Supabase's allowed redirect.              |
| Gmail connection fails               | Gmail API enablement, consent/test-user configuration and the Gmail client's server variables.                    |
| An inbox needs reconnection          | Reauthorise that inbox; provider testing settings, revoked access or an expired token can interrupt syncing.      |
| An old month's purchases are missing | Complete that month's history import and check review/excluded records and card-source assignments.               |
| A monthly comparison is unverified   | Both periods need the required completed monthly email scans. Latest/daily scans do not certify monthly coverage. |

Unsupported bank email formats may require parser changes and redacted examples. A successful scan checks the matching alerts; it does not guarantee a complete bank ledger.

## CSV reference

Required headers: `date,merchant,amount`.

Optional headers: `category,method,account,kind,reference,card_type,payer_upi_id,currency`.

| Field          | Accepted values / format                                                              |
| -------------- | ------------------------------------------------------------------------------------- |
| `date`         | Valid `YYYY-MM-DD`.                                                                   |
| `amount`       | Positive decimal amount using the currency's supported precision.                     |
| `method`       | `UPI`, `Card`, `Bank transfer`, `Cash`; defaults to `UPI`.                            |
| `kind`         | `expense`, `income`, `refund`, `transfer`; defaults to `expense`.                     |
| `currency`     | A supported code from [`types/currency.ts`](../types/currency.ts); defaults to `INR`. |
| `card_type`    | `debit` or `credit`, only with method `Card`.                                         |
| `payer_upi_id` | Your explicitly identified payer UPI ID, only with method `UPI`.                      |

Quoted cells are supported. Files are limited to 2 MB. Export includes currency explicitly and neutralises formula-like cell text; such text acquires an apostrophe on reimport. Records without references are not automatically deduplicated across CSV imports.

## Deployment

Deploy Spendwise as a Next.js application with server-route support, such as a compatible Node.js host or Vercel deployment. A static export alone cannot run the authenticated Gmail/server integrations.

1. Configure the environment variables on the host and keep server-only secrets out of browser/public variables.
2. Set `APP_URL` to the deployed HTTPS origin, with no trailing slash.
3. Set the production Supabase Site URL and add `https://YOUR_APP_DOMAIN/auth/callback` to the allowed redirects.
4. Add `https://YOUR_APP_DOMAIN/api/gmail/callback` to the Gmail OAuth client's redirects, and configure the production origin for sign-in as appropriate. The Google sign-in redirect to Supabase remains that project's Supabase callback.
5. Apply pending database migrations, build the app and verify sign-in, inbox consent and owner isolation using your deployment.

No deployment is provisioned by this repository. Deploying the app does not add a closed-app sync worker; that would require a separate durable background integration.
