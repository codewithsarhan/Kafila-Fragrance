import { CheckCircle2 } from "lucide-react";

export default function Step4Review({ value, onBack, onCreate, busy, error }) {
  const rows = [
    ["Business name", value.name],
    ["Category", value.category],
    ["Description", value.description || "Not provided"],
    ["Owner", value.ownerName],
    ["Username", value.username],
    ["Business email", value.email],
    ["Phone number", value.phone],
    ["Address", [value.address, value.city, value.country].filter(Boolean).join(", ")],
    ["Currency", value.currency],
    ["Logo", value.logoUrl ? "Uploaded" : "Not added"],
  ];
  return <section className="wizard-card form-stack">
    <div><p className="eyebrow">STEP 4 OF 4 · REVIEW AND CREATE</p><h2>Review your business.</h2><p className="subtle">Confirm these details before creating your private workspace.</p></div>
    <div className="onboarding-review" style={{ "--brand": value.brandColor }}>
      {value.logoUrl && <img src={value.logoUrl} alt="Business logo" loading="lazy" />}
      <strong className={`store-name-${value.nameFont}`}>{value.name}</strong>
      <span>{value.category}</span>
    </div>
    <dl className="review-list">{rows.map(([label, content]) => <div key={label}><dt>{label}</dt><dd>{content}</dd></div>)}</dl>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="wizard-actions"><button className="button secondary" type="button" onClick={onBack} disabled={busy}>Back</button><button className="button primary" type="button" onClick={onCreate} disabled={busy}><CheckCircle2 size={16} />{busy ? "Creating workspace…" : "Create business workspace"}</button></div>
  </section>;
}
