// Northern Hemisphere meteorological seasons, using the visitor's local date.
export function getSeason(date = new Date()) {
  const month = date.getMonth();
  if (month === 11 || month < 2) return "winter";
  if (month < 5) return "spring";
  if (month < 8) return "summer";
  return "autumn";
}

export function millisecondsUntilTomorrow(date = new Date()) {
  const tomorrow = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
  );
  return tomorrow.getTime() - date.getTime();
}

function fallEmitters(season, palette, compact, intensity) {
  const layers = compact
    ? [
        { name: "distant", scale: 0.65, opacity: 0.6, speed: 0.8, share: 0.6 },
        {
          name: "foreground",
          scale: 1.1,
          opacity: 0.95,
          speed: 1.15,
          share: 0.4,
        },
      ]
    : [
        { name: "distant", scale: 0.55, opacity: 0.5, speed: 0.7, share: 0.45 },
        { name: "middle", scale: 0.85, opacity: 0.8, speed: 1, share: 0.4 },
        {
          name: "foreground",
          scale: 1.25,
          opacity: 1,
          speed: 1.2,
          share: 0.15,
        },
      ];
  const interval =
    ((season === "winter" ? 0.6 : season === "spring" ? 1.2 : 2) *
      (compact ? 2 : 1)) /
    Math.max(0.1, intensity);
  return layers.map((layer) => ({
    name: layer.name,
    position: { x: 50, y: 0 },
    size: { mode: "percent", width: 100, height: 0 },
    shape: { type: "square" },
    direction: "bottom",
    startCount: Math.max(1, Math.round(2 * intensity)),
    rate: { quantity: 1, delay: interval / layer.share },
    particles: {
      size: {
        value: {
          min: palette.size.min * layer.scale,
          max: palette.size.max * layer.scale,
        },
      },
      opacity: {
        value: {
          min: palette.opacity.min * layer.opacity,
          max: palette.opacity.max * layer.opacity,
        },
      },
      move: {
        speed: {
          min: palette.speed.min * layer.speed,
          max: palette.speed.max * layer.speed,
        },
      },
      wobble: {
        enable: true,
        distance: {
          min: (season === "winter" ? 5 : 10) * layer.scale,
          max: (season === "winter" ? 10 : 20) * layer.scale,
        },
        speed: { angle: { min: 3, max: 7 }, move: { min: 1.5, max: 2.5 } },
      },
      ...(season === "spring"
        ? {
            shape: {
              options: {
                image: { src: "/seasonal/petal.svg", width: 32, height: 32 },
              },
            },
          }
        : {}),
      ...(season === "autumn" && layer.name === "foreground"
        ? {
            shape: {
              options: {
                image: {
                  src: "/seasonal/leaf-rust.svg",
                  width: 32,
                  height: 32,
                },
              },
            },
          }
        : {}),
    },
  }));
}

export function seasonalOptions(
  season,
  compact = false,
  interactive = false,
  intensity = 1,
) {
  const palettes = {
    winter: {
      color: ["#e4f5ff", "#b9dff7"],
      size: { min: 2, max: 4 },
      count: 54,
      speed: { min: 0.42, max: 1.02 },
      opacity: { min: 0.45, max: 0.9 },
    },
    spring: {
      color: ["#ffd3e2"],
      size: { min: 7, max: 12 },
      count: 36,
      speed: { min: 0.3, max: 0.72 },
      opacity: { min: 0.55, max: 0.9 },
      image: "blossom.svg",
    },
    summer: {
      color: ["#ffe464"],
      size: { min: 12, max: 18 },
      count: 24,
      speed: { min: 0.2, max: 0.45 },
      opacity: { min: 0.45, max: 0.9 },
      drift: 0,
      rotationSpeed: 0,
      image: "firefly.svg",
    },
    autumn: {
      color: ["#d89553"],
      size: { min: 8, max: 12 },
      count: 22,
      speed: { min: 0.22, max: 0.46 },
      opacity: { min: 0.45, max: 0.72 },
      drift: { min: -0.08, max: 0.08 },
      rotationSpeed: 0.65,
      image: "leaf.svg",
    },
  };
  const palette = palettes[season];
  const floating = season === "summer";
  const particleLimit = Math.max(
    1,
    Math.round(
      (compact ? Math.ceil(palette.count / 2) : palette.count) *
        Math.max(0, Math.min(1.5, intensity)),
    ),
  );
  return {
    fullScreen: { enable: false },
    fpsLimit: 60,
    detectRetina: false,
    pauseOnBlur: true,
    pauseOnOutsideViewport: true,
    resize: { enable: true, delay: 0.25 },
    ...(!floating
      ? {
          emitters: fallEmitters(season, palette, compact, intensity),
        }
      : {}),
    ...(interactive && !compact
      ? {
          interactivity: {
            detectsOn: "window",
            events: {
              onHover: { enable: true, mode: floating ? "attract" : "repulse" },
              onClick: { enable: false },
            },
            modes: {
              repulse: {
                distance: 140,
                speed: 0.6,
                factor: 3,
                maxSpeed: 1.2,
              },
              attract: {
                distance: 180,
                speed: 1,
                maxSpeed: 1,
                factor: 1,
                restore: {
                  enable: true,
                  delay: 0.5,
                  speed: 0.025,
                  follow: true,
                },
              },
            },
          },
        }
      : {}),
    particles: {
      number: {
        value: floating ? particleLimit : 0,
        limit: { value: particleLimit, mode: "wait" },
        density: { enable: false },
      },
      color: { value: palette.color },
      size: { value: palette.size },
      opacity: {
        value: palette.opacity,
        animation: {
          enable: floating,
          speed: 0.65,
          sync: false,
          startValue: "random",
        },
      },
      shape: palette.image
        ? {
            type: "image",
            options: {
              image: {
                src: `/seasonal/${palette.image}`,
                width: 32,
                height: 32,
              },
            },
          }
        : { type: "circle" },
      move: {
        enable: true,
        direction: floating ? "none" : "bottom",
        speed: palette.speed,
        drift: 0,
        angle: { value: 0, offset: 0 },
        path: floating
          ? { enable: true, generator: "perlinNoise" }
          : { enable: false },
        random: floating,
        straight: !floating,
        outModes: floating
          ? { default: "out" }
          : { default: "destroy", top: "none" },
      },
      roll: {
        enable: !floating && season !== "winter",
        mode: "horizontal",
        speed: { min: 2, max: 5 },
        darken: { enable: true, value: 12 },
      },
      rotate: {
        value: floating ? { min: -25, max: 25 } : { min: 0, max: 360 },
        direction: "random",
        animation: {
          enable: Boolean(palette.image) && !floating,
          speed: palette.rotationSpeed ?? 2,
          sync: false,
        },
      },
    },
  };
}
