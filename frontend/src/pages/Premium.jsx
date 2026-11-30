import { useState } from 'react';
import { Crown } from 'lucide-react';
import PremiumCard from '../components/PremiumCard';
import { createUPIOrder, submitUPIReference } from '../services/payment';

const plans = [
  { id: 1, name: 'Monthly', price: '₹199', duration: '30 Days', features: ['Premium bot commands', 'Priority support', 'Premium server features'] },
  { id: 2, name: 'Quarterly', price: '₹499', duration: '90 Days', features: ['Everything in Monthly', 'Extended premium access', 'Priority support'] },
  { id: 3, name: 'Yearly', price: '₹1499', duration: '365 Days', features: ['Everything in Quarterly', 'Long-term premium access', 'Priority support'] },
];

export default function Premium() {
  const [order, setOrder] = useState(null);
  const [utr, setUtr] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function startPayment(plan) {
    setBusy(true); setMessage('');
    try { setOrder(await createUPIOrder(plan.id)); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function sendReference(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await submitUPIReference(order.orderId, utr);
      setMessage(`Reference submitted: ${result.status}. Premium is not active until admin verification.`);
      setOrder(null); setUtr('');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="container">
      <section className="page-heading"><Crown size={40} aria-hidden="true" /><h1>DORAEMON PREMIUM</h1><p>UPI QR + UPI ID with manual payment review.</p><p className="notice">UPI checkout is disabled until Discord login, UPI settings, and admin verification are configured.</p></section>
      {message && <p className="payment-message" role="status">{message}</p>}
      <div className="plans">{plans.map((plan) => <PremiumCard key={plan.name} plan={plan} onPurchase={() => startPayment(plan)} />)}</div>
      {busy && <p className="refresh-text" role="status">Working…</p>}
      {order && <section className="stat-card payment-panel"><h2>Pay by UPI</h2><p>Order: <code>{order.orderId}</code></p><p>Amount: ₹{order.amount}</p><p>Payee: {order.accountName} · <code>{order.upiId}</code></p>{order.qrImage && <img className="upi-qr" src={order.qrImage} alt="UPI payment QR code" />}{order.paymentLink && <a className="primary-btn" href={order.paymentLink}>Open a UPI app</a>}<p>After paying, submit the UTR/reference. Premium is activated only after an administrator checks the receiving account.</p><form onSubmit={sendReference}><label htmlFor="upi-utr">UPI UTR / transaction reference</label><input id="upi-utr" value={utr} onChange={(event) => setUtr(event.target.value)} minLength={8} maxLength={30} pattern="[A-Za-z0-9]{8,30}" required /><button className="primary-btn" disabled={busy}>Submit for verification</button></form></section>}
    </main>
  );
}
