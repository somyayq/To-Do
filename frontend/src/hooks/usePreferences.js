import { useEffect, useSyncExternalStore } from "react";
import { preferenceStore } from "../lib/preferences";

export default function usePreferences() {
  const settings = useSyncExternalStore(
    preferenceStore.subscribe,
    preferenceStore.getSnapshot,
  );
  useEffect(() => {
    document.documentElement.dataset.animations = settings.animations
      ? "on"
      : "off";
    document.documentElement.style.setProperty(
      "--appearance-glass-opacity",
      settings.glassOpacity,
    );
    document.documentElement.style.setProperty(
      "--appearance-glass-blur",
      `${settings.glassBlur}px`,
    );
  }, [settings]);
  return [settings, preferenceStore.update];
}
