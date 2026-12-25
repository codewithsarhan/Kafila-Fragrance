import { useState } from "react";
import { Download, Printer, X } from "lucide-react";
import { formatCurrency, formatCustomerCode, formatDate } from "../../lib/format";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";
import { brand } from "../../config/brand";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildReceiptHtml({ receiptStore, receiptOrder, customerCode, statusLabel, currency }) {
  const rows = (receiptOrder.items || []).map((item) => {
    const sizeText = Number(item.sizeMl) > 0 ? `<br><small>${escapeHtml(item.sizeMl)} ml</small>` : "";
    const lineTotal = item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.qty || 0);
    return `<tr>
      <td><strong>${escapeHtml(item.name)}</strong>${sizeText}</td>
      <td style="text-align:right">${escapeHtml(item.qty)}</td>
      <td style="text-align:right">${escapeHtml(formatCurrency(item.unitPrice, currency))}</td>
      <td style="text-align:right">${escapeHtml(formatCurrency(lineTotal, currency))}</td>
    </tr>`;
  }).join("");

  const contact = [receiptStore.email, receiptStore.phone, receiptStore.address, receiptStore.city, receiptStore.country].filter(Boolean).join(" · ");
  const brandColor = receiptStore.brandColor || "#2563EB";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Receipt ${escapeHtml(receiptOrder.receiptNo)}</title>
<style>
  body { font-family: Arial, sans-serif; background: #f5f8fc; color: #14213d; margin: 0; padding: 24px; }
  .paper { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #dce5f0; border-radius: 12px; padding: 28px; }
  .brand { border-bottom: 2px solid ${escapeHtml(brandColor)}; padding-bottom: 16px; }
  .brand h1 { margin: 0 0 4px; color: ${escapeHtml(brandColor)}; font-size: 24px; }
  .brand p { margin: 0; color: #64748b; font-size: 12px; }
  .meta, .buyer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 16px; padding: 14px 0; border-bottom: 1px solid #e9e2d9; font-size: 13px; }
  small { display: block; color: #64748b; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; margin-bottom: 3px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
  th, td { padding: 10px 6px; border-bottom: 1px solid #eee8e0; text-align: left; }
  th { color: #64748b; font-size: 11px; text-transform: uppercase; }
  .total { display: flex; justify-content: flex-end; gap: 24px; padding-top: 14px; font-size: 16px; font-weight: 700; color: ${escapeHtml(brandColor)}; }
  .thanks { text-align: center; margin-top: 20px; color: #64748b; font-style: italic; font-size: 12px; }
  @media print { body { background: #fff; padding: 0; } .paper { border: 0; padding: 0; } }
</style>
</head>
<body>
  <div class="paper">
    <div class="brand">
      <h1>${escapeHtml(receiptStore.name || brand.name)}</h1>
      <p>${escapeHtml(contact)}</p>
    </div>
    <div class="meta">
      <div><small>Receipt No</small><strong>${escapeHtml(receiptOrder.receiptNo)}</strong></div>
      <div><small>Date</small><strong>${escapeHtml(formatDate(receiptOrder.createdAt))}</strong></div>
      <div><small>Status</small><strong>${escapeHtml(statusLabel)}</strong></div>
    </div>
    <div class="buyer">
      <div><small>Customer</small><strong>${escapeHtml(receiptOrder.buyerName)}</strong></div>
      <div><small>Customer ID</small><strong>${escapeHtml(customerCode || "—")}</strong></div>
      <div><small>Phone</small><strong>${escapeHtml(receiptOrder.buyerPhone || "Not provided")}</strong></div>
      ${receiptOrder.buyerNote ? `<div><small>Note</small><strong>${escapeHtml(receiptOrder.buyerNote)}</strong></div>` : ""}
    </div>
    <table>
      <thead><tr><th>Product</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Amount</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="total"><span>Grand total</span><span>${escapeHtml(formatCurrency(receiptOrder.totalAmount, currency))}</span></div>
    <p class="thanks">Thank you for your business.</p>
  </div>
</body>
</html>`;
}

export default function ReceiptModal({ store, order, receiptRecord, onClose }) {
  const [paper, setPaper] = useState("a4");
  if (!order) return null;
  const receiptOrder = receiptRecord?.orderSnapshot || order;
  const receiptStore = receiptRecord?.storeSnapshot || store;
  const currency = receiptStore.currency || brand.currency;
  const rawStatus = String(receiptRecord?.receiptStatus || receiptRecord?.status || receiptOrder.status || "").toLowerCase();
  const isRejected = rawStatus === "rejected" || rawStatus === "cancelled";
  const statusLabel = isRejected ? "Rejected" : rawStatus === "accepted" || rawStatus === "approved" ? "Accepted" : rawStatus === "completed" ? "Completed" : "Pending";
  const statusClass = isRejected ? "cancelled" : rawStatus === "accepted" || rawStatus === "approved" || rawStatus === "completed" ? "approved" : "pending";
  const customerCode = receiptRecord?.customerCode || receiptOrder.customerCode || formatCustomerCode(receiptOrder.customerId || receiptOrder.id || receiptOrder.receiptNo);
  const logoUrl = receiptStore.logoUrl ? optimizeCloudinaryUrl(receiptStore.logoUrl, 160) : "";

  function downloadReceipt() {
    const html = buildReceiptHtml({ receiptStore, receiptOrder, customerCode, statusLabel, currency });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${receiptOrder.receiptNo || "receipt"}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="modal-backdrop" style={{ "--brand": receiptStore.brandColor || store.brandColor || "#2563EB" }} role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`dialog receipt-dialog paper-${paper}`} role="dialog" aria-modal="true" aria-labelledby="receipt-heading">
        <div className="dialog-heading no-print">
          <div>
            <p className="eyebrow">{isRejected ? "REJECTED ORDER RECORD" : "ORDER RECEIPT"}</p>
            <h2 id="receipt-heading">{isRejected ? "Audit receipt (rejected)" : "Receipt preview"}</h2>
          </div>
          <button className="icon-action" type="button" aria-label="Close receipt" onClick={onClose}><X size={19} /></button>
        </div>
        <div className="receipt-paper" id="print-receipt">
          <div className="receipt-brand">
            {logoUrl && <img src={logoUrl} alt="" loading="lazy" decoding="async" />}
            <div>
              <h1 className={`store-name-${receiptStore.nameFont || "serif"}`}>{receiptStore.name || brand.name}</h1>
              <p>{[receiptStore.email, receiptStore.phone, receiptStore.address, receiptStore.city, receiptStore.country].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <div className="receipt-meta">
            <div>
              <small>RECEIPT</small>
              <strong>{receiptOrder.receiptNo}</strong>
              <small>{formatDate(receiptOrder.createdAt)}</small>
            </div>
            <div className="receipt-meta-right">
              <span className={`status-pill ${statusClass}`}>{statusLabel}</span>
              <small>{String(receiptOrder.orderType || "").replace("stock", "Stock Purchase").replace("credit", "Credit Account").replace("tester", "Tester / Sample")}</small>
            </div>
          </div>
          <div className="receipt-buyer">
            <div><small>BUYER</small><strong>{receiptOrder.buyerName}</strong></div>
            <div><small>CUSTOMER ID</small><strong className="customer-code-text">{customerCode || "—"}</strong></div>
            <div><small>PHONE</small><strong>{receiptOrder.buyerPhone || "Not provided"}</strong></div>
            {receiptOrder.buyerNote && <div><small>NOTE</small><strong>{receiptOrder.buyerNote}</strong></div>}
          </div>
          <div className="receipt-table-wrap">
            <table className="receipt-table">
              <thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
              <tbody>
                {receiptOrder.items?.map((item, index) => (
                  <tr key={`${item.productId}-${index}`}>
                    <td>
                      <strong>{item.name}</strong>
                      {Number(item.sizeMl) > 0 && <small>{item.sizeMl} ml</small>}
                    </td>
                    <td>{item.qty}</td>
                    <td>{formatCurrency(item.unitPrice, currency)}</td>
                    <td>{formatCurrency(item.lineTotal ?? Number(item.unitPrice || 0) * Number(item.qty || 0), currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="receipt-total">
            <span>Grand total</span>
            <strong>{formatCurrency(receiptOrder.totalAmount, currency)}</strong>
          </div>
          <p className="receipt-thanks">{isRejected ? "Order rejected — saved for audit history only." : "Thank you for your business."}</p>
        </div>
        <div className="receipt-actions no-print">
          {!isRejected && (
            <label>
              Paper size
              <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option value="a4">A4</option>
                <option value="thermal">80 mm thermal</option>
              </select>
            </label>
          )}
          <button className="button secondary" type="button" onClick={downloadReceipt}>
            <Download size={16} /> Download
          </button>
          {!isRejected && (
            <button className="button primary" type="button" onClick={() => window.print()}>
              <Printer size={16} /> Print receipt
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
