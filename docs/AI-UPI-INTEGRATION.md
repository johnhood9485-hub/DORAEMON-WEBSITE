# AI-assisted UPI verification integration

- `worker/src/routes/payments.js` accepts authenticated screenshot + UTR evidence and stores the file in private R2.
- `worker/src/ai/analyzePayment.js` extracts screenshot fields using Workers AI as untrusted evidence only.
- `worker/src/routes/bank.js` accepts normalized bank events after provider signature verification.
- `worker/src/routes/admin.js` provides an authenticated review queue and activates premium only when bank confirmation and admin approval conditions are met.
- `worker/src/auth.js` is a fail-closed integration contract; connect it to existing verified auth.
- `worker/migrations/0002_ai_upi_verification.sql` adds the evidence, AI, bank-event, and audit tables and columns.
- `frontend/src/components/PaymentEvidence.jsx` and `AdminPayments.jsx` are app components; mount them in your existing pages/router.
- `discord-bot-bridge/premium_sync.py` is an example client; the protected endpoint still needs implementation.

See root `INSTALL_CHECKLIST.md` and `README.md` before deploying. A user-supplied UTR or screenshot is never proof of payment.
