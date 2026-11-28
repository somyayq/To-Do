const defaults = {
  animations: true,
  weatherIntensity: 1,
  glassOpacity: 0.22,
  glassBlur: 8,
  notifications: false,
};
let current;
const listeners = new Set();
function read() {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("task-os.appearance") || "{}"),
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
    return (current ??= read());
  },
  update(change) {
    const next = { ...preferenceStore.getSnapshot(), ...change };
    localStorage.setItem("task-os.appearance", JSON.stringify(next));
    current = next;
    listeners.forEach((fn) => fn());
  },
};
if (typeof window !== "undefined")
  window.addEventListener("storage", (event) => {
    if (event.key === "task-os.appearance") {
      current = read();
      listeners.forEach((fn) => fn());
    }
  });
