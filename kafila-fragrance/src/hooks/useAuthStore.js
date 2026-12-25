import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import { auth, db, hasFirebaseConfig } from "../lib/firebase";

export default function useAuthStore() {
  const [user, setUser] = useState(null);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add VITE_FIREBASE_API_KEY to continue.");

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setStores([]);
      setLoading(Boolean(nextUser));
      setError("");
    }, (issue) => {
      setError(issue.message);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    const currentUser = auth?.currentUser;
    if (!user || !currentUser || currentUser.uid !== user.uid || !db) return undefined;
    let ownedStores = [];
    let linkedStoreRoles = [];
    let requestId = 0;
    let ownedReady = false;
    let membershipsReady = false;
    let ownedError = "";
    let membershipsError = "";
    const formatIssues = (list) => [...new Set(list.map((item) => String(item || "").trim()).filter(Boolean))].join(" ");
    const publish = async () => {
      if ((!ownedReady && !ownedError) || (!membershipsReady && !membershipsError)) return;
      const currentRequest = ++requestId;
      try {
        const linkedResults = await Promise.all(linkedStoreRoles.map(async ({ storeId, role }) => {
          try {
            const snapshot = await getDoc(doc(db, "stores", storeId));
            return { store: snapshot.exists() ? { id: snapshot.id, ...snapshot.data(), storeRole: role } : null };
          } catch (issue) {
            return { error: `Linked workspace ${storeId}: ${issue.message}` };
          }
        }));
        if (currentRequest !== requestId) return;
        const entries = [
          ...(ownedReady ? ownedStores.map((entry) => ({ ...entry, storeRole: "Owner" })) : []),
          ...linkedResults.map((result) => result.store).filter(Boolean),
        ];
        const uniqueEntries = [...new Map(entries.map((entry) => [entry.id, entry])).values()];
        const preferred = localStorage.getItem(`kafila-store-${user.uid}`);
        uniqueEntries.sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred));
        setStores(uniqueEntries);
        setLoading(false);
        const issues = [ownedError, membershipsError, ...linkedResults.map((result) => result.error)];
        setError(formatIssues(issues));
      } catch (issue) {
        if (currentRequest === requestId) {
          setLoading(false);
          setError(`Could not resolve linked business workspaces: ${issue.message}`);
        }
      }
    };
    const stopOwned = onSnapshot(query(collection(db, "stores"), where("ownerUid", "==", user.uid)), (snapshot) => {
      ownedStores = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
      ownedError = "";
      ownedReady = true;
      publish();
    }, (issue) => {
      ownedError = `Owner workspace query: ${issue.message}`;
      setLoading(false);
      setError(formatIssues([ownedError, membershipsError]));
      publish();
    });
    const stopMemberships = onSnapshot(collection(db, "users", currentUser.uid, "storeMemberships"), (snapshot) => {
      linkedStoreRoles = snapshot.docs.filter((entry) => entry.data().active).map((entry) => ({ storeId: entry.id, role: entry.data().role }));
      membershipsError = "";
      membershipsReady = true;
      publish();
    }, (issue) => {
      membershipsError = `Membership index query: ${issue.message}`;
      setLoading(false);
      setError(formatIssues([ownedError, membershipsError]));
      publish();
    });
    return () => { stopOwned(); stopMemberships(); };
  }, [user]);

  return { user, stores, loading, error };
}
