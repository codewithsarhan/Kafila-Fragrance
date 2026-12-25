import { useEffect, useMemo, useState } from "react";
import OrderActionRow from "../../components/admin/OrderActionRow";
import Loader from "../../components/common/Loader";
import { subscribeOrders, syncOrderStatus } from "../../services/orderService";

const filters = ["All", "Pending", "Accepted", "Rejected"];

export default function ManageOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");

  useEffect(() => subscribeOrders((data) => { setOrders(data); setLoading(false); }, (subscriptionError) => { setError(subscriptionError.message); setLoading(false); }), []);

  const filtered = useMemo(() => filter === "All" ? orders : orders.filter((order) => order.status === filter), [orders, filter]);

  async function updateStatus(order, status, note) {
    await syncOrderStatus(order, status, note);
  }

  return (
    <div className="admin-page"><div className="admin-page-heading"><div><p className="eyebrow">FULFILMENT</p><h1>Orders <span>{orders.length}</span></h1><p>Review and update your customers' orders.</p></div></div>
      {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
      <div className="admin-filter-tabs">{filters.map((value) => <button key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{value}<span>{value === "All" ? orders.length : orders.filter((order) => order.status === value).length}</span></button>)}</div>
      {loading ? <Loader label="Loading orders" /> : filtered.length ? <div className="order-list">{filtered.map((order) => <OrderActionRow key={order.id} order={order} onStatusChange={updateStatus} />)}</div> : <div className="admin-empty"><span>◷</span><h2>No {filter === "All" ? "" : `${filter.toLowerCase()} `}orders yet.</h2><p>New customer orders will appear here.</p></div>}
    </div>
  );
}