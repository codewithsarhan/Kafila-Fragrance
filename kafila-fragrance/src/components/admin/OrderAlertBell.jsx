import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { subscribePendingOrders } from "../../services/orderService";

export default function OrderAlertBell() {
  const [pending, setPending] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => subscribePendingOrders(setPending, (error) => console.error("Pending-order listener failed:", error)), []);

  return (
    <div className="alert-bell-wrap">
      <button className="icon-button alert-bell" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${pending.length} pending orders`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>
        {pending.length > 0 && <span className="alert-count">{pending.length}</span>}
      </button>
      {open && <div className="alert-dropdown"><div className="alert-dropdown-head"><strong>Pending orders</strong><span>{pending.length}</span></div>{pending.length === 0 ? <p className="alert-empty">You're all caught up.</p> : pending.slice(0, 5).map((order) => <Link key={order.id} to="/admin/orders" onClick={() => setOpen(false)} className="alert-order"><span><strong>{order.customerName || "New customer"}</strong><small>{order.trackingId}</small></span><b>{order.total ? `Rs. ${Number(order.total).toLocaleString("en-PK")}` : "New"}</b></Link>)}<Link className="alert-view-all" to="/admin/orders" onClick={() => setOpen(false)}>View all orders →</Link></div>}
    </div>
  );
}