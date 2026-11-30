# Doraemon website admin upgrade

Install on Node.js 18+: `npm install`; copy `.env.example` to `.env`; set a strong ADMIN_PASSWORD and random SESSION_SECRET; set NODE_ENV=production; start with `npm start`. Use HTTPS. Keep `data/` and `public/uploads/` persistent and writable.

Open More -> Website admin. Admin can add/edit/remove plans, edit UPI ID/payee name, upload a PNG/JPG/JPEG QR (max 3 MB), and edit Discord support/community, bot invite, GitHub and email links. Settings persist in data/config.json.

Important: This admin login is separate from Discord OAuth. UPI details and QR are displayed for manual payments only; there is no automatic payment verification or premium role activation. Verify payments in your UPI/bank app; never request a UPI PIN/OTP. `/api/status` is currently an offline placeholder and must be connected to your bot for real metrics. Default Express sessions are in-memory; use Redis for multi-instance hosting.
