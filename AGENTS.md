# QTDNS repository instructions for coding agents

Read this file and [docs/repository-architecture.md](docs/repository-architecture.md) before changing application code.

## Project shape

- This repository contains the QTDNS / 晴天域礼 customer-facing web application and SafeW / Telegram Mini App, its Node.js API, and the production release workflow.
- The main browser entry is `index.html`; page shells and shared navigation live there.
- `app.js` owns browser bootstrap, authentication-aware navigation, API requests, and most customer workflows.
- `server/index.js` creates the HTTP API and wires domain, account, storage, monitoring, mail, certificate, static-site, and server services.
- Domain-specific service logic belongs in the corresponding `server/*-service.js` or focused module, not in a second competing API implementation.
- Storage and monitoring enhancements must extend the existing services and provider adapters. Do not create a parallel storage backend.

## Required workflow

1. Inspect the current `main` commit and the exact files/flows being changed. Do not assume an old branch or old deployment is current.
2. Make changes on a focused feature or integration branch and open a pull request to `main`. Avoid direct commits to `main`.
3. Preserve unrelated changes already on `main`; merge UI changes into the current page shell rather than replacing the whole HTML or application bundle.
4. Add or update tests for every changed API, UI entry point, authorization boundary, and state transition.
5. Run the relevant checks below and report their exact outcomes. A passing unit test is not proof of a live external integration.
6. Never claim a production release succeeded until the main-branch deployment workflow and post-deploy health/integrity checks have completed successfully.

## Architecture and coding rules

- Keep the UI white-label. Customer-facing text should use QT DNS / 晴天域礼 terminology; do not expose internal provider names, implementation details, stack traces, or debug language.
- Keep browser and Mini App behavior aligned. Use the shared API request/auth flow in `app.js`; do not bypass it for authenticated API calls.
- Never put credentials, API keys, cookies, signed URL secrets, or production environment values in source files, tests, HTML, or logs. `.env` is server-only and must remain untracked.
- Keep real domain purchases, real DNS writes, real transfers, storage billing, and server provisioning disabled unless the user explicitly authorizes a specific live operation and the required capability has been verified.
- Do not fabricate connected, paid, provisioned, delivered, monitored, or successful states. Render server-confirmed state and honest unavailable/pending explanations.
- User-owned records must be scoped by authenticated user ID on the server. Validate object keys and paths against the user's storage namespace; never accept a physical bucket name from the browser.
- Do not add APIs that create or delete physical storage buckets. Users manage only their own storage spaces and objects.
- Do not add a new storage provider or replace the existing S3-compatible adapter without an explicit architecture decision.
- Do not add migrations or rewrite `state.json` unless a task explicitly authorizes a reviewed, backup-first migration. Keep unrelated user data intact.
- Host resource metrics are for the QTDNS runtime host only. Do not imply that arbitrary external VPS instances are monitored unless an actual agent integration is implemented and verified.
- Keep media streaming on native HTTP Range / 206 behavior. Do not introduce FFmpeg or HLS unless the product requirements change.
- Keep optional image processing optional at runtime; do not silently assume the production host has installed native image-processing binaries.

## Important entry points

- `index.html`: static page structure and script/style load order.
- `app.js`: shared browser API/auth/bootstrap and customer interactions.
- `cloud-console.js`, `static-sites-dashboard.js`, `ssl-console.js`, and `assets/*console*.js`: focused page renderers.
- `server/index.js`: API routing and service composition.
- `server/spaces-storage.js`: existing S3-compatible object storage adapter.
- `server/storage-service.js`: user storage spaces, namespace validation, quota reservations, and object operations.
- `server/storage-advanced.js`: preview tickets, thumbnails, copy/rename, ACL inheritance, lifecycle, multipart operations, and audit records.
- `server/host-metrics.js` and `server/monitoring-controls.js`: local host metrics and user-owned threshold rules/events.
- `workers/mail/`: independent mail Worker code; do not remove it as part of unrelated UI or storage work.

## Validation commands

- `npm run check`
- `node --test app.test.js`
- `node --test server/*.test.js`
- `npm run test:core`
- `npm --prefix workers/mail test`

Use the narrowest relevant test while iterating, then run the complete affected suite before merge. The deployment workflow also performs source/build checks, frontend tests, server tests, Mail Worker tests, release packaging, and post-deploy verification.

## Release and environment boundaries

- The production workflow is defined in `.github/workflows/qtdns-main-pipeline.yml`. A push to `main` can package and deploy the exact commit to the production host through the configured GitHub OIDC/API path.
- Do not use SSH or manually edit production files as a substitute for the release workflow.
- Do not change production secrets or `/opt/qtdns/.env` from a source-code task.
- Keep `ENABLE_REAL_PURCHASE=false` and `ENABLE_REAL_DNS_WRITE=false` in examples and tests unless a specifically authorized task says otherwise.
- Document manual acceptance still required for real S3 behavior, thumbnail persistence, media casting, email delivery, and real monitoring notifications.


## 2026-12-21: home promotions, account center and developer gateway
- Homepage promotions are initialized by `assets/home-promotions.js`; it owns the five-slide carousel and routes the first three slides to existing service views and the last two to the official SafeW group/search links.
- Account profile controls are initialized by `assets/account-profile.js`; styling is in `assets/account-profile.css`. Backend profile, avatar, password and account-closure routes are in `server/index.js` under `/api/v1/account/profile*`, `/api/v1/account/password/change`, and `/api/v1/account/delete`.
- The developer center is initialized by `assets/developer-console.js`; API key authorization logic is isolated in `server/developer-api.js`. Gateway routes are `GET /api/gateway/v1/me|domains|servers|storage`; scopes are derived from currently active owned resources.
- Campaign redemption UI is `assets/redeem-code.js`; user redemption is `POST /api/v1/redeem-codes/redeem`; admin batch generation is `POST /api/v1/admin/redeem-codes`. Only currently enabled instant-grant points products are eligible.
- Recharge UI is `assets/recharge-center.css` plus the recharge dialog in `index.html`. Alipay is displayed as CNY; USDT and PayPal as USD. Do not enable order creation until real provider adapters and signed server callbacks exist in `server/payment.js`.
- Public UI must not expose provider names or internal diagnostics. Keep the four bottom tabs unchanged; new pages are registered in the `pages` array in `app.js`.
- The carousel's five animated poster panels are embedded as a compact GIF data asset in `assets/home-promos-image.js`; load this before `assets/home-promotions.js` and preserve the five horizontal poster crops.
