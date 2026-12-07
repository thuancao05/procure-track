# Procure Track browser automation

Browser automation is kept in this standalone TypeScript project so it can cover the React frontend and, as the suite grows, the backend APIs without placing test dependencies in either application package.

The order lifecycle cases create, update, and permanently delete Google Sheets rows and Drive evidence folders. They are skipped unless `Admin_username`, `Admin_password`, and `ALLOW_MUTATING_E2E=true` are present. Use a dedicated test account and test Drive folder/spreadsheet before enabling them. The create and edit cases remove their generated order after the assertions; the delete case removes it as the scenario under test. Do not enable these cases against production data.

## Requirements

- Node.js 22 or later
- npm

## Install

```powershell
npm ci
npx playwright install chromium
```

Run those commands from `tests/`. The Playwright web server starts the Vite app from `apps/` automatically. The login smoke test stubs the session-check API response, so it does not need backend credentials or production data.

Copy `.env.example` to `.env` and set the test URL and credentials for order lifecycle tests. `URL` may point to a deployed test frontend; `BASE_URL` overrides it. For local frontend testing, leave `URL` set to `http://127.0.0.1:5173`. The configured frontend API must point to a test backend with a default Drive folder and spreadsheet, plus at least one shop, product, purchase channel, and payment method. Set `ALLOW_MUTATING_E2E=true` only when those services use test data.

## Run

```powershell
npm test
npm run test:headed
npm run test:ui
npm run report
npm run typecheck
```

The browser runs headless by default. Set `PLAYWRIGHT_HEADLESS=false` in `tests/.env` to show the browser window; `npm run test:headed` also starts tests in headed mode.

Set `BASE_URL` to run against an already-running frontend instead of the local Vite server. The HTML report and failure artifacts are written to `playwright-report/` and `test-results/`; these paths are ignored by Git.

## Project structure

```text
tests/
├── src/
│   ├── fixtures/   # Base, admin-session, and order lifecycle fixtures
│   ├── helpers/    # Reusable test data builders
│   └── pages/      # Page Objects and browser interactions
├── tests/
│   └── smoke/      # Lightweight browser smoke scenarios
│   └── orders/     # Order creation, edit, and delete specs
├── playwright.config.ts
└── tsconfig.json
```

Keep selectors user-facing where possible (`getByRole`, `getByLabel`, and `getByText`). Put page-specific interactions in Page Objects, keep scenario intent in specs, and use fixtures for reusable setup. Tests should use isolated data or controlled API stubs; do not point write scenarios at production data.

The order lifecycle runs with one worker because the application identifies spreadsheet rows by row number. The scenario creates one unique order, edits that same order, then deletes it and its evidence folder. If an earlier step fails, cleanup attempts to remove the generated order.
