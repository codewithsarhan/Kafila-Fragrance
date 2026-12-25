export function getProductPricing(product, fallbackTaxPercent = 0) {
  const price = Math.max(0, Number(product.price) || 0);
  const discountType = ["percent", "fixed"].includes(product.discountType) ? product.discountType : "none";
  const discountValue = Math.max(0, Number(product.discountValue) || 0);
  const discountAmount = discountType === "percent"
    ? price * Math.min(discountValue, 100) / 100
    : discountType === "fixed" ? Math.min(price, discountValue) : 0;
  const unitPrice = Math.max(0, price - discountAmount);
  const taxPercent = Math.max(0, Number(product.taxPercent ?? fallbackTaxPercent) || 0);
  return { price, discountType, discountValue, discountAmount, unitPrice, taxPercent };
}

export function getCartTotals(items, deliveryCharge = 0, fallbackTaxPercent = 0) {
  const lines = items.map((item) => {
    const pricing = getProductPricing(item, fallbackTaxPercent);
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const lineSubtotal = pricing.unitPrice * quantity;
    const lineTax = lineSubtotal * pricing.taxPercent / 100;
    return { ...item, ...pricing, quantity, lineSubtotal, lineTax };
  });
  const subtotal = lines.reduce((sum, item) => sum + item.lineSubtotal, 0);
  const taxAmount = lines.reduce((sum, item) => sum + item.lineTax, 0);
  const delivery = Math.max(0, Number(deliveryCharge) || 0);
  return { lines, subtotal, taxAmount, deliveryCharge: delivery, total: subtotal + taxAmount + delivery };
}
