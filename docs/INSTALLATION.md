# Installation guide

## Requirements

Node.js and npm; a Cloudflare account with Workers and D1; Python 3.10+ and an existing `discord.py` bot for optional heartbeat reporting.

## Frontend

```sh
cd frontend
cp .env.example .env.local
# Set VITE_API_URL to the deployed Worker URL (or local Wrangler URL).
npm install
npm run dev
```

## Worker and D1

```sh
cd worker
npm install -D wrangler
npx wrangler login
npx wrangler d1 create doraemon-db
```

Copy the returned database ID into `wrangler.toml`, set `ALLOWED_ORIGIN` to your exact frontend origin, and apply the schema:

```sh
npx wrangler d1 execute doraemon-db --remote --file=schema.sql
npx wrangler secret put BOT_BRIDGE_SECRET
npx wrangler deploy
```

UPI configuration is disabled by default. The `upi_settings` table must be configured with your UPI ID, account/payee name, optional QR image URL, and enabled flag after you have implemented and tested Discord OAuth/session authentication and admin authorization. The current middleware deliberately denies identity checks, so UPI order/reference/review endpoints return unavailable until secure auth is added. Do not enter real payment details into public source files.

## Existing Discord bot heartbeat

Install `discord-bot-bridge/requirements.txt`, set `BOT_API_URL` and `BOT_BRIDGE_SECRET` in the bot process environment, then initialize `WebsiteHeartbeat` from your existing bot's startup lifecycle. Close it during shutdown. Do not create another bot instance or expose the bot token.

## Payment safety

This project uses a UPI deep link/QR and manual admin verification design; it does not integrate Razorpay or automatically verify bank transfers. A submitted UTR is only a claim. Verify the amount, transaction reference, and recipient in the receiving account before approving. Do not activate subscriptions or accept payment claims based only on screenshots or user-provided identifiers.
