import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getTracking } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";

export default function TrackOrder() {
  const [searchParams] = useSearchParams();
  const [trackingId, setTrackingId] = useState(searchParams.get("id")?.toUpperCase() || "");
  const [order, setOrder] = useState(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setOrder(null);
    setSearched(false);
    const normalized = trackingId.trim().toUpperCase();
    if (!/^KF-[A-Z0-9]{6}$/.test(normalized)) {
      setError("Enter a tracking number in the format KF-XXXXXX.");
      return;
    }
    setLoading(true);
    try {
      setOrder(await getTracking(normalized));
      setSearched(true);
    } catch (trackingError) {
      setError(`We couldn't check this order right now. ${trackingError.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-main">
      <section className="page-hero"><div className="container"><p className="eyebrow">A LITTLE CLOSER</p><h1>Your order, <em>in view.</em></h1><p>Enter the tracking number from your confirmation to see the latest update.</p></div></section>
      <section className="container track-section">
        <form className="track-form" onSubmit={handleSubmit}><label className="field-label" htmlFor="trackingId">Tracking number</label><div className="track-input-row"><input id="trackingId" value={trackingId} onChange={(event) => setTrackingId(event.target.value.toUpperCase())} placeholder="KF-XXXXXX" maxLength={9} autoComplete="off" /><button className="button button-gold" disabled={loading}>{loading ? "Checking..." : "Track order"} <span>→</span></button></div><small>Example: KF-A1B2C3</small></form>
        {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
        {searched && !order && <div className="tracking-result awaiting"><span className="status-icon">✧</span><h2>Awaiting admin review</h2><p>We have your tracking number, but its latest status is not available yet. Please check back shortly.</p></div>}
        {order && <div className={`tracking-result status-${order.status?.toLowerCase()}`}><div className="tracking-result-top"><span className="status-icon">{order.status === "Accepted" ? "✓" : order.status === "Rejected" ? "×" : "◷"}</span><span className="status-pill">{order.status || "Pending"}</span></div><p className="eyebrow">{order.trackingId}</p><h2>{order.status === "Accepted" ? "Your order is on its way." : order.status === "Rejected" ? "An update about your order." : "Your order is being reviewed."}</h2><div className="tracking-details"><div><span>Destination</span><strong>{order.city || "—"}</strong></div><div><span>Items</span><strong>{order.itemCount ?? "—"}</strong></div><div><span>Total</span><strong>{formatCurrency(order.total)}</strong></div><div><span>Payment</span><strong>{order.paymentMethod === "ONLINE" ? "Online payment" : "Cash on delivery"}</strong></div></div>{order.adminNote && <div className="admin-note"><span>NOTE FROM KAFILA</span><p>{order.adminNote}</p></div>}</div>}
      </section>
    </main>
  );
}