import { useEffect } from "react";
import usePreferences from "../../hooks/usePreferences";

// Move light across the surface without moving the element or its controls.
export default function useGlassReflection(ref, selector = "") {
  const [preferences] = usePreferences();
  useEffect(() => {
    if (!preferences.animations) return;
    const element = ref.current;
    const motion = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let frame = 0;
    let x = 0.5;
    let y = 0.5;
    let surface = null;

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      surface?.removeAttribute("data-active");
      surface = null;
    }

    function move(event) {
      if (!motion.matches || event.pointerType !== "mouse") return;
      const target = selector ? event.target.closest(selector) : element;
      if (!target || !element.contains(target) || target.disabled) {
        reset();
        return;
      }
      if (surface !== target) {
        reset();
        surface = target;
      }
      const rect = surface.getBoundingClientRect();
      x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
      if (frame) return;
      frame = requestAnimationFrame(() => {
        surface.style.setProperty("--glass-x", `${x * 100}%`);
        surface.style.setProperty("--glass-y", `${y * 100}%`);
        surface.dataset.active = "true";
        frame = 0;
      });
    }

    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", reset);
    element.addEventListener("pointercancel", reset);
    motion.addEventListener("change", reset);
    window.addEventListener("blur", reset);
    return () => {
      reset();
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", reset);
      element.removeEventListener("pointercancel", reset);
      motion.removeEventListener("change", reset);
      window.removeEventListener("blur", reset);
    };
  }, [ref, selector, preferences.animations]);
}
