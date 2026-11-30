import { useState } from "react";
const API = import.meta.env.VITE_API_URL;
export default function PaymentEvidence({ orderId }) {
  const [utr,setUtr]=useState(""); const [image,setImage]=useState(null);
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  async function submit(e) {
    e.preventDefault();
    if(!image || !utr.trim()) return setMessage("Enter UTR and attach screenshot.");
    const body=new FormData(); body.append("orderId",orderId);
    body.append("utr",utr.trim()); body.append("screenshot",image); setBusy(true);
    try {
      const r=await fetch(`${API}/api/upi/evidence`,{method:"POST",credentials:"include",body});
      const d=await r.json(); if(!r.ok) throw new Error(d.error||"Submission failed");
      setMessage("Evidence received. Waiting for bank confirmation and admin review.");
    } catch(e){setMessage(e.message);} finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="payment-evidence">
    <h2>UPI Payment Verification</h2><label>UPI UTR / transaction reference</label>
    <input value={utr} onChange={e=>setUtr(e.target.value)} minLength={8} maxLength={30} required/>
    <label>Payment screenshot (PNG/JPG, max 3 MB)</label>
    <input type="file" accept="image/png,image/jpeg" onChange={e=>setImage(e.target.files?.[0]||null)} required/>
    <button disabled={busy}>{busy?"Submitting…":"Submit evidence"}</button>
    <p aria-live="polite">{message}</p>
  </form>;
}
