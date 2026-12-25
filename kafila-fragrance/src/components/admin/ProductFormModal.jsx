import { useState } from "react";
import { motion } from "framer-motion";
import { uploadImage } from "../../services/cloudinaryService";
import { saveProduct } from "../../services/productService";
import { getProductPricing } from "../../utils/pricing";
import { formatCurrency } from "../../utils/formatCurrency";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { getCloudinaryProductImageUrl } from "../../utils/productImage";

const blankProduct = {
  name: "",
  price: "",
  size: "",
  category: "",
  scentType: "warm",
  notes: "",
  description: "",
  imageUrl: "",
  inStock: true,
  featured: false,
  active: true,
  discountType: "none",
  discountValue: 0,
  taxPercent: "",
};

export default function ProductFormModal({ product, onClose, onSaved }) {
  const [form, setForm] = useState(product ? { ...blankProduct, ...product, imageUrl: getCloudinaryProductImageUrl(product.imageUrl) } : blankProduct);
  const [imageFile, setImageFile] = useState(null);
  const [preview] = useState(getCloudinaryProductImageUrl(product?.imageUrl));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { settings } = useStoreSettings();
  const pricing = getProductPricing(form, settings.taxPercent);

  function update(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  function chooseImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageFile(file);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const imageUrl = imageFile ? await uploadImage(imageFile) : form.imageUrl;
      if (!imageUrl) throw new Error("Upload a product image before saving.");
      await saveProduct({ ...form, imageUrl, price: Number(form.price) }, product?.id);
      onSaved();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <motion.section className="modal-card product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" initial={{ y: 18, scale: .98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 12, scale: .985 }} transition={{ duration: .22 }}>
        <div className="modal-heading"><div><p className="eyebrow">{product ? "REFINE THE DETAILS" : "ADD TO THE COLLECTION"}</p><h2 id="product-modal-title">{product ? "Edit fragrance" : "New fragrance"}</h2></div><button className="close-button" onClick={onClose} aria-label="Close dialog">×</button></div>
        <form onSubmit={submit}>
          <div className="product-form-layout">
            <label className="image-upload-box">{preview ? <img src={preview} alt="Current Cloudinary product image" /> : <><strong>Upload product image</strong><small>Cloudinary image required</small></>}{imageFile && <small className="file-selected">{imageFile.name} — upload on save</small>}<input type="file" accept="image/*" onChange={chooseImage} required={!form.imageUrl} /></label>
            <div className="form-grid"><label className="field-label field-full">Fragrance name<input required name="name" value={form.name} onChange={update} /></label><label className="field-label">Original price (PKR)<input required type="number" min="0" step="1" name="price" value={form.price} onChange={update} /></label><label className="field-label">Size<input required name="size" value={form.size} onChange={update} placeholder="50 ML, Tester" /></label><label className="field-label">Discount type<select name="discountType" value={form.discountType} onChange={update}><option value="none">No discount</option><option value="percent">Percent</option><option value="fixed">Fixed PKR</option></select></label><label className="field-label">Discount value<input type="number" min="0" max={form.discountType === "percent" ? 100 : undefined} step="0.01" name="discountValue" value={form.discountValue} onChange={update} disabled={form.discountType === "none"} /></label><label className="field-label">Product tax (%)<input type="number" min="0" step="0.01" name="taxPercent" value={form.taxPercent ?? ""} onChange={update} placeholder={`Store default: ${settings.taxPercent}%`} /></label><label className="field-label">Category<input name="category" value={form.category} onChange={update} /></label><label className="field-label">Scent profile<select name="scentType" value={form.scentType} onChange={update}><option value="warm">Warm</option><option value="fresh">Fresh</option><option value="woody">Woody</option><option value="sweet">Sweet</option></select></label><label className="field-label field-full">Notes<input name="notes" value={form.notes} onChange={update} placeholder="Amber, bergamot, cedar..." /></label><label className="field-label field-full">Description<textarea name="description" rows="3" value={form.description} onChange={update} /></label></div>
          </div>
          <div className="product-price-preview"><span>Customer price</span><strong>{formatCurrency(pricing.unitPrice)}</strong>{pricing.discountAmount > 0 && <span className="discount-tag">Discount {formatCurrency(pricing.discountAmount)}</span>}<small>Tax at checkout: {pricing.taxPercent}%</small></div>
          <div className="product-toggles"><label><input type="checkbox" name="active" checked={form.active} onChange={update} /> Visible in store</label><label><input type="checkbox" name="inStock" checked={form.inStock} onChange={update} /> In stock</label><label><input type="checkbox" name="featured" checked={form.featured} onChange={update} /> Feature on homepage</label></div>
          {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
          <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="button button-gold" disabled={saving}>{saving ? "Saving..." : product ? "Save changes" : "Add fragrance"}</button></div>
        </form>
      </motion.section>
    </motion.div>
  );
}