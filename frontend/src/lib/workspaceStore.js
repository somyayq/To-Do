// One durable record per account contains both tasks and their pending writes.
// PUT requests use stable IDs and operation IDs, so retries cannot duplicate tasks.
export function createWorkspaceStore({
  agentId,
  storage,
  client,
  online = () => navigator.onLine,
}) {
  const key = `task-os.workspace.${agentId}`;
  let saved;
  try {
    saved = JSON.parse(storage.getItem(key) || "null");
  } catch {
    /* Start without a damaged cache. */
  }
  let snapshot = {
    tasks: saved?.tasks || [],
    pending: saved?.pending || {},
    conflicts: {},
    syncing: false,
    loaded: Boolean(saved),
    error: "",
    online: online(),
  };
  const listeners = new Set();
  let syncing;
  let disposed = false;
  const publish = (change) => {
    snapshot = { ...snapshot, ...change };
    if (!disposed) listeners.forEach((fn) => fn());
  };
  function persist(change) {
    const next = { ...snapshot, ...change };
    // Throw before changing visible state when the browser cannot save the draft.
    storage.setItem(
      key,
      JSON.stringify({ tasks: next.tasks, pending: next.pending }),
    );
    publish(change);
  }
  function write(items) {
    const tasks = [...snapshot.tasks];
    const pending = { ...snapshot.pending };
    for (const task of items) {
      const index = tasks.findIndex((item) => item._id === task._id);
      const previous = index >= 0 ? tasks[index] : null;
      if (index < 0) tasks.unshift(task);
      else tasks[index] = task;
      pending[task._id] = {
        task,
        operationId: crypto.randomUUID(),
        baseRevision:
          pending[task._id]?.baseRevision ??
          task.revision ??
          previous?.revision ??
          0,
      };
    }
    persist({ tasks, pending, error: "" });
    void sync();
  }
  async function sync() {
    if (syncing) return syncing;
    if (!online()) {
      publish({ online: false, loaded: true });
      return;
    }
    syncing = (async () => {
      publish({ syncing: true, online: true, error: "" });
      try {
        for (const id of Object.keys(snapshot.pending)) {
          const operation = snapshot.pending[id];
          if (!operation || snapshot.conflicts[id]) continue;
          try {
            const { data } = await client.put(`/operations/${id}`, {
              ...operation.task,
              agent_id: agentId,
              base_revision: operation.baseRevision,
              operation_id: operation.operationId,
            });
            const pending = { ...snapshot.pending };
            let tasks = snapshot.tasks;
            if (pending[id]?.operationId === operation.operationId) {
              delete pending[id];
              tasks = tasks.map((task) => (task._id === id ? data : task));
            } else if (pending[id]) {
              pending[id] = { ...pending[id], baseRevision: data.revision };
            }
            persist({ tasks, pending });
          } catch (error) {
            if (error.response?.status === 409 && error.response.data.task) {
              publish({
                conflicts: {
                  ...snapshot.conflicts,
                  [id]: error.response.data.task,
                },
                error:
                  "A task changed elsewhere. Choose which version to keep.",
              });
              continue;
            }
            throw error;
          }
        }
        const { data } = await client.get(`/operations/${agentId}`, {
          params: { includeDeleted: true },
        });
        const remote = new Map(data.map((task) => [task._id, task]));
        for (const [id, operation] of Object.entries(snapshot.pending))
          remote.set(id, operation.task);
        persist({ tasks: [...remote.values()], loaded: true });
      } catch (error) {
        publish({
          loaded: true,
          online: online(),
          error: error.response
            ? error.response.status === 404
              ? "Task syncing needs the updated backend. Your changes are saved on this device."
              : "The server rejected a change. Your local edits are kept; retry when ready."
            : "Connection unavailable. Your tasks and pending changes are saved on this device.",
        });
      } finally {
        publish({ syncing: false });
      }
    })();
    await syncing;
    syncing = null;
    if (
      !snapshot.error &&
      online() &&
      Object.keys(snapshot.pending).some((id) => !snapshot.conflicts[id])
    ) {
      queueMicrotask(() => {
        void sync();
      });
    }
  }
  function resolve(id, keepLocal) {
    const remote = snapshot.conflicts[id];
    if (!remote) return;
    const conflicts = { ...snapshot.conflicts };
    delete conflicts[id];
    const pending = { ...snapshot.pending };
    let tasks = snapshot.tasks;
    if (keepLocal)
      pending[id] = {
        ...pending[id],
        baseRevision: remote.revision,
        operationId: crypto.randomUUID(),
      };
    else {
      delete pending[id];
      tasks = tasks.map((task) => (task._id === id ? remote : task));
    }
    persist({ tasks, pending, conflicts, error: "" });
    void sync();
  }
  return {
    getSnapshot: () => snapshot,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    write,
    sync,
    resolve,
    setOnline: () => {
      publish({ online: online() });
      if (online()) void sync();
    },
    dispose: () => {
      disposed = true;
      listeners.clear();
    },
  };
}
