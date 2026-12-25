import { useEffect, useState } from "react";
import { defaultSettings, saveStoreSettings, subscribeStoreSettings } from "../../services/settingsService";

const providers = ["JazzCash", "EasyPaisa", "Bank Transfer"];

export default function StoreSettings() {
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => subscribeStoreSettings((value) => { setSettings(value); setLoading(false); }, (subscriptionError) => { setError(subscriptionError.message); setLoading(false); }), []);

  function update(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function updateMethod(index, key, value) {
    update("onlineMethods", settings.onlineMethods.map((method, methodIndex) => methodIndex === index ? { ...method, [key]: value } : method));
  }

  function addMethod() {
    const next = providers.find((label) => !settings.onlineMethods.some((method) => method.label === label));
    if (!next) return;
    update("onlineMethods", [...settings.onlineMethods, { label: next, accountTitle: "", accountNumber: "", bankName: "", enabled: true }]);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await saveStoreSettings(settings);
      setSuccess("Store settings saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="admin-page"><p>Loading store settings...</p></div>;

  return (
    <div className="admin-page"><div className="admin-page-heading"><div><p className="eyebrow">THE WAY YOU DO BUSINESS</p><h1>Store settings</h1><p>Pricing rules and payment options for your customers.</p></div></div>
      <form className="settings-form" onSubmit={submit}>
        <section className="settings-card"><div className="settings-section-head"><span>01</span><div><h2>Delivery & tax</h2><p>These values are used to calculate every checkout total.</p></div></div><div className="form-grid"><label className="field-label">Delivery charge (PKR)<input type="number" min="0" step="1" value={settings.deliveryCharge} onChange={(event) => update("deliveryCharge", event.target.value)} /></label><label className="field-label">Free delivery from (PKR)<input type="number" min="0" step="1" value={settings.freeDeliveryMinOrder} onChange={(event) => update("freeDeliveryMinOrder", event.target.value)} /><small>Set to 0 to disable free delivery.</small></label><label className="field-label">Tax rate (%)<input type="number" min="0" step="0.01" value={settings.taxPercent} onChange={(event) => update("taxPercent", event.target.value)} /></label></div></section>
        <section className="settings-card"><div className="settings-section-head"><span>02</span><div><h2>Payment options</h2><p>Choose the payment methods available at checkout.</p></div></div><div className="setting-switch"><span><b>Cash on delivery</b><small>Let customers pay when their order arrives.</small></span><label className="switch"><input type="checkbox" checked={settings.codEnabled} onChange={(event) => update("codEnabled", event.target.checked)} /><span /></label></div><div className="setting-switch"><span><b>Online payment</b><small>Collect payment via the account details below.</small></span><label className="switch"><input type="checkbox" checked={settings.onlinePaymentEnabled} onChange={(event) => update("onlinePaymentEnabled", event.target.checked)} /><span /></label></div>
          <div className="payment-methods-head"><div><h3>Online accounts</h3><p>Account details are shown to customers during checkout.</p></div>{settings.onlineMethods.length < providers.length && <button className="button button-outline" type="button" onClick={addMethod}>＋ Add account</button>}</div>
          <div className="payment-method-editor-list">{settings.onlineMethods.map((method, index) => <div className="payment-method-editor" key={`${method.label}-${index}`}><div className="payment-method-title"><strong>{method.label}</strong><label className="switch"><input type="checkbox" checked={method.enabled} onChange={(event) => updateMethod(index, "enabled", event.target.checked)} /><span /></label><button type="button" className="danger-text" onClick={() => update("onlineMethods", settings.onlineMethods.filter((_, methodIndex) => methodIndex !== index))}>Remove</button></div><div className="form-grid"><label className="field-label">Account title<input value={method.accountTitle} onChange={(event) => updateMethod(index, "accountTitle", event.target.value)} /></label><label className="field-label">{method.label === "Bank Transfer" ? "Account / IBAN" : "Account number"}<input value={method.accountNumber} onChange={(event) => updateMethod(index, "accountNumber", event.target.value)} /></label>{method.label === "Bank Transfer" && <label className="field-label">Bank name<input value={method.bankName} onChange={(event) => updateMethod(index, "bankName", event.target.value)} /></label>}</div></div>)}</div>
        </section>
        {error && <p className="inline-notice error-notice" role="alert">{error}</p>}{success && <p className="inline-notice success-notice" role="status">{success}</p>}
        <button className="button button-gold" disabled={saving}>{saving ? "Saving settings..." : "Save settings"} <span>→</span></button>
      </form>
    </div>
  );
}