import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Archive,
  Check,
  CreditCard,
  ImagePlus,
  LogOut,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { signOutUser } from "../../firebase/auth";
import { useAuth } from "../../context/AuthContext";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { useToast } from "../../components/common/Toast";
import Loader from "../../components/common/Loader";
import { optimizeCloudinaryUrl, uploadCloudinaryImage } from "../../lib/cloudinary";
import { formatDate, formatPKR } from "../../lib/format";
import { brand, normalizeStoreSettings } from "../../config/brand";
import {
  approveAndPackOrder,
  deleteReview,
  rejectOrder,
  saveProduct,
  saveSettings,
  setProductArchived,
  subscribeAllOrders,
  subscribeAllReviews,
  subscribeProducts,
  updateOrderStatus,
} from "../../lib/storefrontData";

const TABS = [
  { key: "products", label: "Products", icon: Package },
  { key: "orders", label: "Orders", icon: ShoppingBag },
  { key: "settings", label: "Payment & Store Settings", icon: CreditCard },
  { key: "reviews", label: "Reviews", icon: Star },
];

const ORDER_FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "packing", label: "Packing" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
  { key: "rejected", label: "Rejected" },
];

const BLANK_PRODUCT = { name: "", price: "", stockQty: "", description: "", imageUrl: "", imagePublicId: "" };

// ---------------------------------------------------------------------------
// Products Tab
// ---------------------------------------------------------------------------
function ProductsTab({ products }) {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK_PRODUCT);
  const [pendingFile, setPendingFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const visibleProducts = products.filter((p) => (showArchived ? Boolean(p.archived) : !p.archived));

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setPendingFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function openAdd() {
    clearFile();
    setEditing(null);
    setForm(BLANK_PRODUCT);
    setError("");
    setModalOpen(true);
  }

  function openEdit(product) {
    clearFile();
    setEditing(product);
    setForm({
      name: product.name || "",
      price: product.price ?? "",
      stockQty: product.stockQty ?? 0,
      description: product.description || "",
      imageUrl: product.imageUrl || "",
      imagePublicId: product.imagePublicId || "",
    });
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    clearFile();
    setModalOpen(false);
    setEditing(null);
    setError("");
  }

  function handleFileSelect(file) {
    if (!file) return;
    setError("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    const name = form.name.trim();
    const price = Number(form.price);
    const stockQty = Number(form.stockQty);
    if (!name) { setError("Product name is required."); return; }
    if (!Number.isFinite(price) || price < 0) { setError("Enter a valid PKR price."); return; }
    if (!Number.isInteger(stockQty) || stockQty < 0) { setError("Stock quantity must be a whole number."); return; }

    setSaving(true);
    try {
      let imageUrl = form.imageUrl || "";
      let imagePublicId = form.imagePublicId || "";
      if (pendingFile) {
        const uploaded = await uploadCloudinaryImage(pendingFile);
        imageUrl = uploaded.secureUrl;
        imagePublicId = uploaded.publicId;
      }
      await saveProduct(
        { name, price, stockQty, description: form.description.trim(), imageUrl, imagePublicId, archived: Boolean(editing?.archived) },
        editing?.id || "",
      );
      toast(editing ? "Product updated." : "Product added to store.");
      clearFile();
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      setError(err.message || "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(product) {
    const next = !product.archived;
    if (next && !window.confirm(`Archive "${product.name}"? It will be hidden from the store.`)) return;
    try {
      await setProductArchived(product.id, next);
      toast(next ? "Product archived." : "Product restored.");
    } catch (err) {
      toast(err.message || "Could not update product.", "error");
    }
  }

  const modalPreview = previewUrl || (form.imageUrl ? optimizeCloudinaryUrl(form.imageUrl, 480) : "");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">Products</h2>
          <p className="text-xs text-[#A8A29A]">{visibleProducts.length} {showArchived ? "archived" : "active"} products</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="btn-outline-luxury py-2 text-xs"
          >
            {showArchived ? "Show Active" : "Show Archived"}
          </button>
          <button type="button" onClick={openAdd} className="btn-gold py-2 text-xs">
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="gold-card p-10 text-center">
          <Package className="mx-auto h-9 w-9 text-[#C8A24A]/50" />
          <p className="mt-3 font-serif-luxury text-xl text-[#F7F4EE]">
            {showArchived ? "No archived products" : "No products yet"}
          </p>
          <p className="mt-1 text-sm text-[#A8A29A]">
            {showArchived ? "Archived items appear here." : "Click Add Product to publish your first perfume."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleProducts.map((product) => {
            const img = product.imageUrl ? optimizeCloudinaryUrl(product.imageUrl, 480) : "";
            const stockQty = Math.max(0, Number(product.stockQty || 0));
            return (
              <article key={product.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141418]">
                <div className="relative aspect-square w-full overflow-hidden bg-[#0B0B0D]">
                  {img ? (
                    <img src={img} alt={product.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-serif-luxury text-5xl text-[#C8A24A]/35">K</div>
                  )}
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      stockQty > 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {stockQty > 0 ? `${stockQty} in stock` : "Out of stock"}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-3.5">
                  <h3 className="truncate font-serif-luxury text-sm font-semibold text-[#F7F4EE]">{product.name}</h3>
                  <strong className="text-sm font-bold text-[#C8A24A]">{formatPKR(product.price)}</strong>
                  <p className="clamp-2 min-h-[2rem] text-[11px] text-[#A8A29A]">{product.description || "No description"}</p>
                  <div className="mt-auto flex gap-2 border-t border-white/10 pt-2.5">
                    <button type="button" onClick={() => openEdit(product)} className="btn-outline-luxury flex-1 py-1.5 text-xs">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleArchive(product)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                    >
                      {product.archived ? <><RotateCcw className="h-3.5 w-3.5" /> Restore</> : <><Archive className="h-3.5 w-3.5" /> Archive</>}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <section className="gold-card w-full max-w-lg p-6" role="dialog" aria-modal="true" aria-label={editing ? "Edit product" : "Add product"}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">
                {editing ? "Edit Product" : "Add Product"}
              </h3>
              <button type="button" onClick={closeModal} className="rounded-lg p-1.5 text-[#A8A29A] hover:text-[#F7F4EE]" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileRef.current?.click();
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileSelect(e.dataTransfer.files?.[0]);
                }}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed border-[#C8A24A]/45 bg-[#0B0B0D] p-4 text-center transition hover:border-[#C8A24A]"
              >
                {modalPreview ? (
                  <>
                    <img src={modalPreview} alt="Preview" className="aspect-square w-40 rounded-lg object-cover" />
                    <span className="text-[11px] text-[#A8A29A]">
                      {pendingFile ? `${pendingFile.name} — uploads on save` : "Click or drop to replace image"}
                    </span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-8 w-8 text-[#C8A24A]" />
                    <span className="text-xs font-semibold text-[#F7F4EE]">Click or drop product image</span>
                    <span className="text-[11px] text-[#6B665F]">JPG, PNG, WebP (uploads only when saved)</span>
                  </>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
              />

              <label className="block space-y-1 text-xs font-medium text-[#A8A29A]">
                <span>Product Name *</span>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Vilora 50ml" className="luxury-input" />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs font-medium text-[#A8A29A]">
                  <span>Price (PKR) *</span>
                  <input required type="number" min="0" step="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="2500" className="luxury-input" />
                </label>
                <label className="block space-y-1 text-xs font-medium text-[#A8A29A]">
                  <span>Stock Quantity *</span>
                  <input required type="number" min="0" step="1" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} placeholder="20" className="luxury-input" />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium text-[#A8A29A]">
                <span>Description</span>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Fragrance notes, bottle size, lasting, and highlights…"
                  className="luxury-input"
                />
              </label>

              {error && <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300" role="alert">{error}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" disabled={saving} onClick={closeModal} className="btn-outline-luxury py-2 text-xs">Cancel</button>
                <button type="submit" disabled={saving} className="btn-gold py-2 text-xs">
                  {saving ? (pendingFile ? "Uploading & Saving…" : "Saving…") : editing ? "Save Changes" : "Publish Product"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Orders Tab
// ---------------------------------------------------------------------------
function OrdersTab({ orders, defaultEta }) {
  const toast = useToast();
  const [filter, setFilter] = useState("all");
  const [etaById, setEtaById] = useState({});
  const [noteById, setNoteById] = useState({});
  const [busyId, setBusyId] = useState("");

  const counts = useMemo(() => {
    const map = { all: orders.length, pending: 0, packing: 0, out_for_delivery: 0, delivered: 0, rejected: 0 };
    orders.forEach((o) => {
      if (map[o.status] !== undefined) map[o.status] += 1;
    });
    return map;
  }, [orders]);

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  async function runAction(orderId, fn, successMsg) {
    setBusyId(orderId);
    try {
      await fn();
      toast(successMsg);
    } catch (err) {
      toast(err.message || "Action failed.", "error");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">Orders Pipeline</h2>
        <p className="text-xs text-[#A8A29A]">Approve, set ETA, dispatch, deliver, or reject customer orders.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ORDER_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f.key
                ? "bg-[#C8A24A] text-[#0B0B0D]"
                : "border border-white/10 bg-[#141418] text-[#A8A29A] hover:text-[#F7F4EE]"
            }`}
          >
            {f.label} ({counts[f.key] ?? 0})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="gold-card p-10 text-center text-sm text-[#A8A29A]">No orders in this stage.</div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const eta = etaById[order.id] ?? order.eta ?? defaultEta ?? "2–3 days";
            const note = noteById[order.id] ?? order.adminNote ?? "";
            const isBusy = busyId === order.id;

            return (
              <article key={order.id} className="gold-card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#DFBC68]">{order.orderCode}</span>
                      <span className="rounded bg-[#28A9E0]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#28A9E0]">
                        {order.customerCode}
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F7F4EE]">
                        {String(order.status || "").replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#A8A29A]">{formatDate(order.createdAt)}</p>
                  </div>
                  <strong className="text-lg font-bold text-[#C8A24A]">{formatPKR(order.total)}</strong>
                </div>

                <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <p className="text-[#6B665F]">Customer</p>
                    <p className="font-semibold text-[#F7F4EE]">{order.customerName}</p>
                    <p className="text-[#A8A29A]">{order.phone}</p>
                  </div>
                  <div>
                    <p className="text-[#6B665F]">Delivery Address</p>
                    <p className="text-[#F7F4EE]">{order.address}, {order.city}</p>
                    {order.note && <p className="text-[#A8A29A]">Note: {order.note}</p>}
                  </div>
                  <div>
                    <p className="text-[#6B665F]">Payment</p>
                    <p className="font-semibold text-[#F7F4EE]">{order.paymentLabel || order.paymentMethod}</p>
                    {(order.senderName || order.transactionId) && (
                      <p className="text-[#A8A29A]">
                        {order.senderName ? `Sender: ${order.senderName}` : ""}
                        {order.senderName && order.transactionId ? " · " : ""}
                        {order.transactionId ? `Tx: ${order.transactionId}` : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 rounded-lg bg-[#0B0B0D] p-3 text-xs">
                  {(order.items || []).map((item, idx) => (
                    <span key={`${item.productId}-${idx}`} className="rounded-md border border-white/10 bg-[#141418] px-2.5 py-1 text-[#F7F4EE]">
                      {item.name} × <b>{item.qty}</b> ({formatPKR(item.lineTotal ?? item.price * item.qty)})
                    </span>
                  ))}
                </div>

                {order.status !== "delivered" && order.status !== "rejected" && (
                  <div className="space-y-3 border-t border-white/10 pt-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block space-y-1 text-[11px] text-[#A8A29A]">
                        <span>Estimated Delivery Time (ETA)</span>
                        <input
                          value={eta}
                          onChange={(e) => setEtaById({ ...etaById, [order.id]: e.target.value })}
                          placeholder="e.g. 1–2 days"
                          className="luxury-input py-2 text-xs"
                        />
                      </label>
                      <label className="block space-y-1 text-[11px] text-[#A8A29A]">
                        <span>Admin Note / Rejection Reason (optional)</span>
                        <input
                          value={note}
                          onChange={(e) => setNoteById({ ...noteById, [order.id]: e.target.value })}
                          placeholder="Shown to customer"
                          className="luxury-input py-2 text-xs"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {order.status === "pending" && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(order.id, () => approveAndPackOrder(order.id, eta, note), `${order.orderCode} approved & packing started.`)}
                            className="btn-gold py-2 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve & Pack
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(order.id, () => rejectOrder(order.id, note), `${order.orderCode} rejected.`)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {order.status === "packing" && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(order.id, () => updateOrderStatus(order.id, "out_for_delivery", { eta, adminNote: note }), `${order.orderCode} marked Out for Delivery.`)}
                            className="btn-gold py-2 text-xs"
                          >
                            <Truck className="h-3.5 w-3.5" /> Mark Out for Delivery
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => runAction(order.id, () => rejectOrder(order.id, note), `${order.orderCode} rejected & stock restored.`)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/25"
                          >
                            <X className="h-3.5 w-3.5" /> Reject & Restock
                          </button>
                        </>
                      )}
                      {order.status === "out_for_delivery" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(order.id, () => updateOrderStatus(order.id, "delivered", { eta, adminNote: note }), `${order.orderCode} marked Delivered!`)}
                          className="btn-gold py-2 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" /> Mark Delivered
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Payment & Store Settings Tab
// ---------------------------------------------------------------------------
function SettingsTab() {
  const { settings } = useStoreSettings();
  const toast = useToast();
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const form = draft ?? normalizeStoreSettings(settings);

  function updateForm(updater) {
    setDraft((prev) => {
      const base = prev ?? normalizeStoreSettings(settings);
      return typeof updater === "function" ? updater(base) : updater;
    });
  }

  function updateMethod(key, patch) {
    updateForm((prev) => ({
      ...prev,
      paymentMethods: {
        ...prev.paymentMethods,
        [key]: { ...prev.paymentMethods[key], ...patch },
      },
    }));
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await saveSettings(form);
      setDraft(null);
      toast("Store & payment settings saved live.");
    } catch (err) {
      toast(err.message || "Could not save settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  const methodList = [
    { key: "easypaisa", title: "Easypaisa" },
    { key: "jazzcash", title: "JazzCash" },
    { key: "bank", title: "Bank Transfer", hasBank: true },
  ];

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">Payment & Store Settings</h2>
        <p className="text-xs text-[#A8A29A]">Changes reflect immediately on checkout and the storefront.</p>
      </div>

      <section className="gold-card space-y-4 p-5">
        <h3 className="font-serif-luxury text-lg font-semibold text-[#F7F4EE]">Store Details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1 text-xs text-[#A8A29A]">
            <span>Store Name</span>
            <input value={form.storeName} onChange={(e) => updateForm({ ...form, storeName: e.target.value })} className="luxury-input" />
          </label>
          <label className="block space-y-1 text-xs text-[#A8A29A]">
            <span>Owner WhatsApp / Contact Number</span>
            <input value={form.whatsappNumber} onChange={(e) => updateForm({ ...form, whatsappNumber: e.target.value })} placeholder="03138942294" className="luxury-input" />
          </label>
        </div>
        <label className="block space-y-1 text-xs text-[#A8A29A]">
          <span>Store Tagline</span>
          <input value={form.tagline} onChange={(e) => updateForm({ ...form, tagline: e.target.value })} className="luxury-input" />
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1 text-xs text-[#A8A29A]">
            <span>Default Delivery ETA</span>
            <input value={form.defaultEta} onChange={(e) => updateForm({ ...form, defaultEta: e.target.value })} placeholder="2–4 working days" className="luxury-input" />
          </label>
          <label className="block space-y-1 text-xs text-[#A8A29A]">
            <span>Delivery Charge (PKR)</span>
            <input type="number" min="0" value={form.deliveryCharge} onChange={(e) => updateForm({ ...form, deliveryCharge: e.target.value })} className="luxury-input" />
          </label>
          <label className="block space-y-1 text-xs text-[#A8A29A]">
            <span>Free Delivery From (PKR)</span>
            <input type="number" min="0" value={form.freeDeliveryMinOrder} onChange={(e) => updateForm({ ...form, freeDeliveryMinOrder: e.target.value })} placeholder="0 = disabled" className="luxury-input" />
          </label>
        </div>
      </section>

      <section className="gold-card space-y-5 p-5">
        <h3 className="font-serif-luxury text-lg font-semibold text-[#F7F4EE]">Checkout Payment Methods</h3>

        <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0B0D] p-4">
          <div>
            <p className="text-sm font-semibold text-[#F7F4EE]">Cash on Delivery (COD)</p>
            <p className="text-xs text-[#A8A29A]">Customer pays cash when the parcel arrives.</p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(form.paymentMethods.cod?.enabled)}
            onChange={(e) => updateMethod("cod", { enabled: e.target.checked })}
            className="h-5 w-5 accent-[#C8A24A]"
          />
        </label>

        {methodList.map(({ key, title, hasBank }) => {
          const m = form.paymentMethods[key] || {};
          return (
            <div key={key} className="space-y-3 rounded-xl border border-white/10 bg-[#0B0B0D] p-4">
              <label className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#F7F4EE]">{title}</p>
                  <p className="text-xs text-[#A8A29A]">Show account details + Copy & Message Owner buttons at checkout.</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(m.enabled)}
                  onChange={(e) => updateMethod(key, { enabled: e.target.checked })}
                  className="h-5 w-5 accent-[#C8A24A]"
                />
              </label>

              {m.enabled && (
                <div className="grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                  {hasBank && (
                    <label className="block space-y-1 text-xs text-[#A8A29A] sm:col-span-2">
                      <span>Bank Name</span>
                      <input value={m.bankName || ""} onChange={(e) => updateMethod(key, { bankName: e.target.value })} placeholder="e.g. Meezan Bank, HBL" className="luxury-input" />
                    </label>
                  )}
                  <label className="block space-y-1 text-xs text-[#A8A29A]">
                    <span>Account Title</span>
                    <input value={m.accountTitle || ""} onChange={(e) => updateMethod(key, { accountTitle: e.target.value })} placeholder="Account holder name" className="luxury-input" />
                  </label>
                  <label className="block space-y-1 text-xs text-[#A8A29A]">
                    <span>Account / Mobile Number</span>
                    <input value={m.accountNumber || ""} onChange={(e) => updateMethod(key, { accountNumber: e.target.value })} placeholder="03XXXXXXXXX or IBAN" className="luxury-input" />
                  </label>
                  <label className="block space-y-1 text-xs text-[#A8A29A] sm:col-span-2">
                    <span>Owner WhatsApp / Contact Number (for payment proof)</span>
                    <input value={m.whatsappNumber || ""} onChange={(e) => updateMethod(key, { whatsappNumber: e.target.value })} placeholder="03138942294" className="luxury-input" />
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <button type="submit" disabled={saving} className="btn-gold px-6 py-3">
        <Save className="h-4 w-4" /> {saving ? "Saving Settings…" : "Save Settings"}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Reviews Tab
// ---------------------------------------------------------------------------
function ReviewsTab({ reviews }) {
  const toast = useToast();
  async function handleDelete(review) {
    if (!window.confirm(`Delete review by ${review.customerName}?`)) return;
    try {
      await deleteReview(review.id);
      toast("Review deleted.");
    } catch (err) {
      toast(err.message || "Could not delete review.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">Verified Customer Reviews</h2>
        <p className="text-xs text-[#A8A29A]">{reviews.length} total reviews</p>
      </div>

      {reviews.length === 0 ? (
        <div className="gold-card p-10 text-center text-sm text-[#A8A29A]">No customer reviews submitted yet.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <article key={r.id} className="gold-card space-y-2 p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#F7F4EE]">{r.productName || r.productId}</p>
                  <p className="text-xs text-[#A8A29A]">
                    {r.customerName} · <span className="font-mono text-[#28A9E0]">{r.customerCode}</span> · Order {r.orderCode}
                  </p>
                </div>
                <button type="button" onClick={() => handleDelete(r)} className="rounded-lg p-1.5 text-[#6B665F] hover:text-red-400" aria-label="Delete review">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }, (_, idx) => (
                  <Star key={idx} className={`h-4 w-4 ${idx < Number(r.rating) ? "fill-[#C8A24A] text-[#C8A24A]" : "text-white/15"}`} />
                ))}
              </div>
              {r.comment && <p className="text-sm text-[#D6D2C9]">{r.comment}</p>}
              <p className="text-[11px] text-[#6B665F]">{formatDate(r.createdAt)}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Admin Dashboard Shell
// ---------------------------------------------------------------------------
export default function AdminDashboard() {
  const { user } = useAuth();
  const { settings } = useStoreSettings();
  const navigate = useNavigate();
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let loaded = 0;
    const done = () => {
      loaded += 1;
      if (loaded >= 2) setLoading(false);
    };
    const stopProducts = subscribeProducts((items) => { setProducts(items); done(); }, () => done());
    const stopOrders = subscribeAllOrders((items) => { setOrders(items); done(); }, () => done());
    const stopReviews = subscribeAllReviews(setReviews, () => {});
    return () => {
      stopProducts();
      stopOrders();
      stopReviews();
    };
  }, []);

  const pendingCount = orders.filter((o) => o.status === "pending").length;

  async function handleSignOut() {
    await signOutUser();
    navigate("/");
  }

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F7F4EE]">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141418]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img src="/images/kafila-logo.jpg" alt="Kafila Fragrance" className="h-9 w-9 rounded-full border border-[#C8A24A]/50 object-cover" />
            <div>
              <p className="font-serif-luxury text-base font-semibold leading-tight text-[#F7F4EE]">{brand.name} — Owner</p>
              <p className="text-[10px] text-[#A8A29A]">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/" className="btn-outline-luxury py-1.5 text-xs">View Store</Link>
            <button type="button" onClick={handleSignOut} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#A8A29A] hover:text-[#F7F4EE]">
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav className="mb-8 flex flex-wrap gap-2 border-b border-white/10 pb-4" aria-label="Admin sections">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                tab === key
                  ? "bg-[#C8A24A] text-[#0B0B0D]"
                  : "border border-white/10 bg-[#141418] text-[#A8A29A] hover:text-[#F7F4EE]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {key === "orders" && pendingCount > 0 && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${tab === key ? "bg-[#0B0B0D] text-[#C8A24A]" : "bg-[#C8A24A] text-[#0B0B0D]"}`}>
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {loading ? (
          <Loader label="Loading owner dashboard…" />
        ) : (
          <>
            {tab === "products" && <ProductsTab products={products} />}
            {tab === "orders" && <OrdersTab orders={orders} defaultEta={settings.defaultEta} />}
            {tab === "settings" && <SettingsTab />}
            {tab === "reviews" && <ReviewsTab reviews={reviews} />}
          </>
        )}
      </div>
    </div>
  );
}
