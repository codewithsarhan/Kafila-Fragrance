const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function generateTrackingId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `KF-${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")}`;
}