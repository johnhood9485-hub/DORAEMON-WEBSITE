# DORAEMON AI UPI Verification — Integration Pack

Selected flow: AI-assisted review + admin approval (`ai_admin`), screenshot + UTR evidence (`both`), and premium activation only after trusted bank confirmation AND an authenticated administrator approves the payment.

This adds an integration layer to the existing React + Cloudflare Workers + D1 + R2 + Python Discord bot project. It does not replace your existing bot token, commands, startup lifecycle, or OAuth implementation.

## Safety requirements

AI can extract details from a screenshot, but cannot prove that funds reached your account. Premium activation is blocked unless a trusted provider adapter verifies a successful transaction to the expected recipient and an administrator approves it. Never approve based only on screenshots, UTRs, AI output, or user claims.

The bank webhook accepts only normalized events after provider-specific signature verification. The included HMAC sample is suitable only if your provider documents that exact signature format. Auth integration functions intentionally fail closed until connected to your existing verified OAuth/admin sessions.

## Before deployment

1. Back up your website, bot, D1 database, and R2 bucket.
2. Inspect existing payment/subscription schemas and apply the additive migration only after checking for existing columns.
3. Bind D1 as `DB`, private R2 as `EVIDENCE_BUCKET`, and Workers AI as `AI`.
4. Implement `getDiscordUser()` and `requireAdmin()` using existing verified auth. Never trust user/admin IDs from React.
5. Implement a provider-specific bank webhook adapter using the provider's official signature/recipient verification requirements.
6. Configure `PAYMENT_VISION_MODEL` to an image-capable Workers AI model available in your account.
7. Restrict CORS to your exact frontend origin and protect cookie-authenticated mutations with CSRF defenses.
8. Test sandbox transactions and duplicate/replay cases before accepting real payments.

## Expected existing columns

`upi_payments`: `order_id, discord_user_id, guild_id, plan_id, amount, status, utr, evidence_key, ai_status, bank_status, admin_status, created_at, verified_at, verified_by, rejection_reason`.

`premium_plans`: `id, duration_days`; `premium_subscriptions`: `discord_user_id, guild_id, plan_id, starts_at, expires_at, status, source_order_id`.

Amounts use integer paise (₹199.00 = `19900`). Adapt SQL to your actual schema. No existing `.env`, Discord token, bot startup, or commands are replaced.
