# Database

D1 schema is in `worker/schema.sql`. Configure the `DB` binding in `worker/wrangler.toml`, set the actual database ID, then apply the schema.

Tables include `bot_status`, `premium_plans`, `premium_subscriptions`, `upi_settings`, `upi_payments`, and `admin_users`. Plan prices are stored in paise (₹199 = 19900). UPI settings start disabled (`enabled = 0`); after securing Discord user/admin authentication, configure the UPI ID, account name, optional QR image URL, and enable the setting through a controlled migration or admin-only operation.

UPI payment references are user-submitted claims, not proof of receipt. Only an authenticated admin who independently verifies the amount, UTR, and payee in the receiving account may approve. Approval records reviewer/time and creates the subscription transactionally. The current repository intentionally fails closed because OAuth and admin authorization are not implemented. Do not enable payments until those controls are complete.
