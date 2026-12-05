import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  server: {
    // API server (npm run server) handles /api during development.
    proxy: { "/api": `http://localhost:${process.env.API_PORT || 8787}` },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        survey: resolve(import.meta.dirname, "survey.html"),
        data: resolve(import.meta.dirname, "data.html"),
      },
    },
  },
});
