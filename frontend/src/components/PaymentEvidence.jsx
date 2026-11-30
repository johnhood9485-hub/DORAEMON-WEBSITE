import { useState } from 'react';
const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export default function PaymentEvidence({ orderId }) {
  const [utr, setUtr] = useState(''); const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (!image || !utr.trim()) { setMessage('Enter UTR and attach screenshot.'); return; }
    const body = new FormData(); body.append('orderId', orderId); body.append('utr', utr.trim()); body.append('screenshot', image); setBusy(true);
    try {
      const response = await fetch(`${API}/api/upi/evidence`, { method: 'POST', credentials: 'include', body });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Submission failed');
      setMessage('Evidence received. Waiting for trusted bank confirmation and admin review.');
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="payment-evidence">
    <h2>UPI Payment Verification</h2><label htmlFor="upi-utr">UPI UTR / transaction reference</label>
    <input id="upi-utr" value={utr} onChange={(event) => setUtr(event.target.value)} minLength={8} maxLength={30} pattern="[A-Za-z0-9]{8,30}" required />
    <label htmlFor="upi-screenshot">Payment screenshot (PNG/JPG, max 3 MB)</label>
    <input id="upi-screenshot" type="file" accept="image/png,image/jpeg" onChange={(event) => setImage(event.target.files?.[0] || null)} required />
    <button disabled={busy}>{busy ? 'Submitting…' : 'Submit evidence'}</button><p aria-live="polite">{message}</p>
  </form>;
}
