export function formatPKR(value = 0) {
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString("en-PK")}`;
}

export function formatCurrency(value = 0) {
  return formatPKR(value);
}

export function formatNumber(value = 0) {
  const amount = Number(value);
  return (Number.isFinite(amount) ? amount : 0).toLocaleString("en-PK");
}

export function formatCustomerCode(uid = "") {
  const clean = String(uid || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!clean) return "";
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return `KF-CUST-${hash.toString(36).toUpperCase().padStart(6, "0").slice(-6)}`;
}

export function generateOrderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `KF-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")}`;
}

export function normalizeWhatsAppNumber(phone = "") {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `92${digits.slice(1)}`;
  if (digits.startsWith("92")) return digits;
  return digits;
}

export function asDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = asDate(value);
  if (!date) return "Just now";
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
