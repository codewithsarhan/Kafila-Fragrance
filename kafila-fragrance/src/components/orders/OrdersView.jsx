import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Plus, Printer, X } from "lucide-react";
import { approveOrder, cancelOrder, completeOrder, editPendingOrder, submitOrder } from "../../lib/storeData";
import { formatCurrency, formatCustomerCode, formatDate, formatNumber, multiplyMoney, sumMoney } from "../../lib/format";
import { subscribeBusinessRecords } from "../../lib/businessData";
import { brand } from "../../config/brand";
import ReceiptModal from "./ReceiptModal";

const EMPTY_BUYER = { customerId: "", customerCode: "", buyerName: "", buyerPhone: "", buyerNote: "", orderType: "stock", orderPurpose: "sale", paymentMethod: "Cash", paidAmount: "" };
function orderLabel(type) {
  return ({ stock: "Stock Purchase", credit: "Credit Account", tester: "Tester / Sample" })[type] || type;
}

function OrderEditor({ products, customers, initial, busy, formError, currency, onCancel, onSave, submitLabel }) {
  const [buyer, setBuyer] = useState({ ...EMPTY_BUYER, ...(initial || {}) });
  const [items, setItems] = useState(initial?.items?.map((item) => ({ ...item })) || []);
  const [chosen, setChosen] = useState("");
  const [localError, setLocalError] = useState("");
  const total = sumMoney(items.map((item) => multiplyMoney(item.unitPrice, item.qty)));
  const remaining = Math.max(0, total - Number(buyer.paidAmount || 0));

  function addProduct() {
    const product = products.find((entry) => entry.id === chosen);
    if (!product) return;
    setLocalError("");
    const available = Math.max(0, Number(product.stockQty || 0) - Number(product.reservedQty || 0));
    const currentItem = items.find((item) => item.productId === product.id);
    const nextQty = (Number(currentItem?.qty) || 0) + 1;
    const oldQty = Number(initial?.items?.find((item) => item.productId === product.id)?.qty || 0);
    if (nextQty - oldQty > available) {
      setLocalError(`Only ${available} unit(s) available for ${product.name}.`);
      return;
    }
    setItems((current) => {
      const found = current.find((item) => item.productId === product.id);
      if (found) return current.map((item) => item.productId === product.id ? { ...item, qty: Number(item.qty) + 1 } : item);
      return [...current, { productId: product.id, name: product.name, sizeMl: Number(product.sizeMl) || 0, unitPrice: Number(product.unitPrice || 0), qty: 1 }];
    });
    setChosen("");
  }

  function changeQty(id, value) {
    setLocalError("");
    if (value === "" || Number(value) < 1) {
      setItems((current) => value === "" ? current.map((item) => item.productId === id ? { ...item, qty: value } : item) : current.filter((item) => item.productId !== id));
      return;
    }
    setItems((current) => current.map((item) => item.productId === id ? { ...item, qty: Number(value) } : item));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setLocalError("");
    if (!buyer.buyerName.trim()) {
      setLocalError("Enter the customer or business name.");
      return;
    }
    if (!items.length) {
      setLocalError("Add at least one product to the order.");
      return;
    }
    const paid = Number(buyer.paidAmount || 0);
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setLocalError(`Amount paid must be between 0 and ${formatCurrency(total, currency)}.`);
      return;
    }
    onSave({ ...buyer, paidAmount: paid, items });
  }

  const displayError = localError || formError;

  return (
    <form className="order-editor" onSubmit={handleSubmit}>
      <label>
        Select an existing customer
        <select
          value={buyer.customerId || ""}
          onChange={(event) => {
            const customer = customers.find((entry) => entry.id === event.target.value);
            const customerCode = customer ? (customer.customerCode || formatCustomerCode(customer.id)) : "";
            setBuyer({
              ...buyer,
              customerId: event.target.value,
              customerCode,
              buyerName: customer ? (customer.businessName || customer.name || buyer.buyerName) : buyer.buyerName,
              buyerPhone: customer ? (customer.phone || buyer.buyerPhone) : buyer.buyerPhone,
            });
          }}
        >
          <option value="">Walk-in / enter buyer details manually</option>
          {customers.filter((customer) => !customer.archived).map((customer) => {
            const code = customer.customerCode || formatCustomerCode(customer.id);
            return (
              <option key={customer.id} value={customer.id}>
                {code} · {customer.name}{customer.businessName ? ` · ${customer.businessName}` : ""}
              </option>
            );
          })}
        </select>
      </label>

      {buyer.customerCode && (
        <p className="customer-id-hint">Linked Customer ID: <strong className="customer-code-pill">{buyer.customerCode}</strong></p>
      )}

      <div className="form-two">
        <label>Buyer name<input required value={buyer.buyerName} onChange={(e) => setBuyer({ ...buyer, buyerName: e.target.value })} placeholder="Buyer or business" /></label>
        <label>Buyer phone<input value={buyer.buyerPhone} onChange={(e) => setBuyer({ ...buyer, buyerPhone: e.target.value })} placeholder="Phone number" /></label>
      </div>
      <div className="form-two">
        <label>Order type
          <select value={buyer.orderType} onChange={(e) => setBuyer({ ...buyer, orderType: e.target.value })}>
            <option value="stock">Stock Purchase</option>
            <option value="credit">Credit Account</option>
            <option value="tester">Tester / Sample</option>
          </select>
        </label>
        <label>Order purpose
          <select value={buyer.orderPurpose} onChange={(e) => setBuyer({ ...buyer, orderPurpose: e.target.value })}>
            <option value="sale">Normal Sale</option>
            <option value="sample">Product Test / Sample</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>
      {buyer.orderPurpose !== "sale" && (
        <label>Purpose details<input value={buyer.buyerNote} onChange={(e) => setBuyer({ ...buyer, buyerNote: e.target.value })} placeholder="Add context for this order" /></label>
      )}
      <div className="form-two">
        <label>Payment arrangement
          <select value={buyer.paymentMethod} onChange={(e) => setBuyer({ ...buyer, paymentMethod: e.target.value })}>
            {["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Credit", "Partial Payment"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Amount paid now
          <input type="number" min="0" max={total > 0 ? total : undefined} step="0.01" value={buyer.paidAmount} onChange={(e) => setBuyer({ ...buyer, paidAmount: e.target.value })} />
        </label>
      </div>
      {buyer.orderPurpose === "sale" && (
        <label>Order notes<input value={buyer.buyerNote} onChange={(e) => setBuyer({ ...buyer, buyerNote: e.target.value })} placeholder="Optional notes" /></label>
      )}
      <div className="add-order-product">
        <select aria-label="Choose a product" value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Select a product to add</option>
          {products.filter((product) => !product.archived).map((product) => (
            <option value={product.id} key={product.id}>
              {product.name} · {formatCurrency(product.unitPrice, currency)} · {formatNumber(Math.max(0, Number(product.stockQty || 0) - Number(product.reservedQty || 0)))} available
            </option>
          ))}
        </select>
        <button type="button" className="button secondary small" disabled={!chosen} onClick={addProduct}><Plus size={15} /> Add</button>
      </div>
      <div className="order-items">
        {items.map((item) => (
          <div className="order-item" key={item.productId}>
            <div className="order-item-name">
              <strong>{item.name}</strong>
              <small>{Number(item.sizeMl) > 0 ? `${item.sizeMl} ml · ` : ""}{formatCurrency(item.unitPrice, currency)} each</small>
            </div>
            <div className="quantity-stepper">
              <button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => changeQty(item.productId, Number(item.qty) - 1)}>−</button>
              <input type="number" min="1" step="1" value={item.qty} aria-label={`${item.name} quantity`} onChange={(e) => changeQty(item.productId, e.target.value)} />
              <button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => changeQty(item.productId, Number(item.qty) + 1)}>+</button>
            </div>
            <strong className="order-item-total">{formatCurrency(multiplyMoney(item.unitPrice, item.qty), currency)}</strong>
            <button className="icon-action remove-item" type="button" aria-label={`Remove ${item.name}`} onClick={() => setItems(items.filter((entry) => entry.productId !== item.productId))}><X size={15} /></button>
          </div>
        ))}
        {!items.length && <p className="order-empty-hint">Add products to build this order.</p>}
      </div>
      <div className="order-total-line"><span>Subtotal</span><strong>{formatCurrency(total, currency)}</strong></div>
      <div className="order-total-line"><span>Remaining balance</span><strong>{formatCurrency(remaining, currency)}</strong></div>
      {displayError && <p className="notice error" role="alert">{displayError}</p>}
      <div className="wizard-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={onCancel}>Close</button>
        <button type="submit" className="button primary" disabled={busy || items.length === 0 || !buyer.buyerName.trim()}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  );
}

export default function OrdersView({ store, products, orders, storeId }) {
  const canManageOrders = ["Owner", "Manager"].includes(store?.storeRole);
  const canCreateOrders = ["Owner", "Manager", "Sales Staff"].includes(store?.storeRole);
  const canReadReceipts = ["Owner", "Manager", "Sales Staff", "Accountant"].includes(store?.storeRole);
  const currency = store?.currency || brand.currency;

  const [editing, setEditing] = useState(null);
  const [draftKey, setDraftKey] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [receiptOverride, setReceiptOverride] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [customers, setCustomers] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const submitting = useRef(false);

  const pending = orders.filter((order) => order.status === "pending");
  const resolved = orders.filter((order) => order.status !== "pending");

  useEffect(() => subscribeBusinessRecords(storeId, "customers", setCustomers, (issue) => setError(issue.message)), [storeId]);
  useEffect(() => {
    if (!canReadReceipts) return undefined;
    return subscribeBusinessRecords(storeId, "receipts", setReceipts, (issue) => setError(issue.message));
  }, [storeId, canReadReceipts]);

  const selectedReceipt = receipt
    ? (receiptOverride && (receiptOverride.orderId === receipt.id || receiptOverride.id === receipt.id)
      ? receiptOverride
      : receipts.find((item) => item.orderId === receipt.id || item.id === receipt.id) || null)
    : null;

  function openNewOrder() {
    setFormError("");
    setError("");
    setNotice("");
    setDraftKey(crypto.randomUUID());
    setEditing("new");
  }

  function openEditOrder(order) {
    setFormError("");
    setError("");
    setNotice("");
    setEditing(order);
  }

  function closeEditor() {
    if (busy) return;
    setEditing(null);
    setFormError("");
  }

  async function createOrder(details) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setFormError("");
    setNotice("");
    try {
      const idempotencyKey = draftKey || crypto.randomUUID();
      if (!draftKey) setDraftKey(idempotencyKey);
      const result = await submitOrder(storeId, { ...details, idempotencyKey });
      setDraftKey("");
      setEditing(null);
      setNotice(`Pending order ${result?.receiptNo || ""} created (${result?.customerCode || ""}). Accept or reject it below.`);
    } catch (issue) {
      const message = issue?.message || "Could not create this order. Check your connection and Firestore permissions.";
      setFormError(message);
      setError(message);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function saveEdit(details) {
    setBusy(true);
    setError("");
    setFormError("");
    try {
      await editPendingOrder(storeId, editing.id, details);
      setEditing(null);
      setNotice("Pending order updated.");
    } catch (issue) {
      const message = issue?.message || "Could not save changes to this order.";
      setFormError(message);
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  async function resolve(action, order) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (action === "approve") {
        const result = await approveOrder(storeId, order.id);
        setReceiptOverride(result?.receiptRecord || null);
        setReceipt({ ...order, ...(result?.receiptRecord?.orderSnapshot || {}), status: "approved", customerCode: result?.customerCode || order.customerCode });
        setNotice(`Order ${order.receiptNo} accepted. Receipt is ready to print or download.`);
      } else if (action === "complete") {
        await completeOrder(storeId, order.id);
        setNotice(`Order ${order.receiptNo} marked completed.`);
      } else {
        await cancelOrder(storeId, order.id);
        setNotice(`Order ${order.receiptNo} rejected. Stock reservation released and audit record saved.`);
      }
    } catch (issue) {
      setError(issue?.message || "Could not update this order.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">WHOLESALE & CREDIT</p>
          <h1>Order desk</h1>
          <p className="subtle">Create pending orders, accept or reject requests, and issue Customer ID receipts.</p>
        </div>
        {canCreateOrders && (
          <button className="button primary" type="button" onClick={openNewOrder} disabled={pending.length > 0}>
            <Plus size={16} /> New order
          </button>
        )}
      </div>

      {notice && <p className="notice success" role="status">{notice}</p>}
      {error && !editing && <p className="notice error" role="alert">{error}</p>}

      {pending.length > 0 && (() => {
        const activePending = pending[0];
        const code = activePending.customerCode || formatCustomerCode(activePending.customerId || activePending.id);
        return (
          <section className="pending-approval-card" aria-label="Pending approval">
            <div className="pending-approval-head">
              <div className="order-buyer">
                <span className="pending-count">{pending.length}</span>
                <div>
                  <p className="eyebrow">PENDING APPROVAL</p>
                  <strong>{activePending.buyerName} <span className="customer-code-pill">{code}</span></strong>
                  <small>{activePending.receiptNo} · {formatDate(activePending.createdAt)}</small>
                </div>
              </div>
              <strong className="pending-approval-total">{formatCurrency(activePending.totalAmount, currency)}</strong>
            </div>
            <div className="order-card-items">
              {activePending.items?.map((item, index) => (
                <span key={`${item.productId}-${index}`}>{item.name} <b>× {item.qty}</b></span>
              ))}
            </div>
            <div className="pending-banner-actions">
              {canCreateOrders && (
                <button className="button secondary small" type="button" onClick={() => openEditOrder(activePending)}>
                  <Pencil size={14} /> Edit
                </button>
              )}
              {canManageOrders && (
                <>
                  <button type="button" className="button approve" disabled={busy} onClick={() => resolve("approve", activePending)}>
                    <Check size={15} /> Accept
                  </button>
                  <button type="button" className="button cancel-order" disabled={busy} onClick={() => resolve("cancel", activePending)}>
                    <X size={15} /> Reject
                  </button>
                </>
              )}
            </div>
          </section>
        );
      })()}

      <section className="orders-section">
        <div className="section-label"><div><p className="eyebrow">ACTION REQUIRED</p><h2>Pending <span>{pending.length}</span></h2></div></div>
        {pending.map((order) => {
          const code = order.customerCode || formatCustomerCode(order.customerId || order.id);
          return (
            <article className="order-card" key={order.id}>
              <div className="order-card-top">
                <div className="order-buyer">
                  <div className="recent-avatar">{(order.buyerName || "B").slice(0, 1).toUpperCase()}</div>
                  <div>
                    <strong>{order.buyerName} <span className="customer-code-pill">{code}</span></strong>
                    <small>{order.receiptNo} · {formatDate(order.createdAt)}</small>
                  </div>
                </div>
                <div className="order-card-badges">
                  <span className="status-pill pending">Pending</span>
                  <span className="type-pill">{orderLabel(order.orderType)}</span>
                </div>
              </div>
              <div className="order-card-items">{order.items?.map((item, index) => <span key={`${item.productId}-${index}`}>{item.name} <b>× {item.qty}</b></span>)}</div>
              {order.buyerNote && <p className="order-note">{order.buyerNote}</p>}
              <div className="order-card-bottom">
                <strong>{formatCurrency(order.totalAmount, currency)}</strong>
                <div>
                  {canCreateOrders && <button className="button secondary small" type="button" onClick={() => openEditOrder(order)}><Pencil size={14} /> Edit</button>}
                  <button className="button secondary small" type="button" onClick={() => { setReceiptOverride(null); setReceipt(order); }}><Printer size={14} /> Preview</button>
                  {canManageOrders && (
                    <>
                      <button className="button approve small" disabled={busy} type="button" onClick={() => resolve("approve", order)}><Check size={14} /> Accept</button>
                      <button className="button cancel-order small" disabled={busy} type="button" onClick={() => resolve("cancel", order)}><X size={14} /> Reject</button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {!pending.length && <div className="empty-state compact"><Check size={22} /><p>No pending orders. Your order queue is clear.</p></div>}
      </section>

      <section className="orders-section">
        <div className="section-label"><div><p className="eyebrow">COMPLETED & CLOSED</p><h2>Order history <span>{resolved.length}</span></h2></div></div>
        <div className="history-table-wrap">
          <table className="history-table">
            <thead><tr><th>Receipt</th><th>Customer ID</th><th>Buyer</th><th>Type</th><th>Date</th><th>Status</th><th>Total</th><th></th></tr></thead>
            <tbody>
              {resolved.map((order) => {
                const code = order.customerCode || formatCustomerCode(order.customerId || order.id);
                const statusLabel = order.status === "cancelled" ? "Rejected" : order.status === "approved" ? "Accepted" : order.status;
                return (
                  <tr key={order.id}>
                    <td><strong>{order.receiptNo}</strong></td>
                    <td><span className="customer-code-pill">{code}</span></td>
                    <td>{order.buyerName}</td>
                    <td>{orderLabel(order.orderType)}</td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td><span className={`status-pill ${order.status}`}>{statusLabel}</span></td>
                    <td>{formatCurrency(order.totalAmount, currency)}</td>
                    <td>
                      <button className="text-button" type="button" onClick={() => { setReceiptOverride(null); setReceipt(order); }}>
                        {order.status === "cancelled" ? "View record" : "View receipt"}
                      </button>
                      {order.status === "approved" && canManageOrders && (
                        <> {" "}<button className="text-button" type="button" disabled={busy} onClick={() => resolve("complete", order)}>Mark completed</button></>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!resolved.length && <p className="empty-table">Resolved orders will appear here. Orders are retained permanently.</p>}
        </div>
      </section>

      {editing && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) closeEditor(); }}>
          <section className="dialog order-dialog" role="dialog" aria-modal="true" aria-labelledby="order-editor-title">
            <div className="dialog-heading">
              <div>
                <p className="eyebrow">{editing === "new" ? "NEW BUSINESS ORDER" : `${editing.receiptNo} · PENDING`}</p>
                <h2 id="order-editor-title">{editing === "new" ? "Create an order" : "Edit pending order"}</h2>
              </div>
              <button className="icon-action" type="button" disabled={busy} aria-label="Close dialog" onClick={closeEditor}><X size={19} /></button>
            </div>
            <OrderEditor
              products={products}
              customers={customers}
              currency={currency}
              initial={editing === "new" ? null : editing}
              busy={busy}
              formError={formError}
              onCancel={closeEditor}
              onSave={editing === "new" ? createOrder : saveEdit}
              submitLabel={editing === "new" ? "Create pending order" : "Save changes"}
            />
          </section>
        </div>
      )}

      {receipt && (
        <ReceiptModal
          store={store}
          order={receipt}
          receiptRecord={selectedReceipt}
          onClose={() => { setReceipt(null); setReceiptOverride(null); }}
        />
      )}
    </section>
  );
}
