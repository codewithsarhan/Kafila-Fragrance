import { createContext, useContext, useEffect, useState } from "react";
import { hasFirebaseConfig } from "../config/env";
import { defaultStoreSettings } from "../config/brand";

const StoreSettingsContext = createContext(null);

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaultStoreSettings);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    let active = true;
    let unsubscribe;
    import("../services/settingsService").then(({ subscribeStoreSettings }) => {
      if (active) {
         unsubscribe = subscribeStoreSettings((nextSettings) => {
           setSettings(nextSettings);
           setError("");
           setLoading(false);
         }, (subscriptionError) => {
           setSettings(defaultStoreSettings);
           setError("");
           setLoading(false);
         });
      }
    }).catch((settingsError) => {
      if (active) {
        setError(settingsError.message);
        setLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return (
    <StoreSettingsContext.Provider value={{ settings, loading, error }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStoreSettings() {
  const value = useContext(StoreSettingsContext);
  if (!value) throw new Error("useStoreSettings must be used within StoreSettingsProvider.");
  return value;
}