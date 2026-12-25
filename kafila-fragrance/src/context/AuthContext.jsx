import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { hasFirebaseConfig } from "../config/env";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    let active = true;
    let unsubscribe;
    import("../firebase/auth").then(({ observeAuth }) => {
      if (!active) return;
      unsubscribe = observeAuth((nextUser) => {
        setUser(nextUser);
        setLoading(false);
      });
    }).catch((authError) => {
      if (!active) return;
      setError(authError.message);
      setLoading(false);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const value = useMemo(() => ({ user, loading, error }), [user, loading, error]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider.");
  return value;
}