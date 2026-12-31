import { createContext, useContext, useEffect, useState } from "react";
import { hasFirebaseConfig } from "../config/env";
import { defaultStoreSettings } from "../config/brand";
import { subscribeSettings } from "../lib/storefrontData";

const StoreSettingsContext = createContext(null);

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaultStoreSettings);
  const [loading, setLoading] = useState(hasFirebaseConfig);

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    return subscribeSettings(
      (nextSettings) => {
        setSettings(nextSettings);
        setLoading(false);
      },
      () => {
        setSettings(defaultStoreSettings);
        setLoading(false);
      },
    );
  }, []);

  return (
    <StoreSettingsContext.Provider value={{ settings, loading }}>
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
