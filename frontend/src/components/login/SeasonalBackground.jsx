import { useEffect, useRef, useState } from "react";
import usePreferences from "../../hooks/usePreferences";
import GlassSelect from "../ui/GlassSelect";
import {
  getSeason,
  millisecondsUntilTomorrow,
  seasonalOptions,
} from "../../lib/seasons";

let enginePromise;
let instanceId = 0;

function loadEngine() {
  if (!enginePromise) {
    enginePromise = Promise.all([
      import("@tsparticles/engine"),
      import("@tsparticles/basic"),
      import("@tsparticles/shape-image"),
      import("@tsparticles/updater-rotate"),
      import("@tsparticles/path-perlin-noise"),
      import("@tsparticles/plugin-interactivity"),
      import("@tsparticles/interaction-external-attract"),
      import("@tsparticles/interaction-external-repulse"),
      import("@tsparticles/plugin-emitters/plugin"),
      import("@tsparticles/plugin-emitters-shape-square"),
      import("@tsparticles/updater-wobble"),
      import("@tsparticles/updater-roll"),
    ])
      .then(
        async ([
          { tsParticles },
          { loadBasic },
          { loadImageShape },
          { loadRotateUpdater },
          { loadPerlinNoisePath },
          { loadInteractivityPlugin },
          { loadExternalAttractInteraction },
          { loadExternalRepulseInteraction },
          { loadEmittersPluginSimple },
          { loadEmittersShapeSquare },
          { loadWobbleUpdater },
          { loadRollUpdater },
        ]) => {
          await loadBasic(tsParticles);
          await loadImageShape(tsParticles);
          await loadRotateUpdater(tsParticles);
          await loadPerlinNoisePath(tsParticles);
          await loadInteractivityPlugin(tsParticles);
          await loadExternalAttractInteraction(tsParticles);
          await loadExternalRepulseInteraction(tsParticles);
          await loadEmittersPluginSimple(tsParticles);
          await loadEmittersShapeSquare(tsParticles);
          await loadWobbleUpdater(tsParticles);
          await loadRollUpdater(tsParticles);
          return tsParticles;
        },
      )
      .catch((error) => {
        enginePromise = undefined;
        throw error;
      });
  }
  return enginePromise;
}

export default function SeasonalBackground({
  variant = "auth",
  seasonOverride,
}) {
  const hostRef = useRef(null);
  const [preferences] = usePreferences();
  const [previewSeason, setPreviewSeason] = useState(() => {
    if (!import.meta.env.DEV) return "auto";
    const requested = new URLSearchParams(window.location.search).get("season");
    return ["winter", "spring", "summer", "autumn"].includes(requested)
      ? requested
      : "auto";
  });
  const [environment, setEnvironment] = useState(() => ({
    season: getSeason(),
    compact: window.matchMedia("(max-width: 767px)").matches,
    interactive: window.matchMedia("(hover: hover) and (pointer: fine)")
      .matches,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches,
  }));
  const { compact, interactive, reducedMotion } = environment;
  const selection =
    seasonOverride ?? (import.meta.env.DEV ? previewSeason : "auto");
  const season = ["winter", "spring", "summer", "autumn"].includes(selection)
    ? selection
    : environment.season;

  useEffect(() => {
    const compactQuery = window.matchMedia("(max-width: 767px)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointerQuery = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    );
    let timer;
    function refresh() {
      const next = {
        season: getSeason(),
        compact: compactQuery.matches,
        interactive: pointerQuery.matches,
        reducedMotion: motionQuery.matches,
      };
      setEnvironment((previous) =>
        previous.season === next.season &&
        previous.compact === next.compact &&
        previous.interactive === next.interactive &&
        previous.reducedMotion === next.reducedMotion
          ? previous
          : next,
      );
    }
    function scheduleMidnight() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        refresh();
        scheduleMidnight();
      }, millisecondsUntilTomorrow() + 100);
    }
    function onReturn() {
      if (document.hidden) return;
      refresh();
      scheduleMidnight();
    }
    scheduleMidnight();
    compactQuery.addEventListener("change", refresh);
    motionQuery.addEventListener("change", refresh);
    pointerQuery.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    window.addEventListener("pageshow", onReturn);
    return () => {
      clearTimeout(timer);
      compactQuery.removeEventListener("change", refresh);
      motionQuery.removeEventListener("change", refresh);
      pointerQuery.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("pageshow", onReturn);
    };
  }, []);

  useEffect(() => {
    if (
      reducedMotion ||
      !preferences.animations ||
      preferences.weatherIntensity === 0
    )
      return;
    let cancelled = false;
    let container;
    const host = hostRef.current;
    const mount = document.createElement("div");
    mount.className = "seasonal-canvas";
    host.appendChild(mount);
    // Each effect owns its container, including during React StrictMode cleanup.
    const id = `seasonal-particles-${++instanceId}`;
    async function start() {
      try {
        const engine = await loadEngine();
        if (cancelled) return;
        container = await engine.load({
          id,
          element: mount,
          options: seasonalOptions(
            season,
            compact,
            interactive,
            preferences.weatherIntensity,
          ),
        });
        if (cancelled) container?.destroy();
        else if (document.hidden) container?.pause();
      } catch {
        // A decorative effect must never prevent the form from working.
        container?.destroy();
        mount.remove();
      }
    }
    function syncVisibility() {
      if (document.hidden) container?.pause();
      else container?.play();
    }
    start();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", syncVisibility);
      container?.destroy();
      mount.remove();
    };
  }, [
    season,
    compact,
    interactive,
    reducedMotion,
    preferences.animations,
    preferences.weatherIntensity,
  ]);

  return (
    <>
      <div
        ref={hostRef}
        className={`seasonal-background seasonal-background--${variant}`}
        data-season={season}
        aria-hidden="true"
      />
      {import.meta.env.DEV && variant === "auth" && (
        <div className="season-preview">
          <label htmlFor="season-preview">Season preview</label>
          <GlassSelect
            id="season-preview"
            aria-label="Season preview"
            value={previewSeason}
            onValueChange={setPreviewSeason}
            options={[
              { value: "auto", label: `Automatic (${environment.season})` },
              { value: "winter", label: "Winter / Snow" },
              { value: "spring", label: "Spring / Blossoms" },
              { value: "summer", label: "Summer / Fireflies" },
              { value: "autumn", label: "Autumn / Leaves" },
            ]}
          />
          {reducedMotion && (
            <p>
              Effects are off because reduced motion is enabled in your system
              or browser.
            </p>
          )}
        </div>
      )}
    </>
  );
}
