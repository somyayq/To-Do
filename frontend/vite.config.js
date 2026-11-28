import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "auto",
      includeAssets: ["icon.svg", "notification-worker.js"],
      manifest: {
        name: "Task OS",
        short_name: "Task OS",
        description: "Your personal workspace, online and offline.",
        theme_color: "#060d13",
        background_color: "#060d13",
        display: "standalone",
        start_url: "/dashboard",
        icons: [
          {
            src: "/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        importScripts: ["/notification-worker.js"],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
