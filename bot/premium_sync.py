"""Example client for syncing verified premium entitlements to the existing bot.
Adapt this client to your bot's existing task and premium-role logic; it does not
create a bot or change its token, startup, commands, or current premium system.
"""
import os
import aiohttp

API_BASE = os.environ['DORAEMON_API_BASE'].rstrip('/')
BOT_SYNC_SECRET = os.environ['BOT_SYNC_SECRET']


async def fetch_active_subscriptions():
    headers = {'Authorization': f'Bearer {BOT_SYNC_SECRET}'}
    async with aiohttp.ClientSession() as session:
        async with session.get(
            f'{API_BASE}/internal/bot/active-subscriptions',
            headers=headers,
            timeout=aiohttp.ClientTimeout(total=15),
        ) as response:
            response.raise_for_status()
            return await response.json()


# Implement/authenticate /internal/bot/active-subscriptions in your Worker, then
# apply returned entitlements using your existing premium role logic.
