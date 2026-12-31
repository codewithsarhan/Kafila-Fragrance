import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Check, Copy, Package, Save } from "lucide-react";
import Loader from "../../components/common/Loader";
import { useAuth } from "../../context/AuthContext";
import { ensureUserProfile, getUserProfile } from "../../lib/storefrontData";
import { formatCustomerCode } from "../../lib/format";
import { useToast } from "../../components/common/Toast";

export default function CustomerAccount() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: "", phone: "", city: "", address: "" });
  const [customerCode, setCustomerCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const fallbackCode = formatCustomerCode(user.uid);
    getUserProfile(user.uid)
      .then((profile) => {
        if (!active) return;
        setCustomerCode(profile?.customerCode || fallbackCode);
        setForm({
          name: profile?.name || user.displayName || "",
          phone: profile?.phone || "",
          city: profile?.city || "",
          address: profile?.address || "",
        });
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => { active = false; };
  }, [user]);

  if (authLoading) return <Loader label="Checking your account…" />;
  if (!user) return <Navigate to="/auth?next=/account" replace />;
  const displayCode = customerCode || formatCustomerCode(user.uid);

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await ensureUserProfile(user, form);
      if (updated?.customerCode) setCustomerCode(updated.customerCode);
      toast("Account details saved.");
    } catch (err) {
      toast(err.message || "Could not save profile.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(displayCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Select and copy your Customer ID manually.", "error");
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Customer Profile</p>
          <h1 className="mt-1 font-serif-luxury text-4xl font-semibold text-[#F7F4EE]">My Account</h1>
        </div>
        <Link to="/orders" className="btn-outline-luxury">
          <Package className="h-4 w-4" /> My Orders
        </Link>
      </div>

      <div className="gold-card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A8A29A]">Your Unique Customer ID</p>
          <p className="mt-1 font-mono text-lg font-bold tracking-wider text-[#DFBC68]">{displayCode}</p>
          <p className="mt-1 text-xs text-[#6B665F]">{user.email}</p>
        </div>
        <button type="button" onClick={copyCode} className="btn-outline-luxury px-4 py-2 text-xs">
          {copied ? <><Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!</> : <><Copy className="h-3.5 w-3.5" /> Copy ID</>}
        </button>
      </div>

      {loading ? (
        <Loader label="Loading profile…" />
      ) : (
        <form onSubmit={handleSave} className="gold-card space-y-4 p-6">
          <h2 className="font-serif-luxury text-xl font-semibold text-[#F7F4EE]">Saved Delivery Details</h2>
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Full Name</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="luxury-input" />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Phone Number</span>
            <input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XXXXXXXXX" className="luxury-input" />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>City</span>
            <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Lahore, Karachi, Islamabad" className="luxury-input" />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Full Delivery Address</span>
            <textarea required rows={3} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="House, street, sector / area" className="luxury-input" />
          </label>
          <button type="submit" disabled={saving} className="btn-gold">
            <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Details"}
          </button>
        </form>
      )}
    </div>
  );
}
