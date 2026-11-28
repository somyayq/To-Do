const defaults = {
  animations: true,
  weatherIntensity: 1,
  glassOpacity: 0.22,
  glassBlur: 8,
  notifications: false,
};
let current;
let currentKey;
const listeners = new Set();
const legacyKey = "task-os.appearance";
function appearanceKey() {
  const account = localStorage.getItem("agent_id");
  return account ? `${legacyKey}.${account}` : legacyKey;
}
function read(key) {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(legacyKey) ?? "{}"),
    };
  } catch {
    return defaults;
  }
}
export const preferenceStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  getSnapshot() {
    const key = appearanceKey();
    if (!current || currentKey !== key) {
      currentKey = key;
      current = read(key);
    }
    return current;
  },
  update(change) {
    const next = { ...preferenceStore.getSnapshot(), ...change };
    localStorage.setItem(currentKey, JSON.stringify(next));
    current = next;
    listeners.forEach((fn) => fn());
  },
};
if (typeof window !== "undefined")
  window.addEventListener("storage", (event) => {
    if (event.key === appearanceKey()) {
      currentKey = event.key;
      current = read(currentKey);
      listeners.forEach((fn) => fn());
    }
  });
