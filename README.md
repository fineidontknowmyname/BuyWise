# BuyWise

<img src="frontend/static/assets/buywise-app-icon.png" alt="BuyWise app icon" width="120">

**Buy what you want. Without borrowing for it.**

BuyWise helps you understand your money, set aside savings for a purchase, and see when you can afford it. Its save-up plans (Reverse EMI) turn a purchase target into manageable contributions before you buy.

[![Download Android APK](https://img.shields.io/badge/Download_Android_APK-v0.1.0--beta.1-F5C518?style=for-the-badge&logo=android&logoColor=black)](https://github.com/fineidontknowmyname/BuyWise/releases/download/v0.1.0-beta.1/BuyWise-0.1.0-beta.1.apk)

**[Download BuyWise for Android](https://github.com/fineidontknowmyname/BuyWise/releases/download/v0.1.0-beta.1/BuyWise-0.1.0-beta.1.apk)** · Android 8.0+ · Internet required

The download becomes available once the `v0.1.0-beta.1` release is published with its APK attached. On your phone, open the downloaded APK and allow installation from your browser if prompted.

[Open BuyWise](https://buywise33.netlify.app/) · [GitHub Releases](https://github.com/fineidontknowmyname/BuyWise/releases) · [Android release guide](deploy/ANDROID_RELEASE.md)

The Android app is a Capacitor companion with a smaller feature set than the website. Signed APKs are distributed through GitHub Releases after the release workflow completes and its draft is published. Passing release gates alone does not create a downloadable release.

## How it works

1. **Plan your month.** Enter recurring income, fixed obligations and flexible spending. The remainder is your planned monthly savings.
2. **Choose your savings source.** Maintain a savings amount yourself or select a savings-only account. Keep money already saved separate from future income.
3. **Create a purchase goal.** Add a product and target amount, assign existing savings, and choose a contribution plan.
4. **Track progress.** See assigned savings, the amount left and the estimated finish. Move unused flexible spending to savings with your confirmation.
5. **Record the purchase.** Review the payment and expense, then decide what to do with any surplus.

For example, ₹10,000 income − ₹5,200 fixed obligations − ₹2,000 flexible spending leaves **₹2,800 planned savings per month**. Planned savings are a forecast; goal progress uses recorded or explicitly reported savings. Assigning savings to a goal is separate from recording the eventual purchase expense.

## Features

- **My Money:** Accounts, savings sources, recurring income, fixed obligations and flexible spending.
- **Purchase goals and save-up plans:** Existing savings, contributions, progress and completion estimates for each goal.
- **Product information:** Saved specifications, listing links, selected-field document imports and price observations. Document prices are dated records, not live quotes.
- **Price tracking:** Manual observations and optional SerpAPI refresh for supported Amazon India ASIN listings. Historical coverage depends on available observations.
- **Expenses and budgets:** Manual entry, import/review workflows, category budgets and recent activity.
- **Financial assistant:** Record-linked explanations and contribution scenarios. Finance calculations remain deterministic; AI does not write financial records.
- **Android companion:** Overview, manual expenses and optional notification-based expense suggestions that require review before posting.
- **Appearance:** Light and dark themes, with the approved BuyWise icon shared across web and Android.

## Architecture

| Component                   | Technology / responsibility                                                      |
| --------------------------- | -------------------------------------------------------------------------------- |
| Web application and gateway | SvelteKit 3, Svelte 5, TypeScript and Vite; server routes forward requests to Go |
| Backend                     | Go 1.27.4, standard-library HTTP server, modular business logic and `pgx`        |
| Database                    | PostgreSQL 18, SQL migrations, tenant-scoped access and row-level security       |
| Android                     | Capacitor 8, bundled Svelte interface and native Android integration             |
| Optional providers          | Groq for AI assistance; SerpAPI for supported price refreshes                    |

Money values use integer paise. Browser sessions use secure, HttpOnly cookies in production. The Android client reaches the backend through the SvelteKit `/api/mobile` gateway. Database credentials and provider keys belong on the server.

Locally, Go listens on `127.0.0.1:8080`. A deployment can keep it on a private network or expose an authenticated HTTPS API, depending on the host. The browser and Android gateway configuration should point to SvelteKit as described below.

## Quickstart

Install **Node.js 22**, **pnpm 10.28.1**, **Go 1.27.4** and **PostgreSQL 18**. Run these commands from the repository root in PowerShell.

### 1. Install dependencies

```powershell
pnpm setup
```

### 2. Create a local database and configure the app

Create a dedicated development database using your local PostgreSQL administrator:

```powershell
createdb -U postgres selfemi
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env`. Set `DATABASE_URL` to that local database with a development role that can apply migrations. The example uses `buywise_dev`; create that role with the required permissions or substitute your existing local development role. Replace `CHANGE_ME` with its password.

```env
DATABASE_URL=postgres://buywise_dev:CHANGE_ME@127.0.0.1:5432/selfemi?sslmode=disable
API_ADDR=127.0.0.1:8080
API_URL=http://127.0.0.1:8080
```

The `sslmode=disable` example is for local PostgreSQL only. Keep Neon’s TLS parameters when using Neon. Optional `GROQ_API_KEY` and `SERPAPI_API_KEY` enable their respective integrations. Keep `.env` and credentials out of Git.

### 3. Start the application

```powershell
pnpm dev
```

This applies migrations, then starts Go and SvelteKit. Open **[http://localhost:5173](http://localhost:5173)** and create an account. For hosted environments, apply migrations separately with the owner connection and run the API with the restricted role from [the deployment runbook](deploy/README.md).

## Hosting

| Service | Hosts                                | Key configuration                                                         |
| ------- | ------------------------------------ | ------------------------------------------------------------------------- |
| Netlify | SvelteKit website and mobile gateway | `API_URL` points to the Render API; optional server-side `GROQ_API_KEY`   |
| Render  | Go API                               | Restricted `DATABASE_URL`; optional `SERPAPI_API_KEY`                     |
| Neon    | PostgreSQL database                  | Owner connection for migrations; `buywise_runtime` connection for the API |

The current hosted app uses **`new-branch-v2`**. Select the intended branch independently for hosting and Android builds.

The repository's `netlify.toml` sets the base directory to `frontend`, the build command to `pnpm run build`, and the publish directory to `build` relative to that base. Netlify builds use the Netlify adapter; other web builds use the Node adapter. Free hosting can introduce cold starts and interrupted background refreshes.

See [Netlify setup](deploy/NETLIFY.md), [deployment and database roles](deploy/README.md), and [release rehearsal](deploy/REHEARSAL.md) for detailed instructions.

## Developer Commands

| Command               | Action                                                            |
| --------------------- | ----------------------------------------------------------------- |
| `pnpm setup`          | Download Go modules and install frontend dependencies             |
| `pnpm dev`            | Run database migrations, then start Go API and SvelteKit frontend |
| `pnpm test`           | Run Go test suite and Vitest frontend unit tests                  |
| `pnpm lint`           | Run Go formatting, `go vet`, Prettier, ESLint, and `svelte-check` |
| `pnpm format`         | Auto-format Go code and frontend components                       |
| `pnpm migrate`        | Run database migrations only                                      |
| `pnpm verify:sources` | Check required migrations and source inclusion                    |
| `pnpm verify:backend` | Run the configured backend verification gate                      |
| `pnpm verify:bundle`  | Package allowlisted local verification files for a release review |

Database integration tests require dedicated disposable databases. A test command that skips them is not evidence that financial or tenant-isolation checks passed. See the verification notes below before configuring fixtures.

## Repository layout

| Path                      | Contents                                                |
| ------------------------- | ------------------------------------------------------- |
| `backend/`                | Go API, domain modules and SQL migrations               |
| `frontend/src/`           | SvelteKit website and server gateway                    |
| `frontend/mobile/`        | Capacitor companion and Android project                 |
| `frontend/static/assets/` | Approved app icon and web assets                        |
| `deploy/`                 | Hosting, database-role and Android release instructions |
| `scripts/`                | Local development and verification helpers              |
| `.github/workflows/`      | Release gates and signed Android beta workflow          |

## Developer reference

<details>
<summary>Purchase, expense, assistant and profile contracts</summary>

## Purchase completion

Open a goal and choose **Mark purchased**. Enter the date, seller, landed cost, payment account and expense category. The review shows the expense, any earmarked funds to transfer to the payment account, and the surplus that will remain reserved. A shortfall uses unallocated money in the selected account only when the saved financial profile and current balances support it.

After completion, allocate surplus to another active goal, general savings, an emergency reserve, or a split across those destinations. A transfer between accounts changes both balances. Allocating in the same account changes only the earmark. The original target and contribution history stay available alongside the expense and allocation history.

All routes below require a tenant session. Amounts use integer paise and dates use `YYYY-MM-DD` in India.

| Route                                   | Contract                                                                                                                                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /goals/{id}/purchase`              | Returns the purchase record if present, unallocated surplus, available destination options, and allocation history.                                                                                                |
| `POST /goals/{id}/purchase/preview`     | Accepts `date`, `seller`, `costPaise`, `reference`, `paymentAccountId`, and `categoryId`. Returns `summary` and a review `token`.                                                                                  |
| `POST /goals/{id}/purchase`             | Accepts the same fields plus the `token`, a UUID `key`, and `confirmed: true`. Returns `201` on creation, `200` on an identical retry, or `409` if the review changed or a different purchase is already recorded. |
| `POST /goals/{id}/purchase/allocations` | Accepts a UUID `key`, `confirmed: true`, and up to ten `lines` with `accountId`, `amountPaise`, and optional `goalId`. Returns `201` on creation and `200` on an identical retry.                                  |

Migration `0015` adds the append-only purchase and allocation records and marks their ledger entries as purchase-managed. Apply it before starting the updated API. Rolling back only the application after purchases have been recorded would remove access to the lifecycle and its surplus protections. Recover by restoring a consistent pre-upgrade database and application backup, or retain the migration and fix forward.

## Expense capture

Open **Expenses** for manual entry and the suggestion inbox. The inbox shows the notification source, a category suggestion when the merchant matches a rule, and possible duplicates. You can change any ledger field before confirmation or dismiss the suggestion. Confirmation checks the selected account again for a matching expense. Recording a separate expense for the same date and amount requires explicit confirmation.

| Authenticated route                       | Contract                                                                                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /expenses`                          | Accepts `accountId`, `categoryId`, integer `amountPaise`, `occurredOn` in `YYYY-MM-DD`, and optional `note`. Requires `Idempotency-Key`. A matching retry returns the recorded expense.                                        |
| `GET /expenses/candidates`                | Returns up to 100 pending suggestions, oldest first. Reviewing them makes room for later suggestions.                                                                                                                          |
| `POST /expenses/candidates/notifications` | Accepts structured INR debits with `sourceApp`, integer `amountPaise`, `currency: "INR"`, RFC 3339 `occurredAt`, and optional `merchant` and `reference`. Returns `201` for a new suggestion or `200` for a matching delivery. |
| `POST /expenses/candidates/{id}/confirm`  | Accepts the editable expense fields, `confirmed: true`, and optional `allowDuplicate: true` for a separate expense. A matching retry returns the same ledger entry.                                                            |
| `POST /expenses/candidates/{id}/reject`   | Dismisses a pending suggestion and returns `204`. Retrying a dismissal returns `204`.                                                                                                                                          |

Migration `0016` adds the inbox. Ingestion stores the source app, date, amount, bounded merchant name and deduplication hashes. It accepts no raw notification body. Review clears the suggested merchant from the inbox record and keeps the status, timestamps, deduplication hashes and optional ledger link. The native listener, on-device parsing and permission opt-in belong to the Android integration in Phase 10. The web app requests no notification permission.

## Financial assistant

Open **Financial Assistant** to type a question, ask a follow-up, or use a suggested question. Free-text questions can compare two named goals and estimate a higher monthly contribution for an active goal. The page reads existing purchase goals, plan projections, saved decisions, retailer offer history, monthly budgets, and financial profile estimates. Each answer links back to its BuyWise records. Reports, the simulator, and the product page use the same assistant. Create and edit purchase goals through **Purchase Goals**.

`POST /api/ai/chat` is served by the SvelteKit app, normally on port `5173`. It accepts a signed-in browser session or a BuyWise bearer session for native clients. Browser requests with a session cookie require the app's origin. The request body is JSON.

| `topic`              | Additional fields |
| -------------------- | ----------------- |
| `capacity`, `budget` | None              |
| `goal`, `decision`   | `goalId`          |
| `price`              | `productId`       |

Responses contain `title`, `facts`, `sources`, `explanation`, and `mode`. `ai_assisted` means Groq classified the free-text question or prioritized statements written by BuyWise. BuyWise renders those statements and the original records. `buywise` means the explanation uses BuyWise's default order. The optional `fallback` field distinguishes missing AI configuration from a temporary provider failure. A missing or inaccessible record returns `404`, and a source API failure returns `503`.

Assistant history lives in the page for the current visit. BuyWise keeps no stored transcript. Suggested questions send the selected topic and qualitative statements to Groq. Free-text chat can send the current and previous user questions for classification. BuyWise retrieves linked records and calculates scenario figures locally. Avoid typing sensitive details into chat. The application logs only the topic, outcome, fact count, and elapsed time for answered requests. The endpoint limits requests per signed-in user, and the Groq call has a bounded timeout and retry. The assistant works without a Groq key and requires no database migration.

## Overview, activity, and profile

Overview uses posted, non-voided ledger entries for the monthly cash-flow chart. It also shows capacity and reserves from the financial profile and the live assessment for the next active milestone. Activity shows ledger and audit records separately and links back to their domain screens.

`GET /activity` returns up to 20 entries and an optional `next` cursor. Pass that cursor as `before` to load older entries. `kind` accepts `ledger`, `goals`, `decisions`, `prices`, or `purchases`. The feed reads existing domain records, including saved decisions and purchase history.

Migration `0017` adds workspace preferences. Profile also links to financial assumptions, supports signing out other sessions, and downloads a workspace snapshot of profile settings, account balances, goals, products, and the current budget. Account deletion and a complete data export require the product's privacy and retention requirements.

</details>

## Android app and GitHub releases

The Android app bundles the Svelte mobile interface locally. Overview, current goal assessments, manual expenses, and expense suggestion review use the same Go services through the SvelteKit `/api/mobile` gateway. Sign-up and advanced goal workflows open the regular BuyWise web app. The gateway exposes only the required mobile routes; the Android client does not connect directly to PostgreSQL or the Render API.

To create a signed beta APK:

1. Follow the [Android release guide](deploy/ANDROID_RELEASE.md) to create and back up the permanent signing key.
2. Add the repository Actions secrets `BUYWISE_KEYSTORE_BASE64`, `BUYWISE_STORE_PASSWORD`, `BUYWISE_KEY_ALIAS` and `BUYWISE_KEY_PASSWORD`.
3. Open [Actions → Android beta release](https://github.com/fineidontknowmyname/BuyWise/actions/workflows/android-release.yml), choose **Run workflow**, and select the branch to release. Use `new-branch-v2` to match the current hosted app. The workflow must exist on the repository's default branch for manual dispatch to be available.
4. Enter a unique version, an increasing version code, and leave prerelease enabled for a beta. The workflow's default gateway is `https://buywise33.netlify.app`; a repository variable named `BUYWISE_SERVER_URL` can override it.
5. After the build succeeds, open [Releases](https://github.com/fineidontknowmyname/BuyWise/releases). Review the draft's signed APK and `SHA256SUMS.txt`, complete real-device checks, and publish the draft when ready.

Drafts are visible to repository maintainers. The public Releases section lists the release after publication; a public repository is required for unauthenticated downloads. Download the `.apk` asset to install the app. GitHub's source archives are not Android installers. Keep the same signing key and increase the version code for subsequent updates.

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
