import { useState } from "react";
import { createStore } from "../../lib/storeData";
import { brand } from "../../config/brand";
import Step1Identity from "./Step1Identity";
import Step2ProfileLogo from "./Step2ProfileLogo";
import Step3BusinessInfo from "./Step3BusinessInfo";
import Step4Review from "./Step4Review";

const initial = { name: "", category: "", description: "", nameFont: "sans", brandColor: "#2563EB", logoUrl: "", logoPublicId: "", ownerName: "", username: "", email: "", phone: "", address: "", city: "", country: "", currency: brand.currency };

export default function StoreWizard({ user, onCancel, onComplete }) {
  const [step, setStep] = useState(1);
  const [value, setValue] = useState({ ...initial, ownerName: user?.displayName || "", email: user?.email || "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function finish() {
    setError("");
    setBusy(true);
    try {
      const storeId = await createStore(user.uid, value);
      localStorage.setItem(`kafila-store-${user.uid}`, storeId);
      onComplete?.(storeId);
    } catch (issue) {
      setError(issue.code === "permission-denied"
        ? "Firebase denied business setup. Deploy the Firestore rules for this Firebase project, then try again."
        : issue.message);
    }
    finally { setBusy(false); }
  }
  return <main className="wizard-page"><div className="wizard-brand"><span className="brand-mark">{brand.name.slice(0, 1).toUpperCase()}</span><span><strong>{brand.name.toUpperCase()}</strong><small>BUSINESS PLATFORM</small></span>{onCancel && <button className="button secondary small" type="button" onClick={onCancel}>Cancel</button>}</div>
    <div className="wizard-progress">{[1, 2, 3, 4].map((item) => <span className={step >= item ? "active" : ""} key={item} />)}</div>
    {step === 1 && <Step1Identity value={value} onChange={setValue} onNext={() => { setError(""); setStep(2); }} />}
    {step === 2 && <Step2ProfileLogo value={value} onChange={setValue} ownerId={user.uid} onBack={() => setStep(1)} onNext={() => setStep(3)} />}
    {step === 3 && <Step3BusinessInfo value={value} onChange={setValue} onBack={() => setStep(2)} onNext={() => { setError(""); setStep(4); }} />}
    {step === 4 && <Step4Review value={value} onBack={() => setStep(3)} onCreate={finish} busy={busy} error={error} />}
  </main>;
}
