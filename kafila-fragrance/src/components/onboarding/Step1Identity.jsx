const colors = ["#2563EB", "#1D4ED8", "#14213D", "#16A34A", "#D97706", "#DC2626"];

export default function Step1Identity({ value, onChange, onNext }) {
  return <form className="wizard-card form-stack" onSubmit={(event) => { event.preventDefault(); onNext(); }}>
    <div><p className="eyebrow">STEP 1 OF 4 · BUSINESS IDENTITY</p><h2>Tell us about your business.</h2><p className="subtle">Create a workspace that fits the way your team works.</p></div>
    <label>Business name<input required autoFocus maxLength="80" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="Your business name" /></label>
    <div className="form-two"><label>Business category<select required value={value.category} onChange={(e) => onChange({ ...value, category: e.target.value })}><option value="">Select a category</option><option value="Wholesale">Wholesale</option><option value="Retail">Retail</option><option value="Distribution">Distribution</option><option value="Trading">Trading</option><option value="Manufacturing">Manufacturing</option><option value="Other">Other</option></select></label><label>Business description <span className="subtle">(optional)</span><input maxLength="240" value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} placeholder="What does your business do?" /></label></div>
    <div className="form-two">
      <label>Name style<select value={value.nameFont} onChange={(e) => onChange({ ...value, nameFont: e.target.value })}><option value="serif">Elegant serif</option><option value="sans">Modern sans</option><option value="caps">Letter-spaced capitals</option></select></label>
      <label>Brand color<div className="color-row">{colors.map((color) => <button key={color} type="button" className={`color-dot ${value.brandColor === color ? "active" : ""}`} style={{ "--swatch": color }} aria-label={`Choose ${color}`} aria-pressed={value.brandColor === color} onClick={() => onChange({ ...value, brandColor: color })} />)}</div></label>
    </div>
    <div className="brand-preview" style={{ "--brand": value.brandColor }}><span>BUSINESS BRAND PREVIEW</span><strong className={`store-name-${value.nameFont}`}>{value.name || "Your business name"}</strong><small>{value.category || "BUSINESS WORKSPACE"}</small></div>
    <button className="button primary full" type="submit">Continue <span>→</span></button>
  </form>;
}
