import { useEffect,useState } from "react";
const API=import.meta.env.VITE_API_URL;
export default function AdminPayments(){
  const [items,setItems]=useState([]); const [message,setMessage]=useState("");
  async function refresh(){
    const r=await fetch(`${API}/api/admin/payments`,{credentials:"include"});
    const d=await r.json(); if(!r.ok) throw new Error(d.error||"Unable to load queue"); setItems(d);
  }
  useEffect(()=>{refresh().catch(e=>setMessage(e.message));},[]);
  async function decide(orderId,decision){
    const body={orderId}; if(decision==="reject") body.reason="Rejected by administrator";
    const r=await fetch(`${API}/api/admin/payments/${decision}`,{method:"POST",
      credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const d=await r.json(); if(!r.ok) return setMessage(d.error||"Action failed");
    setMessage(d.status||"Updated"); await refresh();
  }
  return <main><h1>Admin Mode Active</h1><h2>AI UPI Verification Queue</h2>
    {items.map(p=><article key={p.order_id} className="payment-card">
      <h3>Order: {p.order_id}</h3><p>Amount: ₹{(p.amount/100).toFixed(2)}</p>
      <p>UTR: {p.utr||"Not submitted"}</p><p>AI risk: {p.risk_level||"Not analyzed"}</p>
      <p>AI amount: {p.extracted_amount==null?"Unreadable":`₹${(p.extracted_amount/100).toFixed(2)}`}</p>
      <p>AI UTR: {p.extracted_utr||"Unreadable"}</p><p>Bank: {p.bank_status}; Admin: {p.admin_status}</p>
      <pre>{p.findings||"No AI findings"}</pre>
      <button disabled={p.bank_status!=="verified"||p.risk_level==="high"||
        p.extracted_amount!==p.amount||!p.extracted_utr||
        p.extracted_utr.toUpperCase()!==(p.utr||"").toUpperCase()}
        onClick={()=>decide(p.order_id,"approve")}>Approve & activate</button>
      <button onClick={()=>decide(p.order_id,"reject")}>Reject</button>
    </article>)}<p role="status">{message}</p></main>;
}
