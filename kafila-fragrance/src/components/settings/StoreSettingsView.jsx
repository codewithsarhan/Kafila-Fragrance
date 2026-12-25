import { useState } from "react";
import { ImagePlus, Save } from "lucide-react";
import { uploadCloudinaryImage } from "../../lib/cloudinary";
import { saveStore } from "../../lib/storeData";
import { brand } from "../../config/brand";

const brandColors = ["#2563EB", "#1D4ED8", "#14213D", "#16A34A", "#D97706", "#DC2626"];

export default function StoreSettingsView({ store }) {
  const [form, setForm] = useState({ ...store });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  async function upload(file) {
    if (!file) return;
    setMessage("");
    setUploading(true);
    try {
      const image = await uploadCloudinaryImage(file, { storeId: store.id });
      setForm((current) => ({ ...current, logoUrl: image.secureUrl, logoPublicId: image.publicId }));
    }
    catch (issue) { setMessage(issue.message); }
    finally { setUploading(false); }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await saveStore(store.id, {
        name: form.name.trim(), nameFont: form.nameFont, brandColor: form.brandColor,
        logoUrl: form.logoUrl || "", logoPublicId: form.logoPublicId || "", username: form.username.trim(), email: form.email.trim(),
        ownerName: form.ownerName.trim(), category: form.category, description: form.description.trim(),
        phone: form.phone.trim(), address: form.address.trim(), city: form.city.trim(),
        country: form.country.trim(), currency: form.currency,
      });
      setMessage("Store profile saved.");
    } catch (issue) { setMessage(issue.message); }
    finally { setBusy(false); }
  }

  return <section className="page-content settings-content"><div className="page-heading"><div><p className="eyebrow">YOUR BRAND</p><h1>Store settings</h1><p className="subtle">Update the details shown on your workspace and receipts.</p></div></div>
    <form className="panel settings-form form-stack" onSubmit={submit}>
      <div className="settings-title"><div><h2>Store profile</h2><p className="subtle">Changes are saved to your private store record.</p></div><div className="settings-logo">
        <label className="logo-change" htmlFor="settings-logo"><input id="settings-logo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files?.[0])} />{form.logoUrl ? <img src={form.logoUrl} alt="Current store logo" /> : <ImagePlus size={19} />}</label>
      </div></div>
      <label>Store name<input required maxLength="60" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <div className="form-two"><label>Name style<select value={form.nameFont || "sans"} onChange={(e) => setForm({ ...form, nameFont: e.target.value })}><option value="serif">Elegant serif</option><option value="sans">Modern sans</option><option value="caps">Letter-spaced capitals</option></select></label><fieldset className="brand-color-field"><legend>Brand color</legend><div className="color-row">{brandColors.map((color) => <button key={color} type="button" className={`color-dot ${form.brandColor === color ? "active" : ""}`} style={{ "--swatch": color }} aria-label={`Choose ${color}`} aria-pressed={form.brandColor === color} onClick={() => setForm({ ...form, brandColor: color })} />)}</div></fieldset></div>
      <div className="form-two"><label>Business category<input required value={form.category || ""} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label><label>Owner name<input value={form.ownerName || ""} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></label></div>
      <label>Business description<textarea rows="2" value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
      <div className="form-two"><label>Store username<input required value={form.username || ""} onChange={(e) => setForm({ ...form, username: e.target.value.replace(/\s+/g, "").toLowerCase() })} /></label><label>Business email<input type="email" required value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label></div>
      <label>Phone<input type="tel" value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
      <label>Business address<input value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
      <div className="form-two"><label>City<input value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label><label>Country<input value={form.country || ""} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label></div>
      <label>Business currency<select required value={form.currency || brand.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}><option value="USD">USD — US Dollar</option><option value="PKR">PKR — Pakistani Rupee</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — British Pound</option><option value="AED">AED — UAE Dirham</option><option value="INR">INR — Indian Rupee</option></select></label>
      {message && <p className={`notice ${message === "Store profile saved." ? "success" : "error"}`} role="status">{message}</p>}
      <div className="settings-footer"><small>Image uploads support JPG, PNG, and WebP up to 5 MB.</small><button className="button primary" disabled={busy || uploading} type="submit"><Save size={16} />{busy ? "Saving…" : "Save changes"}</button></div>
    </form>
  </section>;
}
