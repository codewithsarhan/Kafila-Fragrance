import { useEffect, useMemo, useState } from "react";
import { Archive, Plus, Search, X } from "lucide-react";
import { CheckCheck } from "lucide-react";
import {
  archiveBusinessRecord, deactivateStoreMembership, grantStoreMembership,
  markAllNotificationsRead, recordBusinessPayment, recordPurchase, recordStockAdjustment,
  saveBusinessRecord, setNotificationRead, subscribeBusinessRecords,
} from "../../lib/businessData";
import { formatCurrency, formatCustomerCode, formatDate, formatNumber } from "../../lib/format";
import ReceiptModal from "../orders/ReceiptModal";

const configs = {
  customers: {
    title: "Customers", description: "Manage business buyers, contact details, and credit limits.", collection: "customers",
    fields: [
      ["name", "Customer name", "text", true], ["businessName", "Business name", "text"], ["customerType", "Customer type", "select", true, ["Wholesale", "Retail", "Distributor", "Other"]],
      ["phone", "Phone number", "tel", true], ["email", "Email address", "email"], ["address", "Business address", "text"], ["creditLimit", "Credit limit", "number"], ["notes", "Notes", "textarea"],
    ],
    columns: [["name", "Customer"], ["businessName", "Business"], ["phone", "Phone"], ["email", "Email"], ["outstandingBalance", "Outstanding balance", "currency"]],
  },
  suppliers: {
    title: "Suppliers", description: "Keep supplier contacts and purchasing relationships organized.", collection: "suppliers",
    fields: [["name", "Supplier name", "text", true], ["companyName", "Company name", "text"], ["phone", "Phone number", "tel", true], ["email", "Email address", "email"], ["address", "Address", "text"], ["notes", "Notes", "textarea"]],
    columns: [["name", "Supplier"], ["companyName", "Company"], ["phone", "Phone"], ["email", "Email"]],
  },
  categories: {
    title: "Product categories", singular: "category", description: "Create categories that match your business.", collection: "categories",
    fields: [["name", "Category name", "text", true], ["description", "Description", "textarea"]],
    columns: [["name", "Category"], ["description", "Description"]],
  },
  expenses: {
    title: "Expenses", description: "Record operating expenses and attach each entry to a category.", collection: "expenses",
    fields: [["category", "Expense category", "text", true], ["amount", "Amount", "number", true], ["date", "Date", "date", true], ["paymentMethod", "Payment method", "select", true, ["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Other"]], ["description", "Description", "textarea", true]],
    columns: [["category", "Category"], ["description", "Description"], ["date", "Date"], ["paymentMethod", "Payment method"], ["amount", "Amount", "currency"]],
  },
  payments: {
    title: "Payments", description: "Record customer collections and supplier payments without overwriting payment history.", collection: "payments",
    fields: [["direction", "Payment direction", "select", true, ["Customer collection", "Supplier payment"]], ["customerName", "Customer or supplier", "text", true], ["amount", "Amount", "number", true], ["method", "Payment method", "select", true, ["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Credit", "Partial Payment"]], ["date", "Date", "date", true], ["reference", "Reference", "text"], ["note", "Note", "textarea"]],
    columns: [["customerName", "Account"], ["direction", "Direction"], ["date", "Date"], ["method", "Method"], ["amount", "Amount", "currency"]],
  },
};

const empty = (fields) => Object.fromEntries(fields.map(([key, , type]) => [key, type === "date" ? new Date().toISOString().slice(0, 10) : ""]));
const titleCase = (value) => String(value || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function Field({ definition, value, onChange }) {
  const [name, label, type, required, options] = definition;
  if (type === "select") return <label>{label}<select required={required} value={value || ""} onChange={(event) => onChange(name, event.target.value)}><option value="">Select an option</option>{options.map((option) => <option key={option}>{option}</option>)}</select></label>;
  if (type === "textarea") return <label>{label}<textarea required={required} rows="3" value={value || ""} onChange={(event) => onChange(name, event.target.value)} /></label>;
  return <label>{label}<input required={required} type={type} min={type === "number" ? "0" : undefined} step={type === "number" ? "0.01" : undefined} value={value ?? ""} onChange={(event) => onChange(name, type === "number" ? event.target.value : event.target.value)} /></label>;
}

function CollectionModule({ storeId, config, currency }) {
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(() => empty(config.fields));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => subscribeBusinessRecords(storeId, config.collection, setRecords, (issue) => setError(issue.message)), [storeId, config.collection]);
  const visible = useMemo(() => records.filter((record) => !record.archived && JSON.stringify(record).toLowerCase().includes(search.toLowerCase())), [records, search]);

  const singular = config.singular || config.title.slice(0, -1).toLowerCase();
  const isEditingExisting = Boolean(editing && editing !== "new");

  function open(record = null) {
    setEditing(record || "new");
    setForm(record ? { ...empty(config.fields), ...record } : empty(config.fields));
    setError("");
    setNotice("");
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = Object.fromEntries(config.fields.map(([key, , type]) => [key, type === "number" ? Number(form[key] || 0) : String(form[key] || "").trim()]));
      await saveBusinessRecord(storeId, config.collection, payload, isEditingExisting ? editing.id : "");
      setEditing(null);
      setNotice(isEditingExisting ? "Changes saved." : "Record added.");
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  async function archive(record) {
    if (!window.confirm(`Archive ${record.name || record.customerName || "this record"}? Historical records will remain available.`)) return;
    try { await archiveBusinessRecord(storeId, config.collection, record.id); setNotice("Record archived."); }
    catch (issue) { setError(issue.message); }
  }
  function display(record, column) {
    const [key, , type] = column;
    const value = record[key];
    if (type === "currency") return formatCurrency(value, currency);
    if (key === "date" || key.endsWith("At")) return formatDate(value);
    return typeof value === "number" ? formatNumber(value) : value || "—";
  }

  return <section className="business-module page-content">
    <div className="page-heading"><div><p className="eyebrow">BUSINESS OPERATIONS</p><h1>{config.title}</h1><p className="subtle">{config.description}</p></div><button className="button primary" type="button" onClick={() => open()}><Plus size={16} /> Add {singular}</button></div>
    {notice && <p className="notice success" role="status">{notice}</p>}
    {error && !editing && <p className="notice error" role="alert">{error}</p>}
    <div className="module-toolbar"><span>{visible.length} records</span><label className="searchbox"><Search size={16} /><input placeholder={`Search ${config.title.toLowerCase()}`} value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
    {visible.length ? <div className="module-table-wrap"><table className="module-table"><thead><tr>{config.columns.map((column) => <th key={column[0]}>{column[1]}</th>)}<th>Updated</th><th aria-label="Actions" /></tr></thead><tbody>
      {visible.map((record) => <tr key={record.id}>{config.columns.map((column) => <td key={column[0]} title={String(display(record, column))}>{display(record, column)}</td>)}<td>{formatDate(record.updatedAt || record.createdAt)}</td><td><div className="module-actions"><button className="text-button" type="button" onClick={() => open(record)}>Edit</button><button className="icon-action" type="button" title="Archive record" aria-label="Archive record" onClick={() => archive(record)}><Archive size={15} /></button></div></td></tr>)}
    </tbody></table></div> : <div className="empty-state"><Search size={22} /><h3>{search ? "No matching records" : `No ${config.title.toLowerCase()} yet`}</h3><p>{search ? "Try another search." : "Add a record to start building your business history."}</p></div>}
    {editing !== null && <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget && !busy) setEditing(null); }}><section className="dialog module-dialog" role="dialog" aria-modal="true" aria-labelledby="module-form-title">
      <div className="dialog-heading"><div><p className="eyebrow">BUSINESS RECORD</p><h2 id="module-form-title">{isEditingExisting ? `Edit ${singular}` : `Add ${singular}`}</h2></div><button className="icon-action" type="button" disabled={busy} aria-label="Close dialog" onClick={() => setEditing(null)}><X size={18} /></button></div>
      <form className="form-stack" onSubmit={submit}>{config.fields.map((field) => <Field key={field[0]} definition={field} value={form[field[0]]} onChange={(name, value) => setForm((current) => ({ ...current, [name]: value }))} />)}
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="wizard-actions"><button className="button secondary" type="button" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button className="button primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save record"}</button></div>
      </form>
    </section></div>}
  </section>;
}

function CustomersModule({ storeId, orders = [], currency }) {
  const blankCustomer = { name: "", phone: "", address: "", notes: "" };
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankCustomer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => subscribeBusinessRecords(storeId, "customers", setCustomers, (issue) => setError(issue.message)), [storeId]);

  const orderCounts = useMemo(() => {
    const counts = new Map();
    orders.forEach((order) => {
      if (order.customerId) counts.set(order.customerId, (counts.get(order.customerId) || 0) + 1);
    });
    return counts;
  }, [orders]);

  const query = search.trim().toLowerCase();
  const visible = useMemo(() => customers.filter((customer) => {
    if (customer.archived) return false;
    if (!query) return true;
    const code = customer.customerCode || formatCustomerCode(customer.id);
    return [customer.name, customer.businessName, code, customer.phone, customer.address, customer.notes]
      .some((value) => String(value || "").toLowerCase().includes(query));
  }), [customers, query]);

  const isEditingExisting = Boolean(editing && editing !== "new");

  function openNew() {
    setEditing("new");
    setForm(blankCustomer);
    setError("");
    setNotice("");
  }

  function openEdit(customer) {
    setEditing(customer);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      address: customer.address || "",
      notes: customer.notes || "",
    });
    setError("");
    setNotice("");
  }

  async function submit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const phone = form.phone.trim();
    if (!name || !phone) { setError("Customer name and phone number are required."); return; }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const existingCode = isEditingExisting ? (editing.customerCode || formatCustomerCode(editing.id)) : "";
      const result = await saveBusinessRecord(
        storeId,
        "customers",
        {
          name,
          phone,
          address: form.address.trim(),
          notes: form.notes.trim(),
          ...(existingCode ? { customerCode: existingCode } : {}),
        },
        isEditingExisting ? editing.id : "",
      );
      setEditing(null);
      setForm(blankCustomer);
      setNotice(isEditingExisting
        ? "Customer updated."
        : `Customer added with ID ${result?.customerCode || ""}.`);
    } catch (issue) {
      setError(issue.message || "Could not save customer.");
    } finally {
      setBusy(false);
    }
  }

  async function archive(customer) {
    if (!window.confirm(`Archive ${customer.name || "this customer"}? Historical orders and receipts will remain available.`)) return;
    setError("");
    try {
      await archiveBusinessRecord(storeId, "customers", customer.id);
      setNotice("Customer archived.");
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <section className="business-module page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">BUSINESS OPERATIONS</p>
          <h1>Customers</h1>
          <p className="subtle">Add repeat buyers with unique Customer IDs for orders and receipts.</p>
        </div>
        <button className="button primary" type="button" onClick={openNew}>
          <Plus size={16} /> Add customer
        </button>
      </div>

      {notice && <p className="notice success" role="status">{notice}</p>}
      {error && !editing && <p className="notice error" role="alert">{error}</p>}

      <div className="module-toolbar">
        <span>{visible.length} active {visible.length === 1 ? "customer" : "customers"}</span>
        <label className="searchbox">
          <Search size={16} />
          <input placeholder="Search name, ID, phone, or city" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
      </div>

      {visible.length ? (
        <div className="module-table-wrap">
          <table className="module-table">
            <thead>
              <tr>
                <th>Customer ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>City / Address</th>
                <th>Orders</th>
                <th>Balance</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {visible.map((customer) => {
                const code = customer.customerCode || formatCustomerCode(customer.id);
                return (
                  <tr key={customer.id}>
                    <td><span className="customer-code-pill">{code}</span></td>
                    <td><strong>{customer.name || customer.businessName}</strong></td>
                    <td>{customer.phone || "—"}</td>
                    <td>{customer.address || "—"}</td>
                    <td>{formatNumber(orderCounts.get(customer.id) || 0)}</td>
                    <td>{formatCurrency(customer.outstandingBalance || 0, currency)}</td>
                    <td>
                      <div className="module-actions">
                        <button className="text-button" type="button" onClick={() => openEdit(customer)}>Edit</button>
                        <button className="icon-action" type="button" title="Archive customer" aria-label="Archive customer" onClick={() => archive(customer)}>
                          <Archive size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <Search size={22} />
          <h3>{search ? "No matching customers" : "No customers yet"}</h3>
          <p>{search ? "Try another search." : "Add a customer to assign a unique Customer ID and reuse details on orders."}</p>
          {!search && <button className="button primary" type="button" onClick={openNew}>Add first customer</button>}
        </div>
      )}

      {editing !== null && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget && !busy) setEditing(null); }}>
          <section className="dialog module-dialog" role="dialog" aria-modal="true" aria-labelledby="customer-form-title">
            <div className="dialog-heading">
              <div>
                <p className="eyebrow">{isEditingExisting ? (editing.customerCode || formatCustomerCode(editing.id)) : "NEW CUSTOMER"}</p>
                <h2 id="customer-form-title">{isEditingExisting ? "Edit customer" : "Add customer"}</h2>
              </div>
              <button className="icon-action" type="button" disabled={busy} aria-label="Close dialog" onClick={() => setEditing(null)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-stack" onSubmit={submit}>
              <label>Name<input required autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Customer full name" /></label>
              <label>Phone<input required type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="03XXXXXXXXX" /></label>
              <label>City / Address <span className="subtle">(optional)</span><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="City or delivery address" /></label>
              <label>Notes <span className="subtle">(optional)</span><textarea rows="3" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Optional preferences or remarks" /></label>
              {error && <p className="notice error" role="alert">{error}</p>}
              <div className="wizard-actions">
                <button className="button secondary" type="button" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
                <button className="button primary" type="submit" disabled={busy}>{busy ? "Saving…" : isEditingExisting ? "Save changes" : "Add customer"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

function PurchaseModule({ storeId, products, currency, role, onNavigate }) {
  const isInventoryStaff = role === "Inventory Staff";
  const [records, setRecords] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({ productId: "", supplierId: "", supplierName: "", quantity: "", unitCost: "", paidAmount: "", paymentMethod: "Cash", date: new Date().toISOString().slice(0, 10), notes: "" });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "purchases", setRecords, (issue) => setError(issue.message)), [storeId]);
  useEffect(() => subscribeBusinessRecords(storeId, "suppliers", setSuppliers, (issue) => setError(issue.message)), [storeId]);
  const activeRecords = records.filter((record) => !record.archived);
  const activeSuppliers = suppliers.filter((supplier) => !supplier.archived);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await recordPurchase(storeId, {
        ...form,
        quantity: Number(form.quantity),
        unitCost: Number(form.unitCost),
        paidAmount: isInventoryStaff ? 0 : Number(form.paidAmount || 0),
        paymentMethod: isInventoryStaff ? "Unpaid" : form.paymentMethod,
        supplierName: form.supplierName.trim(),
      }, role);
      setOpen(false);
      setForm({ productId: "", supplierId: "", supplierName: "", quantity: "", unitCost: "", paidAmount: "", paymentMethod: "Cash", date: new Date().toISOString().slice(0, 10), notes: "" });
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">OPERATIONS</p><h1>Purchases</h1><p className="subtle">Record supplier stock purchases and increase inventory atomically.</p></div><button className="button primary" type="button" onClick={() => setOpen(true)}><Plus size={16} /> Record purchase</button></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Product</th><th>Supplier</th><th>Quantity</th><th>Unit cost</th><th>Total</th><th>Status</th><th>Date</th></tr></thead><tbody>{activeRecords.map((record) => <tr key={record.id}><td>{record.productName}</td><td>{record.supplierName || "—"}</td><td>{formatNumber(record.quantity)}</td><td>{formatCurrency(record.unitCost, currency)}</td><td>{formatCurrency(record.totalAmount, currency)}</td><td>{titleCase(record.status)}</td><td>{formatDate(record.date || record.createdAt)}</td></tr>)}</tbody></table>{!activeRecords.length && <div className="empty-state"><h3>No purchases recorded</h3><p>Record a purchase to update stock and preserve the supplier history.</p></div>}</div>
    {open && <div className="modal-backdrop"><section className="dialog module-dialog" role="dialog" aria-modal="true" aria-labelledby="purchase-title"><div className="dialog-heading"><div><p className="eyebrow">STOCK RECEIVING</p><h2 id="purchase-title">Record a purchase</h2></div><button className="icon-action" type="button" onClick={() => setOpen(false)} aria-label="Close dialog"><X size={18} /></button></div><form className="form-stack" onSubmit={submit}>
      <label>Product<select required value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })}><option value="">Select product</option>{products.filter((product) => !product.archived).map((product) => <option key={product.id} value={product.id}>{product.name} · SKU {product.sku || "Not set"}</option>)}</select></label>
      <label>Supplier<select required value={form.supplierId} disabled={!activeSuppliers.length} onChange={(event) => { const supplier = activeSuppliers.find((item) => item.id === event.target.value); setForm({ ...form, supplierId: event.target.value, supplierName: supplier?.companyName || supplier?.name || "" }); }}><option value="">{activeSuppliers.length ? "Select a supplier" : "No active suppliers available"}</option>{activeSuppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.companyName || supplier.name}</option>)}</select></label>
      {!activeSuppliers.length && <div className="notice error" role="alert">Add an active supplier first before recording a purchase.{onNavigate && <> <button className="text-button" type="button" onClick={() => { setOpen(false); onNavigate("suppliers"); }}>Go to Suppliers</button></>}</div>}
      <div className="form-two"><label>Quantity<input required type="number" min="1" step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></label><label>Unit purchase cost<input required type="number" min="0" step="0.01" value={form.unitCost} onChange={(event) => setForm({ ...form, unitCost: event.target.value })} /></label></div>
      <div className="form-two"><label>Amount paid<input type="number" min="0" step="0.01" value={isInventoryStaff ? "0" : form.paidAmount} onChange={(event) => setForm({ ...form, paidAmount: event.target.value })} disabled={isInventoryStaff} /></label><label>Payment method<select value={isInventoryStaff ? "Unpaid" : form.paymentMethod} disabled={isInventoryStaff} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value })}>{isInventoryStaff ? <option value="Unpaid">Unpaid</option> : ["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label></div>
      {isInventoryStaff && <p className="subtle">Inventory Staff record unpaid purchases only. Finance/Accountant settles payment later.</p>}
      <label>Purchase date<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
      <label>Notes<textarea rows="2" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
      <div className="wizard-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setOpen(false)}>Cancel</button><button className="button primary" disabled={busy || !products.length || !activeSuppliers.length}>{busy ? "Saving purchase…" : "Confirm purchase"}</button></div>
    </form></section></div>}
  </section>;
}

function PaymentsModule({ storeId, currency }) {
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [form, setForm] = useState({ direction: "customer", accountId: "", amount: "", method: "Cash", date: new Date().toISOString().slice(0, 10), reference: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "customers", setCustomers, (issue) => setError(issue.message)), [storeId]);
  useEffect(() => subscribeBusinessRecords(storeId, "suppliers", setSuppliers, (issue) => setError(issue.message)), [storeId]);
  useEffect(() => subscribeBusinessRecords(storeId, "payments", setPayments, (issue) => setError(issue.message)), [storeId]);
  const accounts = (form.direction === "customer" ? customers : suppliers).filter((account) => !account.archived && Number(account.outstandingBalance) > 0);
  async function submit(event) {
    event.preventDefault();
    const account = accounts.find((item) => item.id === form.accountId);
    if (!account) { setError("Choose an account with an outstanding balance."); return; }
    setBusy(true); setError("");
    try {
      await recordBusinessPayment(storeId, {
        direction: form.direction,
        customerId: form.direction === "customer" ? account.id : "",
        supplierId: form.direction === "supplier" ? account.id : "",
        customerName: form.direction === "customer" ? account.businessName || account.name : "",
        supplierName: form.direction === "supplier" ? account.companyName || account.name : "",
        amount: Number(form.amount),
        method: form.method,
        date: form.date,
        reference: form.reference.trim(),
        note: form.note.trim(),
      });
      setForm({ ...form, accountId: "", amount: "", reference: "", note: "" });
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">FINANCE</p><h1>Payments</h1><p className="subtle">Record each customer collection or supplier payment as a permanent entry.</p></div></div>{error && <p className="notice error" role="alert">{error}</p>}
    <div className="panel module-payment-panel"><h2>Record payment</h2><form className="form-two" onSubmit={submit}>
      <label>Direction<select value={form.direction} onChange={(event) => setForm({ ...form, direction: event.target.value, accountId: "" })}><option value="customer">Customer collection</option><option value="supplier">Supplier payment</option></select></label>
      <label>Account<select required value={form.accountId} onChange={(event) => setForm({ ...form, accountId: event.target.value })}><option value="">Select account</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.businessName || account.companyName || account.name} · {formatCurrency(account.outstandingBalance, currency)} due</option>)}</select></label>
      <label>Amount<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label>
      <label>Payment method<select value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}>{["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Other"].map((method) => <option key={method}>{method}</option>)}</select></label>
      <label>Date<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
      <label>Reference<input value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} /></label>
      <label>Note<input value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></label>
      <button className="button primary" disabled={busy || !accounts.length}>{busy ? "Recording payment…" : "Save payment"}</button>
    </form></div>
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Date</th><th>Account</th><th>Direction</th><th>Method</th><th>Reference</th><th>Amount</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td>{formatDate(payment.date || payment.createdAt)}</td><td>{payment.customerName || payment.supplierName}</td><td>{payment.direction === "supplier" ? "Supplier payment" : "Customer collection"}</td><td>{payment.method}</td><td>{payment.reference || "—"}</td><td>{formatCurrency(payment.amount, currency)}</td></tr>)}</tbody></table>{!payments.length && <div className="empty-state"><h3>No payments recorded yet</h3><p>Saved payment entries will appear here and update outstanding balances.</p></div>}</div>
  </section>;
}

function CreditModule({ storeId, currency }) {
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("Cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "customers", setCustomers, (issue) => setError(issue.message)), [storeId]);
  useEffect(() => subscribeBusinessRecords(storeId, "payments", setPayments, (issue) => setError(issue.message)), [storeId]);
  const owing = customers.filter((customer) => !customer.archived && Number(customer.outstandingBalance) > 0);
  async function collect(event) {
    event.preventDefault();
    const customer = owing.find((item) => item.id === customerId);
    if (!customer) return;
    if (Number(amount) > Number(customer.outstandingBalance)) { setError("Payment cannot exceed the customer's outstanding balance."); return; }
    setBusy(true); setError("");
    try {
      await recordBusinessPayment(storeId, { direction: "customer", customerId, customerName: customer.businessName || customer.name, amount: Number(amount), method, date: new Date().toISOString().slice(0, 10) });
      setAmount("");
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">FINANCE</p><h1>Credit accounts</h1><p className="subtle">Review outstanding customer balances and record collections.</p></div></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Customer</th><th>Business</th><th>Credit limit</th><th>Outstanding balance</th></tr></thead><tbody>{owing.map((customer) => <tr key={customer.id}><td>{customer.name}</td><td>{customer.businessName || "—"}</td><td>{formatCurrency(customer.creditLimit, currency)}</td><td>{formatCurrency(customer.outstandingBalance, currency)}</td></tr>)}</tbody></table>{!owing.length && <div className="empty-state"><h3>No outstanding customer balances</h3><p>Customer credit balances will appear here when recorded.</p></div>}</div>
    <section className="panel module-payment-panel"><h2>Record customer payment</h2><form className="form-two" onSubmit={collect}><label>Customer<select required value={customerId} onChange={(event) => setCustomerId(event.target.value)}><option value="">Select customer</option>{owing.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {formatCurrency(customer.outstandingBalance, currency)} due</option>)}</select></label><label>Amount<input required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} /></label><label>Payment method<select value={method} onChange={(event) => setMethod(event.target.value)}>{["Cash", "Bank Transfer", "JazzCash", "Easypaisa", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label><button className="button primary" disabled={busy || !owing.length}>{busy ? "Recording…" : "Record payment"}</button></form></section>
    <h2 className="module-subheading">Payment history</h2><div className="module-table-wrap"><table className="module-table"><thead><tr><th>Account</th><th>Date</th><th>Method</th><th>Amount</th></tr></thead><tbody>{payments.filter((payment) => payment.direction === "customer").map((payment) => <tr key={payment.id}><td>{payment.customerName}</td><td>{formatDate(payment.date || payment.createdAt)}</td><td>{payment.method}</td><td>{formatCurrency(payment.amount, currency)}</td></tr>)}</tbody></table></div>
  </section>;
}

function StaffModule({ storeId, store, user }) {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState({ uid: "", email: "", displayName: "", role: "Sales Staff" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isOwner = store.ownerUid && store.ownerUid === user?.uid;
  useEffect(() => {
    if (!isOwner) return undefined;
    return subscribeBusinessRecords(storeId, "members", setMembers, (issue) => setError(issue.message));
  }, [storeId, isOwner]);
  async function addMember(event) {
    event.preventDefault();
    setBusy(true); setError("");
    try { await grantStoreMembership(storeId, form); setForm({ uid: "", email: "", displayName: "", role: "Sales Staff" }); }
    catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  async function removeMember(member) {
    if (!window.confirm(`Deactivate access for ${member.displayName || member.email || member.uid}?`)) return;
    try { await deactivateStoreMembership(storeId, member.uid); }
    catch (issue) { setError(issue.message); }
  }
  const roleDescriptions = {
    Manager: "Manage operations, approve orders, and review business records.",
    "Sales Staff": "Create orders and manage customer records.",
    "Inventory Staff": "Manage products, purchases, and stock movements.",
    Accountant: "Review financial records, expenses, payments, and reports.",
  };
  if (!isOwner) return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">MANAGEMENT</p><h1>Staff</h1></div></div><div className="notice error">Only the business owner can manage staff access.</div></section>;
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">MANAGEMENT</p><h1>Staff and permissions</h1><p className="subtle">Assign an existing account to this business workspace.</p></div></div>
    <div className="panel module-payment-panel"><h2>Add a team member</h2><p className="subtle">Ask the team member to create and verify an account first. They can copy their account UID from Account settings.</p><form className="form-two" onSubmit={addMember}>
      <label>Account UID<input required value={form.uid} onChange={(event) => setForm({ ...form, uid: event.target.value })} /></label>
      <label>Business email<input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>Display name<input value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} /></label>
      <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>{Object.keys(roleDescriptions).map((role) => <option key={role}>{role}</option>)}</select></label>
      <button className="button primary" disabled={busy}>{busy ? "Saving access…" : "Add team member"}</button>
    </form>{error && <p className="notice error" role="alert">{error}</p>}</div>
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Team member</th><th>Role</th><th>Permissions</th><th>Status</th><th /></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td>{member.displayName || member.email || member.uid}<small className="table-subtext">{member.email}</small></td><td>{member.role}</td><td>{roleDescriptions[member.role] || "Business owner"}</td><td>{member.active ? "Active" : "Inactive"}</td><td>{member.role !== "Owner" && member.active && <button className="text-button" type="button" onClick={() => removeMember(member)}>Deactivate access</button>}</td></tr>)}</tbody></table></div>
  </section>;
}

function StockModule({ storeId, products }) {
  const [movements, setMovements] = useState([]);
  const [form, setForm] = useState({ productId: "", movementType: "Stock In", quantity: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "inventoryMovements", setMovements, (issue) => setError(issue.message)), [storeId]);
  async function submit(event) {
    event.preventDefault();
    const change = Number(form.quantity) * (["Stock In", "Returned stock"].includes(form.movementType) ? 1 : -1);
    setBusy(true); setError("");
    try { await recordStockAdjustment(storeId, form.productId, change, form.reason, form.movementType.toLowerCase().replaceAll(" ", "_")); setForm({ ...form, quantity: "", reason: "" }); }
    catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">OPERATIONS</p><h1>Inventory movements</h1><p className="subtle">Every adjustment is saved with a reason and responsible account.</p></div></div>{error && <p className="notice error" role="alert">{error}</p>}
    <div className="panel module-payment-panel"><h2>Record a stock movement</h2><form className="form-two" onSubmit={submit}>
      <label>Product<select required value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })}><option value="">Select a product</option>{products.filter((product) => !product.archived).map((product) => <option key={product.id} value={product.id}>{product.name} · {formatNumber(product.stockQty)} available</option>)}</select></label>
      <label>Movement type<select value={form.movementType} onChange={(event) => setForm({ ...form, movementType: event.target.value })}>{["Stock In", "Stock Out", "Damaged stock", "Returned stock"].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Quantity<input required type="number" min="1" step="1" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} /></label>
      <label>Reason<input required value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label>
      <button className="button primary" disabled={busy || !products.some((product) => !product.archived)}>{busy ? "Recording…" : "Record movement"}</button>
    </form></div>
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Date</th><th>Product</th><th>Movement</th><th>Direction</th><th>Quantity</th><th>Reason</th><th>Recorded by</th></tr></thead><tbody>{movements.map((item) => <tr key={item.id}><td>{formatDate(item.createdAt)}</td><td>{item.productName}</td><td>{titleCase(item.movementType)}</td><td>{titleCase(item.direction)}</td><td>{formatNumber(item.quantity)}</td><td>{item.reason}</td><td>{item.createdBy?.name || item.createdBy || "—"}</td></tr>)}</tbody></table>{!movements.length && <div className="empty-state"><h3>No stock movements recorded</h3><p>Purchases, sales, restocks, and adjustments will be recorded here.</p></div>}</div>
  </section>;
}

function NotificationsModule({ storeId, products, orders }) {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => subscribeBusinessRecords(storeId, "notifications", setNotifications, (issue) => setError(issue.message)), [storeId]);
  const saved = notifications.filter((item) => !item.archived);
  const unreadSavedCount = saved.filter((item) => !item.read).length;
  const savedIds = new Set(saved.map((item) => item.relatedId).filter(Boolean));
  const derived = [
    ...products
      .filter((product) => !product.archived && Math.max(0, Number(product.stockQty || 0) - Number(product.reservedQty || 0)) <= 5 && !savedIds.has(product.id))
      .map((product) => {
        const available = Math.max(0, Number(product.stockQty || 0) - Number(product.reservedQty || 0));
        return {
          id: `stock-${product.id}`,
          category: "Stock",
          title: available <= 0 ? "Out of stock" : "Low stock alert",
          message: `${product.name} has ${formatNumber(available)} available unit(s).`,
          read: false,
        };
      }),
    ...orders
      .filter((order) => order.status === "pending" && !savedIds.has(order.id))
      .map((order) => ({
        id: `order-${order.id}`,
        category: "Order",
        title: "Pending order",
        message: `${order.receiptNo} (${order.customerCode || formatCustomerCode(order.customerId || order.id)}) is awaiting approval.`,
        read: false,
      })),
  ];
  const combined = [...derived, ...saved];

  async function markRead(notification) {
    setError("");
    try { await setNotificationRead(storeId, notification.id, !notification.read); }
    catch (issue) { setError(issue.message); }
  }

  async function markAllRead() {
    setBusy(true);
    setError("");
    try { await markAllNotificationsRead(storeId, saved); }
    catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="business-module page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">MANAGEMENT</p>
          <h1>Notifications</h1>
          <p className="subtle">Live order, stock, customer, and payment events.</p>
        </div>
        {unreadSavedCount > 0 && (
          <button className="button secondary" type="button" disabled={busy} onClick={markAllRead}>
            <CheckCheck size={16} /> Mark all read ({unreadSavedCount})
          </button>
        )}
      </div>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="notification-list">
        {combined.map((item) => (
          <article className={`notification-card ${item.read ? "read" : "unread"}`} key={item.id}>
            <span className="notification-dot" />
            <div className="notification-body">
              <div className="notification-head">
                <span className="notification-category">{item.category || titleCase(item.type || "Alert")}</span>
                <small>{item.createdAt ? formatDate(item.createdAt) : "Live alert"}</small>
              </div>
              <strong>{item.title || titleCase(item.type)}</strong>
              <p>{item.message || item.description}</p>
            </div>
            {!item.id.startsWith("stock-") && !item.id.startsWith("order-") && (
              <button className="text-button" type="button" onClick={() => markRead(item)}>
                {item.read ? "Mark unread" : "Mark read"}
              </button>
            )}
          </article>
        ))}
      </div>
      {!combined.length && (
        <div className="empty-state">
          <h3>You are all caught up</h3>
          <p>Order, stock, customer, and payment alerts will appear here.</p>
        </div>
      )}
    </section>
  );
}

function ActivityModule({ storeId }) {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "activityLogs", setEvents, (issue) => setError(issue.message)), [storeId]);
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">MANAGEMENT</p><h1>Activity history</h1><p className="subtle">A chronological record of saved business actions.</p></div></div>{error && <p className="notice error" role="alert">{error}</p>}
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Date</th><th>Action</th><th>Record</th><th>Account</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td>{formatDate(event.createdAt)}</td><td>{titleCase(event.action)}</td><td>{event.recordLabel || event.recordId || "—"}</td><td>{event.createdBy?.name || event.createdBy?.uid || "—"}</td></tr>)}</tbody></table>{!events.length && <div className="empty-state"><h3>No activity yet</h3><p>New purchases, orders, stock changes, and records will be added to this history.</p></div>}</div>
  </section>;
}

function ReceiptsModule({ storeId, store, currency }) {
  const [selected, setSelected] = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "receipts", setReceipts, (issue) => setError(issue.message)), [storeId]);
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">FINANCE</p><h1>Receipt history</h1><p className="subtle">Finalized order receipts are preserved as read-only history.</p></div></div>{error && <p className="notice error" role="alert">{error}</p>}<div className="module-table-wrap"><table className="module-table"><thead><tr><th>Receipt</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th><th /></tr></thead><tbody>{receipts.map((receipt) => { const order = receipt.orderSnapshot || {}; return <tr key={receipt.id}><td>{receipt.receiptNo}</td><td>{order.buyerName}</td><td>{formatDate(order.createdAt)}</td><td>{titleCase(order.status)}</td><td>{formatCurrency(order.totalAmount, receipt.storeSnapshot?.currency || currency)}</td><td><button className="text-button" type="button" onClick={() => setSelected(receipt)}>Preview receipt</button></td></tr>; })}</tbody></table>{!receipts.length && <div className="empty-state"><h3>No finalized receipts yet</h3><p>Approved orders will appear here as permanent receipt history.</p></div>}</div>{selected && <ReceiptModal store={store} order={selected.orderSnapshot} receiptRecord={selected} onClose={() => setSelected(null)} />}</section>;
}

function ReportsModule({ storeId, products, orders, currency }) {
  const [purchases, setPurchases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  useEffect(() => subscribeBusinessRecords(storeId, "purchases", setPurchases, (issue) => setError(issue.message)), [storeId]);
  useEffect(() => subscribeBusinessRecords(storeId, "expenses", setExpenses, (issue) => setError(issue.message)), [storeId]);
  const withinRange = (record) => {
    const date = String(record.date || record.createdAt?.toDate?.().toISOString().slice(0, 10) || "");
    return (!from || date >= from) && (!to || date <= to);
  };
  const sales = orders.filter((order) => ["approved", "completed"].includes(order.status) && withinRange(order)).reduce((total, order) => total + Number(order.totalAmount || 0), 0);
  const costs = purchases.filter(withinRange).reduce((total, purchase) => total + Number(purchase.totalAmount || 0), 0);
  const expenseTotal = expenses.filter(withinRange).reduce((total, expense) => total + Number(expense.amount || 0), 0);
  const rows = [
    ["Sales revenue", sales],
    ["Recorded purchases", costs],
    ["Operating expenses", expenseTotal],
    ["Inventory valuation", products.reduce((sum, product) => sum + Number(product.stockQty || 0) * Number(product.purchasePrice || 0), 0)],
    ["Recorded operating margin", sales - costs - expenseTotal],
  ];
  function exportCsv() {
    const content = [["Report", "Amount"], ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = "business-report.csv"; link.click();
    URL.revokeObjectURL(url);
  }
  return <section className="business-module page-content"><div className="page-heading"><div><p className="eyebrow">INSIGHTS</p><h1>Reports and analytics</h1><p className="subtle">Report totals are calculated from saved orders, purchases, inventory, and expenses.</p></div><button className="button secondary" type="button" onClick={exportCsv}>Export CSV</button></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="report-filters"><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>
    <div className="module-table-wrap"><table className="module-table"><thead><tr><th>Business metric</th><th>Recorded total</th></tr></thead><tbody>{rows.map(([label, amount]) => <tr key={label}><td>{label}</td><td>{formatCurrency(amount, currency)}</td></tr>)}</tbody></table></div>
    <p className="subtle report-note">Operating margin is a basic recorded sales less purchases and expenses figure; it is not an audited profit calculation.</p>
  </section>;
}

export default function BusinessModuleView({ module, storeId, products = [], orders = [], store, user, currency = "PKR", onNavigate }) {
  if (module === "customers") return <CustomersModule storeId={storeId} orders={orders} currency={currency} />;
  if (module === "purchases") return <PurchaseModule storeId={storeId} products={products} currency={currency} role={store?.storeRole} onNavigate={onNavigate} />;
  if (module === "credit") return <CreditModule storeId={storeId} currency={currency} />;
  if (module === "payments") return <PaymentsModule storeId={storeId} currency={currency} />;
  if (module === "receipts") return <ReceiptsModule storeId={storeId} store={store} currency={currency} />;
  if (module === "reports") return <ReportsModule storeId={storeId} products={products} orders={orders} currency={currency} />;
  if (module === "staff") return <StaffModule storeId={storeId} store={store} user={user} />;
  if (module === "stock") return <StockModule storeId={storeId} products={products} />;
  if (module === "notifications") return <NotificationsModule storeId={storeId} products={products} orders={orders} />;
  if (module === "activity") return <ActivityModule storeId={storeId} />;
  const config = configs[module];
  if (!config) return <section className="business-module page-content"><h1>This workspace area is not available</h1><p className="subtle">Choose an available section from the workspace menu.</p></section>;
  return <CollectionModule key={`${storeId}-${module}`} storeId={storeId} config={config} currency={currency} />;
}
