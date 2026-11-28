import { readProfile } from "./profilePreferences.js";

export const appearanceKeys = ["animations", "weatherIntensity", "glassOpacity", "glassBlur"];

export function preferenceTokenKey(accountId) {
  return `task-os.preference-session.${accountId}`;
}

function read(storage, key) {
  try {
    return JSON.parse(storage.getItem(key)) || {};
  } catch {
    return {};
  }
}

export function createAccountPreferenceStore({ accountId, storage, client, token, online }) {
  const key = `task-os.account-preferences.${accountId}`;
  const cache = read(storage, key);
  const legacyProfile = readProfile(`task-os.profile.${accountId}`, storage) ?? {};
  const deviceAppearance = {
    ...read(storage, "task-os.appearance"),
    ...read(storage, `task-os.appearance.${accountId}`),
  };
  const appearance = Object.fromEntries(
    appearanceKeys.filter((name) => Object.hasOwn(deviceAppearance, name))
      .map((name) => [name, deviceAppearance[name]]),
  );
  let guideSeen = false;
  try {
    guideSeen = Boolean(storage.getItem(`task-os.workspace-tour.${accountId}`)) ||
      Object.keys(legacyProfile).length > 0;
  } catch {
    // Storage can be unavailable in privacy mode.
  }
  const legacy = { ...legacyProfile, ...appearance, ...(guideSeen ? { guideSeen } : {}) };
  const listeners = new Set();
  let pending = { ...cache.pending };
  delete pending.focusSound;
  let snapshot = {
    values: { ...legacy, ...cache.values, ...pending },
    loaded: !token || !online(),
    status: token ? (online() ? "syncing" : "offline") : "local",
    savedLocally: true,
  };
  let syncing;

  function publish(change) {
    snapshot = { ...snapshot, ...change };
    for (const listener of listeners) listener();
  }
  function save(values) {
    let savedLocally = true;
    try {
      storage.setItem(key, JSON.stringify({ values, pending }));
    } catch {
      savedLocally = false;
    }
    publish({ values, savedLocally });
  }

  async function sync() {
    if (!token || syncing) return;
    if (!online()) {
      publish({ loaded: true, status: "offline" });
      return;
    }
    const headers = { Authorization: `Bearer ${token}` };
    syncing = (async () => {
      publish({ status: "syncing" });
      const { data: remote } = await client.get("/preferences", { headers });
      for (const [name, value] of Object.entries(legacy))
        if (!Object.hasOwn(remote, name) && !Object.hasOwn(pending, name))
          pending = { ...pending, [name]: value };
      save({ ...remote, ...pending });
      while (Object.keys(pending).length) {
        const submitted = pending;
        const { data } = await client.patch("/preferences", submitted, { headers });
        pending = Object.fromEntries(Object.entries(pending)
          .filter(([name, value]) => !Object.hasOwn(submitted, name) || submitted[name] !== value));
        save({ ...data, ...pending });
      }
      publish({ status: "synced" });
    })();
    try {
      await syncing;
    } catch (error) {
      const status = error.response?.status;
      publish({ status: status === 401 ? "sign-in" : "offline" });
    } finally {
      syncing = null;
      publish({ loaded: true });
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    update(change) {
      pending = { ...pending, ...change };
      save({ ...snapshot.values, ...change });
      void sync();
    },
    sync,
  };
}
