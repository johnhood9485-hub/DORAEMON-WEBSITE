# Doraemon Website — Vercel edition

This package converts the original Doraemon website to Vercel Functions. Website data and payment requests are stored in Neon Postgres; uploaded QR and payment-proof files are stored in Vercel Blob. No admin settings or uploaded files are written to the function's local filesystem.

## Included

- Existing Doraemon website design retained.
- Owner admin PIN login (set `ADMIN_PIN` in Vercel environment variables).
- Add, edit and remove subscription plans.
- Edit UPI ID, payee name and upload/replace PNG/JPG QR image.
- Edit Discord support invite, Discord community invite, GitHub URL, bot invite and support email.
- Discord OAuth2 login and profile display.
- Premium purchase request with UTR and uploaded payment proof.
- Admin payment review; approval assigns the configured Discord Premium role using the bot token.
- Live bot status based on a signed bot heartbeat (90-second freshness window).
- Persistent PostgreSQL storage and Vercel Blob storage.

## Deploy to Vercel

1. Put the contents of this folder at the root of a GitHub repository. The root must contain `package.json`, `vercel.json`, `api/` and `public/`.
2. Import that repository in Vercel.
3. Set **Root Directory** to `.` (repository root), **Framework Preset** to `Other`.
4. Build Command: `npm run build` (or leave Vercel's default build command disabled if it asks); Output Directory: leave blank; Install Command: `npm install`.
5. Create a Neon Postgres database and copy its pooled connection string into `DATABASE_URL`.
6. In Vercel Storage, create a Blob store and add its `BLOB_READ_WRITE_TOKEN` to the project environment variables.
7. Add every variable from `.env.example` in Vercel → Project → Settings → Environment Variables. Use unique random values for `SESSION_SECRET` and `BOT_HEARTBEAT_SECRET`, and a private value for `ADMIN_PIN`.
8. In Discord Developer Portal → OAuth2, add this exact redirect URL (replace with your deployed domain): `https://YOUR-VERCEL-DOMAIN/api/auth/callback`.
9. Ensure the Discord bot is in your server and has **Manage Roles** permission. Move the bot's highest role above the Premium role in Server Settings → Roles. Configure `DISCORD_GUILD_ID` and `PREMIUM_ROLE_ID`.
10. Redeploy after adding or changing environment variables.

## Vercel project settings

- Vercel Team: your own team
- Project Name: `doraemon-website`
- Root Directory: `.`
- Framework Preset: `Other`
- Build Command: `npm run build`
- Output Directory: blank
- Install Command: `npm install`

Do not select Python. This project is Node.js serverless functions.

## Discord bot heartbeat

The bot must send a POST request every 30 seconds to `https://YOUR-VERCEL-DOMAIN/api/bot/heartbeat` with header `x-bot-secret: BOT_HEARTBEAT_SECRET` and JSON body such as:

```json
{
  "guilds": 12,
  "members": 1200,
  "latency_ms": 48,
  "uptime_seconds": 3600,
  "commands": 25,
  "shards": 1
}
```

Example for discord.py (add to your bot after it is ready):

```python
import os, aiohttp, discord
from discord.ext import tasks

@tasks.loop(seconds=30)
async def send_website_heartbeat():
    if not bot.is_ready():
        return
    payload = {
        "guilds": len(bot.guilds),
        "members": sum(g.member_count or 0 for g in bot.guilds),
        "latency_ms": round(bot.latency * 1000),
        "uptime_seconds": int((discord.utils.utcnow() - bot_start_time).total_seconds()),
        "commands": len(bot.commands),
        "shards": bot.shard_count or 1
    }
    headers = {"x-bot-secret": os.environ["BOT_HEARTBEAT_SECRET"]}
    async with aiohttp.ClientSession() as session:
        async with session.post(
            "https://YOUR-VERCEL-DOMAIN/api/bot/heartbeat",
            json=payload, headers=headers, timeout=10
        ) as response:
            response.raise_for_status()

@send_website_heartbeat.before_loop
async def before_heartbeat():
    await bot.wait_until_ready()

# Start once, after defining bot and bot_start_time:
send_website_heartbeat.start()
```

Replace `bot` with your actual discord.py bot/client variable and define `bot_start_time = discord.utils.utcnow()` when the process starts. Store `BOT_HEARTBEAT_SECRET` in the bot host's environment variables too. Never put the bot token in website JavaScript or a public repository.

## Payment and premium workflow

1. Admin configures plans, UPI ID, payee name and QR image.
2. A user signs in with Discord, selects a paid plan, pays externally through their UPI app and submits UTR plus payment proof.
3. Admin checks the actual transaction in their UPI/bank account, then approves or rejects the request.
4. Approval asks Discord to assign the configured Premium role to that user's Discord account.

This is **manual payment verification**, not automatic UPI verification. Never request a user's UPI PIN or OTP. The website does not charge a payment automatically.

## Security notes

- Keep all secrets only in Vercel environment variables; never add `.env` to GitHub.
- Use HTTPS and strong random secrets.
- Admin and Discord user sessions use separate signed, HttpOnly cookies.
- Uploaded files are size-limited and stored in Blob.
- Payment proof files are stored in a public Blob store because the admin review screen links to them. Treat proof URLs as sensitive; anyone who obtains a URL may view that file. For stricter privacy, switch to private object storage and signed download URLs before production use.
- Discord OAuth requests only `identify`; it does not request access to a user's servers.
- The bot heartbeat endpoint requires a shared secret.
- This package does not automatically change the bot's existing premium database; it assigns a Discord role after admin approval. If your bot uses a separate premium database, add a bot-side role/database sync listener.
