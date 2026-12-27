import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { getDatabase } from "../firebase/firestore";
import { defaultStoreSettings } from "../config/brand";

export const defaultSettings = defaultStoreSettings;

export function subscribeStoreSettings(callback, onError = console.error) {
  try {
    return onSnapshot(doc(getDatabase(), "settings", "store"), (snapshot) => {
      callback({ ...defaultSettings, ...(snapshot.exists() ? snapshot.data() : {}) });
    }, (subscriptionError) => {
      if (subscriptionError?.code === "permission-denied" || /permission/i.test(subscriptionError?.message || "")) {
        callback({ ...defaultSettings });
        return;
      }
      onError(subscriptionError);
    });
  } catch (error) {
    callback({ ...defaultSettings });
    return () => {};
  }
}

export function saveStoreSettings(settings) {
  return setDoc(doc(getDatabase(), "settings", "store"), {
    ...settings,
    deliveryCharge: Number(settings.deliveryCharge) || 0,
    freeDeliveryMinOrder: Number(settings.freeDeliveryMinOrder) || 0,
    taxPercent: Number(settings.taxPercent) || 0,
  }, { merge: true });
}