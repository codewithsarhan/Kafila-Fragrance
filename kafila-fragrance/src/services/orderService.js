const unavailableMessage = "Customer storefront orders are not available in the wholesale workspace.";

function unavailable() {
  return new Error(unavailableMessage);
}

function reportUnavailable(onError = console.error) {
  onError(unavailable());
  return () => {};
}

export function createOrder() {
  throw unavailable();
}

export function subscribeOrders(_callback, onError) {
  return reportUnavailable(onError);
}

export function subscribeCustomerOrders(_uid, _callback, onError) {
  return reportUnavailable(onError);
}

export function subscribePendingOrders(_callback, onError) {
  return reportUnavailable(onError);
}

export async function syncOrderStatus() {
  throw unavailable();
}

export async function getTracking() {
  throw unavailable();
}
