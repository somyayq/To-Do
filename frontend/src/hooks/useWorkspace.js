import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createWorkspaceStore } from "../lib/workspaceStore";
import { api } from "../lib/api";

export default function useWorkspace(agentId) {
  const store = useMemo(
    () => createWorkspaceStore({ agentId, storage: localStorage, client: api }),
    [agentId],
  );
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  useEffect(() => {
    if (!agentId) return;
    void store.sync();
    const interval = setInterval(() => {
      void store.sync();
    }, 30000);
    const onReturn = () => {
      if (!document.hidden) void store.sync();
    };
    window.addEventListener("online", store.setOnline);
    window.addEventListener("offline", store.setOnline);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", store.setOnline);
      window.removeEventListener("offline", store.setOnline);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [agentId, store]);
  return {
    ...snapshot,
    write: store.write,
    refresh: store.sync,
    resolve: store.resolve,
  };
}
