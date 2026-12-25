import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { subscribeProducts } from "../../services/productService";
import { subscribeOrders } from "../../services/orderService";
import { subscribeMessages } from "../../services/messageService";
import { formatCurrency } from "../../utils/formatCurrency";
import Loader from "../../components/common/Loader";
import { hasFirebaseConfig } from "../../config/env";

export default function Dashboard() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(hasFirebaseConfig ? 0 : 3);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    const subscriptions = [];
    const fail = (subscriptionError) => { setError(subscriptionError.message); setLoaded((value) => Math.min(3, value + 1)); };
    const accept = (setter) => (data) => { setter(data); setLoaded((value) => Math.min(3, value + 1)); };
    subscriptions.push(subscribeProducts(accept(setProducts), fail));
    subscriptions.push(subscribeOrders(accept(setOrders), fail));
    subscriptions.push(subscribeMessages(accept(setMessages), fail));
    return () => subscriptions.forEach((unsubscribe) => unsubscribe?.());
  }, []);

  const pending = orders.filter((order) => order.status === "Pending").length;
  const accepted = orders.filter((order) => order.status === "Accepted").length;
  const revenue = useMemo(() => orders.filter((order) => order.status === "Accepted").reduce((sum, order) => sum + (Number(order.total) || 0), 0), [orders]);
  const cards = [
    { label: "Total products", value: products.length, icon: "✦", tone: "gold" },
    { label: "Pending orders", value: pending, icon: "◷", tone: "amber" },
    { label: "Accepted orders", value: accepted, icon: "✓", tone: "green" },
    { label: "Unread messages", value: messages.filter((message) => !message.read).length, icon: "✉", tone: "blue" },
    { label: "Accepted revenue", value: formatCurrency(revenue), icon: "↗", tone: "gold" },
  ];

  return (
    <div className="admin-page"><div className="admin-page-heading"><div><p className="eyebrow">YOUR STORE AT A GLANCE</p><h1>Good to see you.</h1><p>Here's what's happening at Kafila today.</p></div></div>
      {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
      {loaded < 3 && !products.length && !orders.length && !messages.length ? <Loader label="Gathering store activity" /> : <div className="dashboard-stat-grid">{cards.map((card) => <div className="dashboard-stat-card" key={card.label}><span className={`stat-icon ${card.tone}`}>{card.icon}</span><span className="stat-label">{card.label}</span><strong>{card.value}</strong>{card.label === "Pending orders" && pending > 0 && <Link to="/admin/orders">Review orders →</Link>}</div>)}</div>}
      <section className="dashboard-lower"><div className="dashboard-panel"><div className="panel-heading"><div><p className="eyebrow">NEEDS YOUR ATTENTION</p><h2>Recent orders</h2></div><Link to="/admin/orders">View all →</Link></div>{orders.slice(0, 5).map((order) => <Link className="dashboard-order-row" to="/admin/orders" key={order.id}><span className="order-mini-icon">✦</span><span><strong>{order.customerName || "Customer"}</strong><small>{order.trackingId}</small></span><b>{formatCurrency(order.total)}</b><span className={`status-pill status-${order.status?.toLowerCase()}`}>{order.status}</span></Link>)}{orders.length === 0 && <p className="admin-empty-copy">Your recent orders will appear here.</p>}</div>
        <div className="dashboard-panel quick-actions"><div className="panel-heading"><div><p className="eyebrow">SHORTCUTS</p><h2>Quick actions</h2></div></div><Link to="/admin/products"><span>＋</span><b>Add a product</b><i>↗</i></Link><Link to="/admin/orders"><span>◷</span><b>Review pending orders</b><i>↗</i></Link><Link to="/admin/settings"><span>⚙</span><b>Update store settings</b><i>↗</i></Link><Link to="/admin/messages"><span>✉</span><b>Open customer inbox</b><i>↗</i></Link></div></section>
    </div>
  );
}