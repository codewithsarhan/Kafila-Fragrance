import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formatCurrency } from "../../utils/formatCurrency";
import { getCloudinaryProductImageUrl } from "../../utils/productImage";

export default function OrderActionRow({ order, onStatusChange }) {
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState(order.adminNote || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [receiptOpen, setReceiptOpen] = useState(false);

  async function changeStatus(status) {
    setSaving(true);
    setError("");
    try {
      await onStatusChange(order, status, note);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="order-card">
      <div className="order-card-top"><div><span className="order-code">{order.trackingId}</span><span className={`status-pill status-${order.status?.toLowerCase()}`}>{order.status}</span></div><button className="expand-order" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>{expanded ? "Close details −" : "Order details +"}</button></div>
      <div className="order-card-summary"><div><small>CUSTOMER</small><strong>{order.customerName}</strong><span>{order.phone}</span></div><div><small>PLACED</small><strong>{order.createdAt?.toDate ? order.createdAt.toDate().toLocaleString() : "Just now"}</strong><span>{order.city}</span></div><div><small>TOTAL</small><strong>{formatCurrency(order.total)}</strong><span>{order.paymentMethod === "ONLINE" ? `Online · ${order.onlineProvider || ""}` : "Cash on delivery"}</span></div></div>
      {expanded && <div className="order-expanded"><div className="order-customer-details"><p><b>Address</b><span>{order.address}, {order.city}</span></p><p><b>Email</b><span>{order.email || "Not provided"}</span></p><p><b>Customer note</b><span>{order.notes || "—"}</span></p>{order.paymentMethod === "ONLINE" && <><p><b>Transaction ID</b><span>{order.transactionId || "—"}</span></p>{getCloudinaryProductImageUrl(order.paymentProofUrl) && <button className="receipt-link" onClick={() => setReceiptOpen(true)}>Preview payment receipt ↗</button>}</>}</div><div className="order-items-list"><b>Items · Discount and tax breakdown</b>{(order.items || []).map((item, index) => <div className="admin-order-line" key={`${item.id}-${index}`}><span>{item.name} · {item.size} × {item.quantity}<small>Original {formatCurrency(item.price)} each · Discount {formatCurrency((item.discountAmount || 0) * item.quantity)} · Tax {Number(item.taxPercent) || 0}% ({formatCurrency(item.lineTax || 0)})</small></span><strong>{formatCurrency(item.lineSubtotal ?? (item.unitPrice ?? item.price) * item.quantity)}</strong></div>)}<div className="admin-order-totals"><span>Subtotal after discounts <b>{formatCurrency(order.subtotal)}</b></span><span>Product tax <b>{formatCurrency(order.taxAmount)}</b></span><span>Delivery <b>{formatCurrency(order.deliveryCharge)}</b></span><span>Order total <b>{formatCurrency(order.total)}</b></span></div></div><label className="field-label">Admin note<textarea rows="2" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional update for the customer" /></label>
          {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
          <div className="order-action-buttons">{order.status !== "Accepted" && <button className="button button-gold" disabled={saving} onClick={() => changeStatus("Accepted")}>{saving ? "Saving..." : "✓ Accept order"}</button>}{order.status !== "Rejected" && <button className="button button-danger" disabled={saving} onClick={() => changeStatus("Rejected")}>{saving ? "Saving..." : "× Reject order"}</button>}</div>
        </div>}
      <AnimatePresence>{receiptOpen && getCloudinaryProductImageUrl(order.paymentProofUrl) && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) setReceiptOpen(false); }}><motion.div className="modal-card receipt-modal" role="dialog" aria-modal="true" aria-label="Payment receipt" initial={{ y: 16, scale: .98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 12, scale: .985 }}><div className="modal-heading"><div><p className="eyebrow">PAYMENT PROOF</p><h2>{order.trackingId}</h2></div><button className="close-button" onClick={() => setReceiptOpen(false)} aria-label="Close receipt preview">×</button></div><img src={getCloudinaryProductImageUrl(order.paymentProofUrl)} alt={`Payment receipt for ${order.trackingId}`} /><a className="receipt-link" href={getCloudinaryProductImageUrl(order.paymentProofUrl)} target="_blank" rel="noreferrer">Open original image ↗</a></motion.div></motion.div>}</AnimatePresence>
    </article>
  );
}