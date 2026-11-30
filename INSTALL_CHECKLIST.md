# Install checklist
- [ ] Back up current bot, website, database, and R2 bucket.
- [ ] Merge Worker files/routes into your existing Worker.
- [ ] Bind D1 as `DB`, private R2 as `EVIDENCE_BUCKET`, Workers AI as `AI`.
- [ ] Set `FRONTEND_ORIGIN` and `PAYMENT_VISION_MODEL`.
- [ ] Add provider webhook and existing auth secrets as Worker secrets.
- [ ] Implement `getDiscordUser` and `requireAdmin` using current verified authentication.
- [ ] Implement provider-specific signature verification and expected-recipient validation.
- [ ] Implement and authenticate the protected bot-sync endpoint.
- [ ] Add React components to your existing app/router.
- [ ] Review existing D1 schema, then apply the additive migration.
- [ ] Test duplicate UTR, duplicate webhook, wrong amount/recipient, AI outage,
      rejected review, replayed webhook, and repeated approval.
- [ ] Confirm premium is never granted before trusted bank confirmation AND admin approval.

Required configuration includes frontend origin, AI model, D1 ID, R2 bucket, provider webhook secret, and existing OAuth/admin auth. Never expose secrets in React/Vite variables.
