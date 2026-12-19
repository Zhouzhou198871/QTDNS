# QTDNS Mail Worker

Provides mailbox provisioning, isolated inbox storage, attachments in object storage, SSO, and transactional outbound sending.

## Required bindings and secrets

- D1 binding: `MAIL_DB` (apply `schema.sql`)
- R2 binding: `MAIL_ATTACHMENTS`
- Email Sending binding: `EMAIL`
- Worker secrets: `QTDNS_MAIL_API_KEY`, `QTDNS_MAIL_SSO_SECRET`
- Worker vars: `MAIL_FROM_DOMAIN`, `MAIL_SENDING_DOMAIN_VERIFIED=false`, `MAIL_RECEIVING_ROUTING_VERIFIED=false`, optional `MAIL_TEST_RECIPIENT`

The two readiness flags must remain false until the sending domain and inbound routing are independently verified. The health endpoint requires both flags plus D1/R2/send bindings before QTDNS enables mailbox provisioning.

## Deployment sequence

1. Create the D1 database and R2 bucket in the intended account.
2. Replace the D1 database ID in `wrangler.toml`; retain the binding names.
3. Apply `schema.sql` to the database.
4. Set both Worker secrets using the deployment secret manager.
5. Configure a sending domain and verify its DNS; configure inbound routing for each mailbox only after zone ownership and destination verification.
6. Deploy the Worker and verify health, one inbound message, one outbound message, attachments, and SSO using controlled test addresses.
7. Set QTDNS `EMAIL_API_BASE` to the Worker origin, `EMAIL_API_KEY` to the Worker API key, `EMAIL_WEBMAIL_URL=https://dns.lynli.me/mail`, `EMAIL_WEBMAIL_SSO_SECRET` to the matching SSO secret, and `WORKER_MAIL_WORKER_NAME` to the deployed Worker name.
8. The existing Caddy chain routes same-origin `/mail` requests to the QTDNS API proxy; the API proxy forwards them to the configured Worker origin. No external provider URL is exposed to the browser.
9. Keep `ENABLE_REAL_MAIL_PROVISION=false` until end-to-end inbox, attachment, SSO, and delivery checks pass. Keep DNS write, purchase, and transfer switches disabled unless separately approved.

No Worker is deployed by this source package alone. No mailbox or mail route is reported active before the live provider confirms it.