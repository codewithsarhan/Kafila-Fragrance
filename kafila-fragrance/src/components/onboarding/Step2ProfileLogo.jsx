import { useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { uploadCloudinaryImage } from "../../lib/cloudinary";

export default function Step2ProfileLogo({ value, onChange, ownerId, onBack, onNext }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file) {
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const image = await uploadCloudinaryImage(file, { ownerId });
      onChange({ ...value, logoUrl: image.secureUrl, logoPublicId: image.publicId });
    } catch (issue) { setError(issue.message); }
    finally { setUploading(false); }
  }

  return <form className="wizard-card form-stack" onSubmit={(event) => { event.preventDefault(); onNext(); }}>
    <div><p className="eyebrow">STEP 2 OF 4 · BUSINESS LOGO</p><h2>Add your business logo.</h2><p className="subtle">A logo is optional. You can add or replace it later in settings.</p></div>
    <button type="button" className="logo-drop" onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files[0]); }}>
      {value.logoUrl ? <img src={value.logoUrl} alt="Business logo preview" loading="lazy" /> : <><ImagePlus size={25} /><span>Drag and drop a logo or select a file</span><small>JPG, PNG, or WebP, up to 5 MB</small></>}
    </button>
    <input ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => upload(event.target.files?.[0])} />
    {uploading && <div className="upload-progress" role="status"><span>Uploading image…</span><progress /></div>}
    {value.logoUrl && !uploading && <div className="wizard-actions"><button className="button secondary" type="button" onClick={() => inputRef.current?.click()}><Upload size={15} /> Replace logo</button><button className="button secondary" type="button" onClick={() => onChange({ ...value, logoUrl: "", logoPublicId: "" })}><Trash2 size={15} /> Remove logo</button></div>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="wizard-actions"><button className="button secondary" type="button" onClick={onBack}>Back</button><button className="button primary" disabled={uploading} type="submit">Continue <span>→</span></button></div>
  </form>;
}
