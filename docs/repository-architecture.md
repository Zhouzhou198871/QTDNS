# QTDNS repository architecture

## Runtime overview

QTDNS is a customer-facing web application and SafeW / Telegram Mini App backed by a Node.js HTTP API. The same static frontend is used by supported browser and embedded Mini App clients; authentication and API access are established through the shared browser bootstrap.

The primary runtime data file is configured by `QTDNS_STATE_FILE` (production default: `/var/lib/qtdns/state.json`). Focused services may use separate state files for audit history, host metrics, monitoring controls, and other durable operational records. Do not combine or migrate these files casually.

## Request and rendering flow

1. The web server serves `index.html`, static CSS, and JavaScript assets.
2. `app.js` initializes the client, resolves the browser or Mini App authentication context, manages page navigation, and exposes the shared `QTDNSApiRequest` wrapper to focused renderers.
3. `index.html` loads page renderers in dependency order. Renderers that need authenticated data must call the shared API wrapper rather than issuing unauthenticated direct requests.
4. `server/index.js` creates the API server, authenticates each request, validates ownership, and delegates work to focused service modules.
5. Services persist durable state through their configured files and call external adapters only when the corresponding feature is enabled and configured.

## Main frontend modules

| Path | Responsibility |
|---|---|
| `index.html` | Page shells, navigation containers, and ordered script/style references |
| `app.js` | Authentication bootstrap, API wrapper, navigation, domain/account workflows, and shared UI behavior |
| `cloud-console.js` | Cloud/service dashboard renderer |
| `static-sites-dashboard.js` | Static-site management renderer |
| `assets/monitoring-console.js` | Host metrics, threshold rules, monitor list, alert history, and silence UI |
| `assets/storage-management-console.js` | Advanced object-storage management interactions |
| `assets/storage-media-console.js` | Media/file preview UI |
| `assets/storage-cast.js` | Public HTTPS media casting adapter; private signed URLs must not be cast |
| `storage-console.css`, `assets/storage-monitor-enhancements.css` | Storage and monitoring presentation |

Script order matters: base page renderers load first, the monitoring renderer wraps the shared automation renderer, `app.js` initializes authenticated API access, and storage scripts that depend on the shared API wrapper load afterward.

## Main server modules

| Path | Responsibility |
|---|---|
| `server/index.js` | HTTP routing, authentication gates, service construction, and background workers |
| `server/storage-service.js` | User storage spaces, namespace validation, quota reservations, object list/read/write/delete, and usage accounting |
| `server/spaces-storage.js` | Existing S3-compatible provider adapter, including metadata, Range, multipart, ACL, lifecycle, and CORS operations |
| `server/storage-advanced.js` | Signed previews, image thumbnails, copy/rename, ACL inheritance, lifecycle settings, multipart bookkeeping, and audit trail |
| `server/host-metrics.js` | CPU, memory, disk, and local host history sampling |
| `server/monitoring-controls.js` | User-owned threshold rules, all/any evaluation, silence windows, event history, and notification dispatch |
| `server/monitoring.js` | Existing domain/service monitoring and scheduled probes |
| `server/mail-service.js` and `server/transactional-mail.js` | Existing mail and transactional notification services |

## Storage behavior and boundaries

- All user objects remain under the authenticated user's storage-space prefix. Never trust a bucket, namespace, or object key supplied by the browser without server-side validation.
- The physical S3-compatible bucket is selected by server configuration. The user API exposes storage spaces, not physical bucket creation/deletion.
- Private objects remain private by default. Preview URLs are temporary and must not be persisted in page state or logs.
- Audio/video playback uses HTTP Range requests and partial responses. Do not claim seeking works against a live provider until the browser receives correct 206 and Content-Range responses.
- Thumbnails are generated only when the optional `sharp` processor is available; real production persistence must be manually verified.
- AirPlay / Chromecast is restricted to eligible public HTTPS media and explicit user action. Private signed media must not be exposed to receiver devices.

## Monitoring behavior and boundaries

- Host metrics describe only the machine running QTDNS. They do not monitor unrelated VPS instances.
- Threshold rules and events are scoped to the authenticated user. Do not return another user's rules, events, or silence records.
- A successful notification API response means the mail service accepted the request; it is not proof that the recipient's mailbox received it.
- Real CPU/memory/disk sampling, alert delivery, and retention behavior still require production acceptance beyond unit tests.

## Configuration

- Use `.env.example` only for variable names and safe defaults. Never copy production values into source control.
- S3 credentials and all provider credentials are server-side only.
- Keep real purchase, DNS-write, transfer, storage billing, and server provisioning flags disabled by default.
- Separate durable state files must be backed up and handled independently; source changes must not silently rewrite `state.json`.

## Tests and release

Run:

```sh
npm run check
node --test app.test.js
node --test server/*.test.js
npm run test:core
npm --prefix workers/mail test
```

The GitHub Actions workflow in `.github/workflows/qtdns-main-pipeline.yml` validates the exact commit, builds a release archive, deploys through the configured GitHub OIDC/API route on `main`, and verifies health plus static asset integrity. Only call a release successful after the main push workflow finishes with a successful deployment and post-deploy checks.

Automated tests do not replace real acceptance for S3 multipart uploads, ACL/lifecycle/CORS, thumbnail persistence, browser media Range seeking, AirPlay/Chromecast, or delivered notification email. Track those items explicitly in the storage/monitoring acceptance and regression documents.


## New customer and developer surfaces
- Five-card home carousel: `assets/home-promotions.js`; first three actions open existing domain/server/storage views, group actions open the SafeW deep links.
- Account profile/security UI: `assets/account-profile.js` and `assets/account-profile.css`; server routes live in `server/index.js`.
- Developer API key UI: `assets/developer-console.js`; scope evaluation and key hashing live in `server/developer-api.js`; documentation is `docs/developer-api.md`.
- Campaign codes: `assets/redeem-code.js`; admin issue and user redeem routes live in `server/index.js`.
- Recharge currency display is explicit, but payment adapters remain unavailable until real credentials, signature validation and callback processing are implemented. Never simulate balance crediting.
- The carousel uses five independent animated GIF files (`assets/home-promo-domain.gif`, `home-promo-server.gif`, `home-promo-storage.gif`, `home-promo-group.gif`, and `home-promo-search.gif`); each slide loads its own image directly.
