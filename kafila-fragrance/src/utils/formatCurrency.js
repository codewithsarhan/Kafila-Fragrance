export function formatCurrency(amount = 0) {
  const value = Number(amount);
  return `Rs. ${Number.isFinite(value) ? Math.round(value).toLocaleString("en-PK") : "0"}`;
}