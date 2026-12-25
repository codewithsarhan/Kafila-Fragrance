export function roundMoney(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Math.sign(amount) * Number.EPSILON) * 100) / 100;
}

export function multiplyMoney(unitPrice, quantity) {
  return roundMoney(roundMoney(unitPrice) * Number(quantity));
}

export function sumMoney(values) {
  return roundMoney(values.reduce((sum, value) => sum + roundMoney(value), 0));
}

export function formatPKR(value) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(value));
}

export function formatCurrency(value, currency = "USD") {
  const normalizedCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "USD";
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: normalizedCurrency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(value));
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(Number(value) || 0);
}

export function formatCompactNumber(value) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 }).format(Number(value) || 0);
}

export function asDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = asDate(value);
  return date ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date) : "Just now";
}

export function formatCustomerCode(seed = "") {
  const clean = String(seed || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!clean) return "";
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return `KF-CUST-${hash.toString(36).toUpperCase().padStart(6, "0").slice(-6)}`;
}
