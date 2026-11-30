import { useEffect, useState } from 'react';

const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export default function AdminPayments() {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  const [evidence, setEvidence] = useState({});
  async function refresh() {
    const response = await fetch(`${API}/api/admin/payments`, { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to load queue');
    setItems(data);
  }
  useEffect(() => { refresh().catch((error) => setMessage(error.message)); }, []);
  async function decide(orderId, decision) {
    const response = await fetch(`${API}/api/admin/payments/${decision}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, ...(decision === 'approve' ? { confirmedReceived: true } : { reason: 'Rejected by administrator' }) }) });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || 'Action failed'); return; }
    setMessage(data.status || 'Updated'); await refresh();
  }
  async function loadEvidence(orderId) {
    const response = await fetch(`${API}/api/admin/payments/evidence?orderId=${encodeURIComponent(orderId)}`, { credentials: 'include' });
    if (!response.ok) throw new Error('Unable to load private evidence');
    const url = URL.createObjectURL(await response.blob());
    setEvidence((previous) => ({ ...previous, [orderId]: url }));
  }
  return <main className="container"><h1>Admin Mode Active</h1><h2>AI UPI Verification Queue</h2>
    {items.map((payment) => <article key={payment.order_id} className="payment-card stat-card">
      <h3>Order: {payment.order_id}</h3><p>Amount: ₹{(payment.amount / 100).toFixed(2)}</p><p>UTR: {payment.utr || 'Not submitted'}</p>
      <p>AI risk: {payment.risk_level || 'Not analyzed'}</p><p>AI amount: {payment.extracted_amount == null ? 'Unreadable' : `₹${(payment.extracted_amount / 100).toFixed(2)}`}</p>
      <p>AI UTR: {payment.extracted_utr || 'Unreadable'}</p><p>Bank: {payment.bank_status}; Admin: {payment.admin_status}</p><pre>{payment.findings || 'No AI findings'}</pre>
      {evidence[payment.order_id] ? <img className="upi-qr" src={evidence[payment.order_id]} alt="User-submitted payment screenshot" /> : <button onClick={() => loadEvidence(payment.order_id).catch((error) => setMessage(error.message))}>View private evidence</button>}
      <button disabled={payment.bank_status !== 'verified' || payment.risk_level === 'high' || payment.extracted_amount !== payment.amount || !payment.extracted_utr || payment.extracted_utr.toUpperCase() !== (payment.utr || '').toUpperCase()} onClick={() => decide(payment.order_id, 'approve')}>Approve &amp; activate</button>
      <button onClick={() => decide(payment.order_id, 'reject')}>Reject</button>
    </article>)}<p role="status">{message}</p></main>;
}
