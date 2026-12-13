import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/markit/",
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "auto",
      includeAssets: [
        "icons/icon.svg",
        "icons/apple-touch-icon.png",
        "fonts/Literata-OFL.txt",
      ],
      manifest: {
        id: "/markit/",
        name: "MarkIt",
        short_name: "MarkIt",
        description: "A phone-first Markdown reader for Stratofold.",
        lang: "en",
        start_url: "/markit/",
        scope: "/markit/",
        display: "standalone",
        background_color: "#f6f2e8",
        theme_color: "#f6f2e8",
        categories: ["books", "productivity"],
        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "icons/maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,txt}"],
        navigateFallback: "/markit/index.html",
        cleanupOutdatedCaches: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
