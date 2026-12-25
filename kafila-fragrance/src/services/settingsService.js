import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { getDatabase } from "../firebase/firestore";
import { defaultStoreSettings } from "../config/brand";

export const defaultSettings = defaultStoreSettings;

export function subscribeStoreSettings(callback, onError = console.error) {
  return onSnapshot(doc(getDatabase(), "settings", "store"), (snapshot) => {
    callback({ ...defaultSettings, ...(snapshot.exists() ? snapshot.data() : {}) });
  }, onError);
}

export function saveStoreSettings(settings) {
  return setDoc(doc(getDatabase(), "settings", "store"), {
    ...settings,
    deliveryCharge: Number(settings.deliveryCharge) || 0,
    freeDeliveryMinOrder: Number(settings.freeDeliveryMinOrder) || 0,
    taxPercent: Number(settings.taxPercent) || 0,
  }, { merge: true });
}