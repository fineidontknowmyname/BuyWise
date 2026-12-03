# BuyWise

> **Plan smarter. Buy wiser.**

BuyWise is a modern personal finance and purchase planning web application designed to help you organize accounts, manage discretionary spending budgets, and evaluate purchase goals with intelligent decision rules.

---

## Architecture

- **Backend:** Go 1.27.4 or later, standard library `net/http` web service bound to `127.0.0.1:8080` for local development, `pgx` driver, plain SQL migrations.
- **Frontend:** SvelteKit 3, Svelte 5 (Runes), TypeScript, Vite, custom fintech design system with light/dark theme support.
- **Database:** Local PostgreSQL 18.
- **Security & Privacy:** The browser communicates exclusively with SvelteKit. SvelteKit server endpoints proxy requests to the private Go API on loopback (`127.0.0.1`).

---

## Quickstart

### 1. Database Setup
Create the PostgreSQL databases:
```powershell
createdb -U postgres selfemi
createdb -U postgres selfemi_test
```

### 2. Environment Configuration
Copy `backend/.env.example` to `backend/.env` and update your PostgreSQL credentials:
```env
DATABASE_URL=postgres://postgres:<PASSWORD>@127.0.0.1:5432/selfemi?sslmode=disable
API_ADDR=127.0.0.1:8080
API_URL=http://127.0.0.1:8080
```

### 3. Start the Application
From the repository root:
```powershell
pnpm dev
```
Open **[http://localhost:5173](http://localhost:5173)**. Both the Go backend API and the SvelteKit frontend run concurrently.

---

## Core Features

- **Fintech Overview Dashboard:** Real-time summary of liquid balances, active purchase goals, monthly budget utilization, interactive SVG financial charts, and recent transaction history.
- **Purchase Goals:** Plan and track expensive milestone purchases with rule-based affordability decisions (`BUY`, `WAIT`, `SAVE MORE`, `REASSESS`).
- **Account Ledger:** Track cash, bank, and savings accounts with positive/negative balances and voidable transaction entries.
- **Committed vs. Discretionary Categories:** Distinguish fixed obligations (rent, debt EMI) from flexible spending to calculate true discretionary savings capacity.
- **Monthly Budgets:** Establish category spending limits and monitor utilization progress bars with adaptive threshold alerts.
- **Theme System:** Full support for Light and Dark themes, with system preference detection and persistent preference storage.

---

## Developer Commands

| Command | Action |
|---|---|
| `pnpm dev` | Run database migrations, then start Go API and SvelteKit frontend |
| `pnpm test` | Run Go test suite and Vitest frontend unit tests |
| `pnpm lint` | Run Go formatting, `go vet`, Prettier, ESLint, and `svelte-check` |
| `pnpm format` | Auto-format Go code and frontend components |
| `pnpm migrate` | Run database migrations only |

## Purchase completion

Open a goal and choose **Mark purchased**. Enter the date, seller, landed cost, payment account and expense category. The review shows the expense, any earmarked funds to transfer to the payment account, and the surplus that will remain reserved. A shortfall uses unallocated money in the selected account only when the saved financial profile and current balances support it.

After completion, allocate surplus to another active goal, general savings, an emergency reserve, or a split across those destinations. A transfer between accounts changes both balances. Allocating in the same account changes only the earmark. The original target and contribution history stay available alongside the expense and allocation history.

All routes below require a tenant session. Amounts use integer paise and dates use `YYYY-MM-DD` in India.

| Route | Contract |
|---|---|
| `GET /goals/{id}/purchase` | Returns the purchase record if present, unallocated surplus, available destination options, and allocation history. |
| `POST /goals/{id}/purchase/preview` | Accepts `date`, `seller`, `costPaise`, `reference`, `paymentAccountId`, and `categoryId`. Returns `summary` and a review `token`. |
| `POST /goals/{id}/purchase` | Accepts the same fields plus the `token`, a UUID `key`, and `confirmed: true`. Returns `201` on creation, `200` on an identical retry, or `409` if the review changed or a different purchase is already recorded. |
| `POST /goals/{id}/purchase/allocations` | Accepts a UUID `key`, `confirmed: true`, and up to ten `lines` with `accountId`, `amountPaise`, and optional `goalId`. Returns `201` on creation and `200` on an identical retry. |

Migration `0015` adds the append-only purchase and allocation records and marks their ledger entries as purchase-managed. Apply it before starting the updated API. Rolling back only the application after purchases have been recorded would remove access to the lifecycle and its surplus protections. Recover by restoring a consistent pre-upgrade database and application backup, or retain the migration and fix forward.

## Expense capture

Open **Expenses** for manual entry and the suggestion inbox. The inbox shows the notification source, a category suggestion when the merchant matches a rule, and possible duplicates. You can change any ledger field before confirmation or dismiss the suggestion. Confirmation checks the selected account again for a matching expense. Recording a separate expense for the same date and amount requires explicit confirmation.

| Authenticated route | Contract |
|---|---|
| `POST /expenses` | Accepts `accountId`, `categoryId`, integer `amountPaise`, `occurredOn` in `YYYY-MM-DD`, and optional `note`. Requires `Idempotency-Key`. A matching retry returns the recorded expense. |
| `GET /expenses/candidates` | Returns up to 100 pending suggestions, oldest first. Reviewing them makes room for later suggestions. |
| `POST /expenses/candidates/notifications` | Accepts structured INR debits with `sourceApp`, integer `amountPaise`, `currency: "INR"`, RFC 3339 `occurredAt`, and optional `merchant` and `reference`. Returns `201` for a new suggestion or `200` for a matching delivery. |
| `POST /expenses/candidates/{id}/confirm` | Accepts the editable expense fields, `confirmed: true`, and optional `allowDuplicate: true` for a separate expense. A matching retry returns the same ledger entry. |
| `POST /expenses/candidates/{id}/reject` | Dismisses a pending suggestion and returns `204`. Retrying a dismissal returns `204`. |

Migration `0016` adds the inbox. Ingestion stores the source app, date, amount, bounded merchant name and deduplication hashes. It accepts no raw notification body. Review clears the suggested merchant from the inbox record and keeps the status, timestamps, deduplication hashes and optional ledger link. The native listener, on-device parsing and permission opt-in belong to the Android integration in Phase 10. The web app requests no notification permission.

## Financial assistant

Open **Financial Assistant** to type a question, ask a follow-up, or use a suggested question. Free-text questions can compare two named goals and estimate a higher monthly contribution for an active goal. The page reads existing purchase goals, plan projections, saved decisions, retailer offer history, monthly budgets, and financial profile estimates. Each answer links back to its BuyWise records. Reports, the simulator, and the product page use the same assistant. Create and edit purchase goals through **Purchase Goals**.

`POST /api/ai/chat` is served by the SvelteKit app, normally on port `5173`. It accepts a signed-in browser session or a BuyWise bearer session for native clients. Browser requests with a session cookie require the app's origin. The request body is JSON.

| `topic` | Additional fields |
|---|---|
| `capacity`, `budget` | None |
| `goal`, `decision` | `goalId` |
| `price` | `productId` |

Responses contain `title`, `facts`, `sources`, `explanation`, and `mode`. `ai_assisted` means Groq classified the free-text question or prioritized statements written by BuyWise. BuyWise renders those statements and the original records. `buywise` means the explanation uses BuyWise's default order. The optional `fallback` field distinguishes missing AI configuration from a temporary provider failure. A missing or inaccessible record returns `404`, and a source API failure returns `503`.

Assistant history lives in the page for the current visit. BuyWise keeps no stored transcript. Suggested questions send the selected topic and qualitative statements to Groq. Free-text chat can send the current and previous user questions for classification. BuyWise retrieves linked records and calculates scenario figures locally. Avoid typing sensitive details into chat. The application logs only the topic, outcome, fact count, and elapsed time for answered requests. The endpoint limits requests per signed-in user, and the Groq call has a bounded timeout and retry. The assistant works without a Groq key and requires no database migration.

## Overview, activity, and profile

Overview uses posted, non-voided ledger entries for the monthly cash-flow chart. It also shows capacity and reserves from the financial profile and the live assessment for the next active milestone. Activity shows ledger and audit records separately and links back to their domain screens.

`GET /activity` returns up to 20 entries and an optional `next` cursor. Pass that cursor as `before` to load older entries. `kind` accepts `ledger`, `goals`, `decisions`, `prices`, or `purchases`. The feed reads existing domain records, including saved decisions and purchase history.

Migration `0017` adds workspace preferences. Profile also links to financial assumptions, supports signing out other sessions, and downloads a workspace snapshot of profile settings, account balances, goals, products, and the current budget. Account deletion and a complete data export require the product's privacy and retention requirements.

## Android app

The Android app bundles the Svelte mobile interface locally. Overview, current goal assessments, manual expenses, and expense suggestion review use the same Go services through the SvelteKit `/api/mobile` gateway. Sign-up and advanced goal workflows open the regular BuyWise web app. The gateway exposes only the required mobile routes. It keeps PostgreSQL and the Go service private.

Use Node 22, JDK 21, Android SDK 36, and an Android 8.0 or newer device or emulator. From the repository root:

```powershell
npm.cmd --prefix frontend/mobile ci
pnpm.cmd --dir frontend build:mobile
npm.cmd --prefix frontend/mobile run sync
Set-Location frontend/mobile/android
.\gradlew.bat assembleDebug
```

The debug APK is written to `frontend/mobile/android/app/build/outputs/apk/debug/app-debug.apk`. The emulator build defaults to `http://10.0.2.2:5173` and requires a running local BuyWise server. Create a BuyWise account in the desktop web app before signing in on the emulator. For physical devices and releases, set `BUYWISE_SERVER_URL` to the HTTPS origin of the SvelteKit app before building, then run `gradlew.bat assembleDebug` or `gradlew.bat bundleRelease` from the Android project. For a signed release, supply `BUYWISE_KEYSTORE`, `BUYWISE_STORE_PASSWORD`, `BUYWISE_KEY_ALIAS`, and `BUYWISE_KEY_PASSWORD` in the build environment. Store the keystore outside the repository.

Notification capture is off by default. Grant Android notification access from **Settings**, enter only the payment app package IDs you want to use, then enable capture in BuyWise. Capture checks selected apps for unambiguous INR debit messages. Raw notification text stays on the device transiently and is discarded. Structured suggestions wait in the encrypted queue until you tap **Sync**, and remain separate from posted expenses until you confirm them. To stop capture, disable it in BuyWise and revoke Android notification access. Disabling in BuyWise clears unsent suggestions.

Android Keystore protects the session, queue, and read cache. Cached records expire after 24 hours and are marked in the app. Expense writes require connectivity. Manual submission retries reuse the request key while the form is open. Successful notification uploads leave the queue, and the Go API deduplicates repeated deliveries. Signing out clears local records.

## Deployment

The [deployment runbook](deploy/README.md) covers the production topology, environment setup, GitHub release gates, database recovery, and staging verification.

## Redesign verification

Migrations through `0020` are required application source and must be included in a checkout or container build. Do not run verification suites against a development or production database: legacy fixtures truncate their own disposable database.

`pnpm verify:sources` checks that the complete migration sequence is present, required migration names match, and Git does not ignore any SQL migration. It also reports migration files that still need inclusion in the eventual commit. CI runs this before applying the schema.

`pnpm verify:backend` requires explicitly configured test databases, the local backend regression files listed in `scripts/verification-suites.json`, and passing named integration suites. It fails on unexpected skipped tests, test failures, or missing required suites. The optional live-provider test is excluded from this gate; no paid provider call is made. Reports default to `Docs/verification/backend-results.json` and record missing environment variable names without their values.

Use a fresh migrated database for the identity and provider fixtures. Use a restricted runtime role provisioned by `deploy/runtime-role.sql` for `BUYWISE_CONNECTED_TEST_DSN` and `BUYWISE_EXPENSE_TEST_DSN`. Keep `DATABASE_URL_TEST` on a separate disposable database for legacy store fixtures. Fixture database variable names are listed in the manifest.

Local test modules remain untracked. `pnpm verify:bundle` packages only the allowlisted test files, with per-file SHA-256 hashes and the repository revision, into `Docs/verification/buywise-local-verification.tar.gz`. A companion `.sha256` identifies the archive. Supply this bundle with a release review; do not include environment files or database directories. After checking the archive checksum and its `verification-bundle.json` manifest, restore the test files at their listed repository-relative paths to reproduce the extended verification. The bundle revision identifies its code baseline, not uncommitted product changes.

GitHub Actions runs `--baseline`, checks all available backend tests for unexpected skips, and uploads a scope-labelled results artifact. A clean checkout does not contain the ignored regression bundle: a green baseline is not proof that the extended suites or the complete redesign passed. Full pilot verification requires restoring the matching bundle and running the extended gate, frontend checks and user walkthroughs.

The verification bundle also contains `Docs/verification/run-phase1.ps1`, a Windows/PowerShell 7 runner for an isolated PostgreSQL 18 cluster. Run it from the restored checkout; set `BUYWISE_PG_BIN` only if PostgreSQL is installed elsewhere. It uses a unique directory, a loopback-only random port, separate legacy fixtures and a restricted runtime role. Initialization/startup have bounded waits and logs, and the runner restores its caller's environment. It never uses the application's environment file or changes an existing database service. A startup timeout is a failed verification attempt, not a database-test pass.

When cluster initialization is unavailable, the bundle's `local-service.go` can use an already configured loopback PostgreSQL service. Run `node --env-file-if-exists=backend/.env scripts/go.mjs run ../Docs/verification/local-service.go`. It requires administrative credentials, connects to the maintenance database, creates two uniquely named disposable databases and its own restricted role, applies/replays migrations, runs the extended gate and removes only its own fixture objects. It does not migrate or query application databases, change existing role passwords, or call live providers. `--check-cleanup` performs a read-only count of remaining Phase 1 fixture objects. No credentials are included in its result artifacts.

## Current savings and monthly planning

My Money separates money already saved from the monthly forecast. Choose either an amount you maintain or one recorded account containing savings only. Daily spending entry is optional with an explicit savings source. Account balances and the reported amount are never added together as goal funds. Existing users keep their recorded-account calculation until they choose an explicit source; switching with outstanding reservations requires releasing or resolving them first.

`PUT /savings` accepts the current profile `revision`, `mode` (`reported` or `account`) and `confirmed: true`. Reported mode requires nonnegative integer `amountPaise`; account mode requires an owned, non-emergency `accountId`. The amount includes money assigned to goals and excludes everyday spending and emergency funds. The response is `204`; a stale revision or lower balance that cannot cover reservations returns `409`. Changing savings does not record salary or alter the monthly forecast.

Reported savings use an internal account and append-only, dated balance adjustments. They do not appear as an additional bank account or as income. Purchase expenses reduce this savings balance normally. `GET /accounts?includeSavings=true` includes marked savings ledgers for report/history consumers; exclude `reportedSavings` rows from physical account totals. The default account list contains recorded accounts only.

`POST /goals/{id}/release` accepts `accountId`, positive integer `amountPaise` and `idempotencyKey`. It releases only that goal's assigned savings from an active or paused goal, does not move cash, and is safe to retry. An identical key with different details returns `409`. Completed-purchase surplus uses the existing purchase allocation workflow. A lower savings report is rejected until the user explicitly resolves conflicting allocations; it never silently reduces other goals.

Migration `0020_explicit_savings.sql` is required before running this application version. It adds RLS-protected reported-savings/adjustment tables and permits validated release entries in goal funding. Existing balances, ledger entries and goal allocations are preserved. Apply the migration and restart the Go backend when updating the local application. Do not revert application code to an older release after recording funding releases; retain the compatible schema/code or restore a consistent backup.
