export const brand = {
  name: "Kafila Fragrance",
  tagline: "Two moods. One unmistakable signature.",
  email: "kafilastore6@gmail.com",
  phone: "03138942294",
  whatsapp: "923138942294",
  currency: "PKR",
};

export const defaultPaymentMethods = {
  cod: {
    enabled: true,
    label: "Cash on Delivery (COD)",
    description: "Pay in cash when your fragrance arrives at your doorstep.",
  },
  easypaisa: {
    enabled: false,
    label: "Easypaisa",
    accountTitle: "",
    accountNumber: "",
    whatsappNumber: "03138942294",
  },
  jazzcash: {
    enabled: false,
    label: "JazzCash",
    accountTitle: "",
    accountNumber: "",
    whatsappNumber: "03138942294",
  },
  bank: {
    enabled: false,
    label: "Bank Transfer",
    bankName: "",
    accountTitle: "",
    accountNumber: "",
    whatsappNumber: "03138942294",
  },
};

export const defaultStoreSettings = {
  storeName: brand.name,
  tagline: brand.tagline,
  defaultEta: "2–4 working days",
  whatsappNumber: brand.phone,
  deliveryCharge: 0,
  freeDeliveryMinOrder: 0,
  paymentMethods: defaultPaymentMethods,
};

export function normalizeStoreSettings(data = {}) {
  const incomingMethods = data.paymentMethods || {};
  return {
    ...defaultStoreSettings,
    ...data,
    deliveryCharge: Math.max(0, Number(data.deliveryCharge) || 0),
    freeDeliveryMinOrder: Math.max(0, Number(data.freeDeliveryMinOrder) || 0),
    paymentMethods: {
      cod: { ...defaultPaymentMethods.cod, ...(incomingMethods.cod || {}) },
      easypaisa: { ...defaultPaymentMethods.easypaisa, ...(incomingMethods.easypaisa || {}) },
      jazzcash: { ...defaultPaymentMethods.jazzcash, ...(incomingMethods.jazzcash || {}) },
      bank: { ...defaultPaymentMethods.bank, ...(incomingMethods.bank || {}) },
    },
  };
}
