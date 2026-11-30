-- Additive tables for AI-assisted UPI evidence, trusted bank events, and audit history.
-- Review worker/migrations/0002_ai_upi_verification.sql before applying to an existing DB.
CREATE TABLE IF NOT EXISTS payment_evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL,
  r2_key TEXT NOT NULL UNIQUE, content_type TEXT NOT NULL, uploaded_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_payment_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL,
  extracted_amount INTEGER, extracted_utr TEXT, claimed_success INTEGER NOT NULL DEFAULT 0,
  risk_level TEXT NOT NULL, findings TEXT NOT NULL, model_name TEXT NOT NULL, checked_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bank_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, provider_transaction_id TEXT NOT NULL UNIQUE,
  utr TEXT NOT NULL, amount INTEGER NOT NULL, currency TEXT NOT NULL,
  recipient_verified INTEGER NOT NULL, transaction_status TEXT NOT NULL,
  received_at INTEGER NOT NULL, matched_order_id TEXT
);
CREATE TABLE IF NOT EXISTS payment_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, actor TEXT NOT NULL,
  action TEXT NOT NULL, details TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payment_evidence_order ON payment_evidence(order_id);
CREATE INDEX IF NOT EXISTS idx_ai_checks_order ON ai_payment_checks(order_id);
CREATE INDEX IF NOT EXISTS idx_bank_utr ON bank_transactions(utr);
CREATE INDEX IF NOT EXISTS idx_payment_audit_order ON payment_audit(order_id);
