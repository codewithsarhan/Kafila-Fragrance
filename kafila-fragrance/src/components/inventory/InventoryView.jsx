import { useEffect, useRef, useState } from "react";
import { Archive, ImagePlus, PackagePlus, Pencil, Plus, Search, X } from "lucide-react";
import { archiveProduct, createProduct, editProduct } from "../../lib/storeData";
import { uploadCloudinaryImage } from "../../lib/cloudinary";
import { formatCurrency, formatNumber } from "../../lib/format";
import { brand } from "../../config/brand";
import ImageFrame from "./ImageFrame";

const blank = {
  name: "",
  unitPrice: "",
  stockQty: "",
  description: "",
  imageUrl: "",
  imagePublicId: "",
  sku: "",
  brand: "",
  category: "",
  variant: "",
  supplier: "",
  sizeMl: 0,
  purchasePrice: 0,
  lowStockThreshold: 5,
  status: "active",
};

export default function InventoryView({ storeId, products, searchTerm = "", onSearch, currency = brand.currency, canManage = true }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blank);
  const [editingProduct, setEditingProduct] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  const query = searchTerm.trim().toLowerCase();
  const filtered = products.filter((item) => {
    if (item.archived) return false;
    if (!query) return true;
    return [item.name, item.description, item.sku, item.category, item.brand]
      .some((field) => String(field || "").toLowerCase().includes(query));
  });
  const activeForm = showForm || Boolean(editingProduct);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setPendingFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function closeModal() {
    clearPreview();
    setShowForm(false);
    setEditingProduct(null);
    setForm(blank);
    setError("");
  }

  function openNew() {
    clearPreview();
    setEditingProduct(null);
    setForm(blank);
    setError("");
    setShowForm(true);
  }

  function openEdit(product) {
    clearPreview();
    setShowForm(false);
    setEditingProduct(product);
    setError("");
    setForm({
      ...blank,
      ...product,
      name: product.name || "",
      unitPrice: product.unitPrice ?? "",
      stockQty: product.stockQty ?? 0,
      description: product.description || "",
      imageUrl: product.imageUrl || "",
      imagePublicId: product.imagePublicId || "",
      sku: product.sku || "",
      brand: product.brand || "",
      category: product.category || "",
      sizeMl: Number(product.sizeMl) || 0,
    });
  }

  function selectImage(file) {
    if (!file) return;
    setError("");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    const name = String(form.name || "").trim();
    const unitPrice = Number(form.unitPrice);
    const stockQty = Number(form.stockQty);
    if (!name) { setError("Enter a product name."); return; }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) { setError("Enter a valid price."); return; }
    if (!Number.isInteger(stockQty) || stockQty < 0) { setError("Stock quantity must be a whole number of zero or more."); return; }

    setSaving(true);
    try {
      let imageUrl = form.imageUrl || "";
      let imagePublicId = form.imagePublicId || "";
      if (pendingFile) {
        const uploaded = await uploadCloudinaryImage(pendingFile, { storeId });
        imageUrl = uploaded.secureUrl;
        imagePublicId = uploaded.publicId;
      }

      const payload = {
        ...blank,
        ...form,
        name,
        unitPrice,
        stockQty,
        description: String(form.description || "").trim(),
        imageUrl,
        imagePublicId,
        sku: String(form.sku || "").trim(),
        brand: String(form.brand || "").trim(),
        category: String(form.category || "").trim(),
        sizeMl: Number(form.sizeMl) || 0,
      };

      if (editingProduct) await editProduct(storeId, editingProduct.id, payload);
      else await createProduct(storeId, payload);
      closeModal();
    } catch (issue) {
      setError(issue.message || "Could not save this product.");
    } finally {
      setSaving(false);
    }
  }

  async function archive(product) {
    if (!window.confirm(`Archive ${product.name}? Historical order details will remain available.`)) return;
    setError("");
    try {
      await archiveProduct(storeId, product.id);
    } catch (issue) {
      setError(issue.message);
    }
  }

  const displayedPreview = previewUrl || form.imageUrl;

  return (
    <section className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PRODUCT CATALOG</p>
          <h1>Products</h1>
          <p className="subtle">{canManage ? "Add and manage products quickly with clean, auto-fitted cards." : "Browse available products and stock levels."}</p>
        </div>
        {canManage && (
          <button className="button primary" onClick={openNew} type="button">
            <Plus size={17} /> Add product
          </button>
        )}
      </div>

      {error && !activeForm && <p className="notice error" role="alert">{error}</p>}

      <div className="inventory-toolbar">
        <span>{filtered.length} active {filtered.length === 1 ? "product" : "products"}</span>
        <label className="searchbox">
          <Search size={16} />
          <input placeholder="Search products or description" value={searchTerm} onChange={(e) => onSearch?.(e.target.value)} />
        </label>
      </div>

      <div className="inventory-grid daraz-grid">
        {filtered.map((product) => {
          const available = Math.max(0, Number(product.stockQty || 0) - Number(product.reservedQty || 0));
          const stockClass = available <= 0 ? "out" : available <= 5 ? "low" : "in";
          const stockLabel = available <= 0 ? "Out of stock" : available <= 5 ? `Low · ${formatNumber(available)} left` : `${formatNumber(available)} in stock`;
          return (
            <article className="product-inventory-card daraz-card" key={product.id}>
              <ImageFrame product={product} />
              <div className="daraz-card-body">
                <h3 title={product.name}>{product.name}</h3>
                <div className="daraz-price-row">
                  <strong className="daraz-price">{formatCurrency(product.unitPrice, currency)}</strong>
                  <span className={`daraz-stock-badge ${stockClass}`}>{stockLabel}</span>
                </div>
                {product.description ? (
                  <p className="daraz-description">{product.description}</p>
                ) : (
                  <p className="daraz-description muted">No description added yet.</p>
                )}
                {canManage && (
                  <div className="daraz-card-actions">
                    <button className="button secondary small" type="button" onClick={() => openEdit(product)}>
                      <Pencil size={13} /> Edit
                    </button>
                    <button className="button cancel-order small" type="button" onClick={() => archive(product)}>
                      <Archive size={13} /> Archive
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!filtered.length && (
        <div className="empty-state">
          <PackagePlus size={25} />
          <h3>{searchTerm ? "No matching products" : "Your catalog is ready"}</h3>
          <p>{searchTerm ? "Try another search." : canManage ? "Add your first product to start tracking stock." : "Products will appear here when added."}</p>
          {!searchTerm && canManage && <button className="button primary" type="button" onClick={openNew}>Add first product</button>}
        </div>
      )}

      {activeForm && (
        <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget && !saving) closeModal(); }}>
          <section className="dialog product-dialog" role="dialog" aria-modal="true" aria-labelledby="create-product-heading">
            <div className="dialog-heading">
              <div>
                <p className="eyebrow">PRODUCT CATALOG</p>
                <h2 id="create-product-heading">{editingProduct ? "Edit product" : "Add a product"}</h2>
              </div>
              <button className="icon-action" type="button" disabled={saving} aria-label="Close dialog" onClick={closeModal}>
                <X size={19} />
              </button>
            </div>
            <form className="form-stack" onSubmit={save}>
              <div
                className="product-image-upload daraz-upload-box"
                role="button"
                tabIndex="0"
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
                  selectImage(e.dataTransfer.files?.[0]);
                }}
              >
                {displayedPreview ? (
                  <>
                    <img src={displayedPreview} alt="Product preview" />
                    <small>{pendingFile ? `${pendingFile.name} — uploads on save` : "Click or drop to replace image"}</small>
                  </>
                ) : (
                  <>
                    <ImagePlus size={24} />
                    <span>Drop product image or browse</span>
                    <small>JPG, PNG, or WebP · uploads only when you save</small>
                  </>
                )}
              </div>
              <input
                ref={fileRef}
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => selectImage(e.target.files?.[0])}
              />

              <label>
                Product Name
                <input
                  required
                  autoFocus
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Vilora Amber 50ml"
                />
              </label>

              <div className="form-two">
                <label>
                  Price ({currency})
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                    placeholder="0.00"
                  />
                </label>
                <label>
                  Stock Quantity
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={form.stockQty}
                    onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                    placeholder="0"
                  />
                </label>
              </div>

              <label>
                Description
                <textarea
                  rows="4"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Write fragrance notes, size, highlights, and product details freely…"
                />
              </label>

              {error && <p className="notice error" role="alert">{error}</p>}

              <div className="wizard-actions">
                <button type="button" className="button secondary" disabled={saving} onClick={closeModal}>Cancel</button>
                <button type="submit" className="button primary" disabled={saving}>
                  {saving ? (pendingFile ? "Uploading & saving…" : "Saving…") : editingProduct ? "Save changes" : "Save product"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
