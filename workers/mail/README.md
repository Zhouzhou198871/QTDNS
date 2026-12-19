# QTDNS Mail Worker

Provides mailbox provisioning, isolated inbox storage, attachments in object storage, SSO, and transactional outbound sending.

## Required bindings and secrets

- D1 binding: `MAIL_DB` (apply `schema.sql`)
- R2 binding: `MAIL_ATTACHMENTS`
- Email Sending binding: `EMAIL`
- Worker secrets: `QTDNS_MAIL_API_KEY`, `QTDNS_MAIL_SSO_SECRET`
- Worker vars: `MAIL_FROM_DOMAIN`, `MAIL_SENDING_DOMAIN_VERIFIED=false`, `MAIL_RECEIVING_ROUTING_VERIFIED=false`

The two readiness flags must remain false until the sending domain and inbound routing are independently verified. The health endpoint requires both flags plus D1/R2/send bindings before QTDNS enables mailbox provisioning.

## Deployment sequence

1. Create the D1 database and R2 bucket in the intended account.
2. Replace the D1 database ID in `wrangler.toml`; retain the binding names.
3. Apply `schema.sql` to the database.
4. Set both Worker secrets using the deployment secret manager.
5. Configure a sending domain and verify its DNS; configure inbound routing for each mailbox only after zone ownership and destination verification.
6. Deploy the Worker and verify health, one inbound message, one outbound message, attachments, and SSO using controlled test addresses.
7. Set QTDNS `EMAIL_API_BASE`, `EMAIL_API_KEY`, `EMAIL_WEBMAIL_URL=https://dns.lynli.me/mail`, `EMAIL_WEBMAIL_SSO_SECRET`, `WORKER_MAIL_WORKER_NAME`, and `ENABLE_REAL_MAIL_PROVISION=true` only after the checks pass.
8. Add `Caddyfile.fragment` to the existing site block only after setting `QTDNS_MAIL_WORKER_ORIGIN` to the deployed Worker origin. Keep `/mail` same-origin.
9. Keep DNS write, purchase, and transfer switches disabled unless separately approved.

No Worker is deployed by this source package alone. No mailbox or mail route is reported active before the live provider confirms it.