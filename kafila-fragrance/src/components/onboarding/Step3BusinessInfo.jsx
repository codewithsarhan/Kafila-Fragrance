export default function Step3BusinessInfo({ value, onChange, onBack, onNext }) {
  return <form className="wizard-card form-stack" onSubmit={(event) => { event.preventDefault(); onNext(); }}>
    <div><p className="eyebrow">STEP 3 OF 4 · BUSINESS INFORMATION</p><h2>Set up your business profile.</h2><p className="subtle">These details help your team and appear on business documents.</p></div>
    <label>Owner name<input required autoComplete="name" value={value.ownerName} onChange={(event) => onChange({ ...value, ownerName: event.target.value })} placeholder="Full name" /></label>
    <div className="form-two">
      <label>Username<input required autoComplete="username" value={value.username} onChange={(event) => onChange({ ...value, username: event.target.value.replace(/\s+/g, "").toLowerCase() })} placeholder="businessname" /></label>
      <label>Business email<input type="email" required autoComplete="email" value={value.email} onChange={(event) => onChange({ ...value, email: event.target.value })} placeholder="hello@business.com" /></label>
    </div>
    <label>Phone number<input type="tel" required autoComplete="tel" value={value.phone} onChange={(event) => onChange({ ...value, phone: event.target.value })} placeholder="+1 555 000 0000" /></label>
    <label>Business address<input required autoComplete="street-address" value={value.address} onChange={(event) => onChange({ ...value, address: event.target.value })} placeholder="Street address" /></label>
    <div className="form-two">
      <label>City<input required autoComplete="address-level2" value={value.city} onChange={(event) => onChange({ ...value, city: event.target.value })} /></label>
      <label>Country<input required autoComplete="country-name" value={value.country} onChange={(event) => onChange({ ...value, country: event.target.value })} /></label>
    </div>
    <label>Business currency<select required value={value.currency} onChange={(event) => onChange({ ...value, currency: event.target.value })}><option value="USD">USD — US Dollar</option><option value="PKR">PKR — Pakistani Rupee</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — British Pound</option><option value="AED">AED — UAE Dirham</option><option value="INR">INR — Indian Rupee</option></select></label>
    <div className="wizard-actions"><button className="button secondary" type="button" onClick={onBack}>Back</button><button className="button primary" type="submit">Review business <span>→</span></button></div>
  </form>;
}
