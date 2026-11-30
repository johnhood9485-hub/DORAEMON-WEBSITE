# API reference

Base URL: your Cloudflare Worker URL. JSON responses use `Cache-Control: no-store`.

## `GET /api/status`
Public bot status. Returns `online`, `status`, server/user counts, ping, uptime, and heartbeat timestamp.

## `POST /api/upi/orders`
Creates a UPI payment request for an active plan. Requires authenticated Discord user and a guild the user can manage. Body: `{ "planId": 1, "guildId": "12345678901234567" }`. The server derives the Discord user ID from the authenticated session; client-supplied user IDs are not accepted. Returns UPI ID, payee, amount, optional QR URL, UPI deep link, and order ID. An order is not proof of payment.

## `POST /api/upi/references`
Requires the same authenticated user. Body: `{ "orderId": "<uuid>", "utr": "<transaction-reference>" }`. UTRs are unique. Submission only queues a payment for manual review and does not activate premium.

## `POST /api/admin/upi/payments/{orderId}/review`
Requires authenticated admin authorization. Body for approval: `{ "action": "approve", "confirmedReceived": true }`; rejection: `{ "action": "reject" }`. Approval must follow independent verification of the received amount, UTR, and recipient against the receiving account. The backend records the reviewer and grants the plan duration transactionally. Never approve based solely on a user-supplied UTR or screenshot.

**Important:** Discord OAuth/session and admin identity middleware are not implemented yet, so checkout and review endpoints fail closed and remain unavailable. Set up authentication and authorization before enabling UPI settings. CORS is not authentication.
