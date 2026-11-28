import { useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "../lib/api";
import { createAccountPreferenceStore, preferenceTokenKey } from "../lib/accountPreferenceStore";

export default function useAccountPreferences(accountId) {
  const store = useMemo(() => createAccountPreferenceStore({
    accountId,
    storage: localStorage,
    client: api,
    token: localStorage.getItem(preferenceTokenKey(accountId)),
    online: () => navigator.onLine,
  }), [accountId]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  useEffect(() => {
    if (!accountId) return;
    const refresh = () => { void store.sync(); };
    refresh();
    const interval = setInterval(refresh, 30000);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [accountId, store]);
  return { ...snapshot, update: store.update };
}
